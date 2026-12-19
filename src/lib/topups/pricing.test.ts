import assert from "node:assert/strict";
import test from "node:test";
import { calculateTopupPriceCents } from "./pricing";
import { getTopupProviderReadiness, mapReloadlyOperators, submitReloadlyTopup } from "./provider";

test("prices provider amounts with an upward cent rounding rule", () => {
  assert.equal(calculateTopupPriceCents("10", "10"), 1100);
  assert.equal(calculateTopupPriceCents("1.23", "10"), 136);
  assert.equal(calculateTopupPriceCents("0.10", "0"), 10);
});

test("rejects invalid provider amounts and margins", () => {
  assert.throws(() => calculateTopupPriceCents("0", "10"), /greater than zero/);
  assert.throws(() => calculateTopupPriceCents("1", "301"), /between 0 and 300/);
  assert.throws(() => calculateTopupPriceCents("invalid", "10"), /Invalid decimal/);
});

test("allows provider catalogue preview while checkout is disabled and prevents production sandbox orders", () => {
  const keys = [
    "TOPUPS_ENABLED",
    "TOPUPS_PROVIDER",
    "RELOADLY_ENVIRONMENT",
    "RELOADLY_CLIENT_ID",
    "RELOADLY_CLIENT_SECRET",
    "TOPUPS_PRICE_MARGIN_PERCENT",
    "NODE_ENV",
  ] as const;
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  process.env.TOPUPS_ENABLED = "false";
  process.env.TOPUPS_PROVIDER = "reloadly";
  process.env.RELOADLY_ENVIRONMENT = "sandbox";
  process.env.RELOADLY_CLIENT_ID = "test-client";
  process.env.RELOADLY_CLIENT_SECRET = "test-secret";
  process.env.TOPUPS_PRICE_MARGIN_PERCENT = "10";
  Reflect.set(process.env, "NODE_ENV", "development");

  try {
    const preview = getTopupProviderReadiness();
    assert.equal(preview.catalogReady, true);
    assert.equal(preview.ordersReady, false);

    process.env.TOPUPS_ENABLED = "true";
    Reflect.set(process.env, "NODE_ENV", "production");
    assert.equal(getTopupProviderReadiness().ordersReady, false);

    process.env.RELOADLY_ENVIRONMENT = "live";
    assert.equal(getTopupProviderReadiness().ordersReady, true);
  } finally {
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) Reflect.deleteProperty(process.env, key);
      else Reflect.set(process.env, key, value);
    }
  }
});

test("maps only real USD provider offers and uses local denominations where supported", () => {
  const operators = mapReloadlyOperators([
    {
      id: 101,
      name: "Example Mobile",
      data: true,
      bundle: false,
      pin: false,
      supportsLocalAmounts: true,
      senderCurrencyCode: "USD",
      destinationCurrencyCode: "NGN",
      fixedAmounts: [1.5],
      localFixedAmounts: [2000],
      localFixedAmountsDescriptions: { "2000": "2 GB data bundle" },
    },
    {
      id: 102,
      name: "Unsupported currency",
      senderCurrencyCode: "EUR",
      destinationCurrencyCode: "NGN",
      fixedAmounts: [1],
    },
    {
      id: 103,
      name: "PIN-only product",
      pin: true,
      senderCurrencyCode: "USD",
      destinationCurrencyCode: "NGN",
      fixedAmounts: [1],
    },
  ], "10");

  assert.equal(operators.length, 1);
  assert.equal(operators[0].type, "data");
  assert.equal(operators[0].products.length, 1);
  assert.equal(operators[0].products[0].label, "2 GB data bundle");
  assert.equal(operators[0].products[0].destinationAmount, "2000");
  assert.equal(operators[0].products[0].requestAmount, "2000");
  assert.equal(operators[0].products[0].useLocalAmount, true);
  assert.equal(operators[0].products[0].priceCents, 165);
});

test("sends a single validated Reloadly request and distinguishes rejection from uncertainty", async () => {
  const keys = [
    "TOPUPS_ENABLED",
    "TOPUPS_PROVIDER",
    "RELOADLY_ENVIRONMENT",
    "RELOADLY_CLIENT_ID",
    "RELOADLY_CLIENT_SECRET",
    "TOPUPS_PRICE_MARGIN_PERCENT",
  ] as const;
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  let orderStatus = 201;
  let orderCalls = 0;
  const requestBodies: Record<string, unknown>[] = [];
  const authBodies: Record<string, unknown>[] = [];

  process.env.TOPUPS_ENABLED = "true";
  process.env.TOPUPS_PROVIDER = "reloadly";
  process.env.RELOADLY_ENVIRONMENT = "sandbox";
  process.env.RELOADLY_CLIENT_ID = "test-client";
  process.env.RELOADLY_CLIENT_SECRET = "test-secret";
  process.env.TOPUPS_PRICE_MARGIN_PERCENT = "10";
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "https://auth.reloadly.com/oauth/token") {
      authBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return new Response(JSON.stringify({ access_token: "mock-token", expires_in: 3600 }), { status: 200 });
    }
    assert.equal(url, "https://topups-sandbox.reloadly.com/topups");
    orderCalls++;
    requestBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
    return new Response(JSON.stringify(orderStatus === 201 ? { transactionId: 12345 } : { message: "provider response" }), { status: orderStatus });
  };

  try {
    const input = {
      operatorId: "123",
      amount: "2000",
      useLocalAmount: true,
      countryCode: "NG",
      phone: "+2348031234567",
      customIdentifier: "TOP-TEST-123",
    };
    const accepted = await submitReloadlyTopup(input);
    assert.equal(accepted.kind, "accepted");
    assert.equal(accepted.kind === "accepted" ? accepted.status : "", "processing");
    assert.equal(authBodies[0]?.audience, "https://topups-sandbox.reloadly.com");
    assert.deepEqual(requestBodies[0], {
      operatorId: 123,
      amount: 2000,
      useLocalAmount: true,
      recipientPhone: { number: "+2348031234567", countryCode: "NG" },
      customIdentifier: "TOP-TEST-123",
    });

    orderStatus = 400;
    const rejected = await submitReloadlyTopup(input);
    assert.equal(rejected.kind, "rejected");

    orderStatus = 503;
    const ambiguous = await submitReloadlyTopup(input);
    assert.equal(ambiguous.kind, "ambiguous");
    assert.equal(orderCalls, 3);
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
