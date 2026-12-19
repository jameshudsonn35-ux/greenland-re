import assert from "node:assert/strict";
import test from "node:test";
import {
  createPvaOrder,
  fetchPvaOperators,
  fetchPvaServices,
  getNumberProviderReadiness,
  NumberProviderError,
} from "./provider";

test("requires a server key and an explicit checkout enable before real orders", () => {
  const keys = [
    "PVAPINS_API_KEY",
    "NUMBERS_ENABLED",
    "NUMBERS_PROVIDER",
    "NUMBERS_PRICE_MARKUP_PERCENT",
    "NUMBERS_MINIMUM_MARKUP_CENTS",
  ] as const;
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  delete process.env.PVAPINS_API_KEY;
  process.env.NUMBERS_ENABLED = "true";
  process.env.NUMBERS_PROVIDER = "pvapins";
  process.env.NUMBERS_PRICE_MARKUP_PERCENT = "25";
  process.env.NUMBERS_MINIMUM_MARKUP_CENTS = "5";

  try {
    assert.equal(getNumberProviderReadiness().catalogReady, false);
    process.env.PVAPINS_API_KEY = "test-key";
    process.env.NUMBERS_ENABLED = "false";
    const preview = getNumberProviderReadiness();
    assert.equal(preview.catalogReady, true);
    assert.equal(preview.ordersReady, false);
  } finally {
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("creates an order using server-side header auth and provider idempotency", async () => {
  const keys = [
    "PVAPINS_API_KEY",
    "NUMBERS_ENABLED",
    "NUMBERS_PROVIDER",
    "NUMBERS_PRICE_MARKUP_PERCENT",
    "NUMBERS_MINIMUM_MARKUP_CENTS",
  ] as const;
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  let requestHeaders: Headers | undefined;
  let requestBody: Record<string, unknown> | null = null;
  let responseStatus = 201;
  let responseBody: Record<string, unknown> = {
    id: "activation-1",
    phoneNumber: "+15551234567",
    status: "active",
    otpCode: null,
    price: 0.1,
    expiresAt: "2026-12-19T09:00:00.000Z",
    expires_in: 1200,
  };
  process.env.PVAPINS_API_KEY = "test-key";
  process.env.NUMBERS_ENABLED = "true";
  process.env.NUMBERS_PROVIDER = "pvapins";
  process.env.NUMBERS_PRICE_MARKUP_PERCENT = "25";
  process.env.NUMBERS_MINIMUM_MARKUP_CENTS = "5";
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestHeaders = new Headers(init?.headers);
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify(responseBody), { status: responseStatus });
  };

  try {
    const order = await createPvaOrder({
      countryCode: "US",
      serviceCode: "wa",
      operatorId: 2,
      idempotencyKey: "9f1a0198-8655-4e43-a9ee-258570c55251",
    });
    assert.equal(requestUrl, "https://api.pvapins.com/api/v1/orders");
    assert.equal(requestHeaders?.get("X-API-Key"), "test-key");
    assert.equal(requestHeaders?.get("Idempotency-Key"), "9f1a0198-8655-4e43-a9ee-258570c55251");
    assert.deepEqual(requestBody, { country: "US", service: "wa", operator: 2 });
    assert.equal(order.phoneNumber, "+15551234567");
    assert.equal(order.expiresInSeconds, 1200);

    responseStatus = 409;
    responseBody = { error: { code: "IN_FLIGHT", message: "Order is still being placed." } };
    await assert.rejects(
      createPvaOrder({
        countryCode: "US",
        serviceCode: "wa",
        operatorId: 2,
        idempotencyKey: "9f1a0198-8655-4e43-a9ee-258570c55251",
      }),
      (error: unknown) => error instanceof NumberProviderError && error.uncertain,
    );

    responseBody = { error: { code: "NO_NUMBERS", message: "No numbers are available." } };
    await assert.rejects(
      createPvaOrder({
        countryCode: "US",
        serviceCode: "wa",
        operatorId: 2,
        idempotencyKey: "9f1a0198-8655-4e43-a9ee-258570c55251",
      }),
      (error: unknown) => error instanceof NumberProviderError && !error.uncertain,
    );
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("keeps PVAPins service codes and parses every operator offer without a repeated service field", async () => {
  const keys = [
    "PVAPINS_API_KEY",
    "NUMBERS_ENABLED",
    "NUMBERS_PROVIDER",
    "NUMBERS_PRICE_MARKUP_PERCENT",
    "NUMBERS_MINIMUM_MARKUP_CENTS",
  ] as const;
  const previous = new Map(keys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  process.env.PVAPINS_API_KEY = "test-key";
  process.env.NUMBERS_ENABLED = "false";
  process.env.NUMBERS_PROVIDER = "pvapins";
  process.env.NUMBERS_PRICE_MARKUP_PERCENT = "25";
  process.env.NUMBERS_MINIMUM_MARKUP_CENTS = "5";

  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/services")) {
      return new Response(JSON.stringify({
        services: [
          { code: "go", name: "Gmail" },
          { code: "ts", name: "PayPal" },
        ],
      }));
    }
    if (url.pathname.endsWith("/operators") && url.searchParams.get("service") === "go") {
      return new Response(JSON.stringify({
        operators: [
          { operator: 1, label: "Standard", price: 0.12, count: 6 },
          { operator: 3, label: "Premium", price: 0.2, count: null },
        ],
      }));
    }
    throw new Error(`Unexpected PVAPins request: ${url.pathname}${url.search}`);
  };

  try {
    assert.deepEqual(await fetchPvaServices(), [
      { code: "go", name: "Gmail" },
      { code: "ts", name: "PayPal" },
    ]);
    assert.deepEqual(await fetchPvaOperators("US", "go"), [
      { serviceCode: "go", operatorId: 1, providerPrice: "0.12", count: 6, label: "Standard" },
      { serviceCode: "go", operatorId: 3, providerPrice: "0.2", count: null, label: "Premium" },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
