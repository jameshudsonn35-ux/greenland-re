import assert from "node:assert/strict";
import test from "node:test";
import { calculateBoostPriceCents, isAllowedBoostTarget } from "./pricing";
import { fetchProviderCatalog, getBoostProviderReadiness } from "./provider";

test("calculates a server-compatible quote from provider rate, quantity and margin", () => {
  assert.equal(calculateBoostPriceCents("0.8", 250, "25"), 25);
  assert.equal(calculateBoostPriceCents("1.2", 1000, "25"), 150);
});

test("rounds positive fractional-cent quotes up and rejects invalid quantities", () => {
  assert.equal(calculateBoostPriceCents("0.001", 1, "0"), 1);
  assert.throws(() => calculateBoostPriceCents("1", 0, "25"), /positive whole number/);
  assert.throws(() => calculateBoostPriceCents("1", 1000, "301"), /margin/);
});

test("accepts HTTPS platform links without accepting lookalike hosts or credentials", () => {
  assert.equal(isAllowedBoostTarget("https://www.instagram.com/example/", ["instagram.com"]), true);
  assert.equal(isAllowedBoostTarget("https://instagram.com.evil.example/example", ["instagram.com"]), false);
  assert.equal(isAllowedBoostTarget("http://instagram.com/example", ["instagram.com"]), false);
  assert.equal(isAllowedBoostTarget("https://user@instagram.com/example", ["instagram.com"]), false);
});

test("accepts the documented JustAnotherPanel domain and rejects lookalike provider hosts", () => {
  const keys = [
    "BOOST_JAP_API_URL",
    "BOOST_JAP_API_KEY",
    "BOOST_JAP_CURRENCY",
    "BOOST_PRICE_MARGIN_PERCENT",
    "BOOST_JAP_RESALE_AUTHORIZED",
  ] as const;
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  const setProviderEnv = (url: string) => {
    process.env.BOOST_JAP_API_URL = url;
    process.env.BOOST_JAP_API_KEY = "test-key";
    process.env.BOOST_JAP_CURRENCY = "USD";
    process.env.BOOST_PRICE_MARGIN_PERCENT = "25";
    process.env.BOOST_JAP_RESALE_AUTHORIZED = "true";
    return getBoostProviderReadiness();
  };

  try {
    assert.equal(setProviderEnv("https://justanotherpanel.com/api/v2").ordersReady, true);
    assert.equal(setProviderEnv("https://www.justanotherpanel.live/api/v2").catalogReady, true);
    assert.equal(setProviderEnv("https://justanotherpanel.com.evil.example/api/v2").catalogReady, false);
  } finally {
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("imports a catalog when the provider balance is zero and rejects malformed balances", async () => {
  const keys = [
    "BOOST_JAP_API_URL",
    "BOOST_JAP_API_KEY",
    "BOOST_JAP_CURRENCY",
    "BOOST_PRICE_MARGIN_PERCENT",
  ] as const;
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  let balancePayload: Record<string, unknown> = { balance: "0.00", currency: "USD" };
  const services = [{
    service: 123,
    name: "Instagram Followers",
    type: "Default",
    category: "Instagram",
    rate: "0.90",
    min: "50",
    max: "10000",
    refill: false,
    cancel: false,
  }];

  process.env.BOOST_JAP_API_URL = "https://justanotherpanel.com/api/v2";
  process.env.BOOST_JAP_API_KEY = "test-key";
  process.env.BOOST_JAP_CURRENCY = "USD";
  process.env.BOOST_PRICE_MARGIN_PERCENT = "25";
  globalThis.fetch = async (_input, init) => {
    const action = init?.body instanceof URLSearchParams ? init.body.get("action") : null;
    return new Response(JSON.stringify(action === "balance" ? balancePayload : services), { status: 200 });
  };

  try {
    const catalog = await fetchProviderCatalog();
    assert.equal(catalog.services.length, 1);
    assert.equal(catalog.currency, "USD");

    balancePayload = { balance: "unavailable", currency: "USD" };
    await assert.rejects(fetchProviderCatalog(), /missing a valid balance/);
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
