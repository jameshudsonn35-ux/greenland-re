import assert from "node:assert/strict";
import test from "node:test";
import { canUseNumberCountry } from "./country-policy";

test("allows active, non-blocked number countries regardless of allowCheckout", () => {
  const country = { isActive: true, riskLevel: "standard", allowCheckout: false };
  assert.equal(canUseNumberCountry(country), true);
});

test("excludes inactive and explicitly blocked number countries", () => {
  assert.equal(canUseNumberCountry({ isActive: false, riskLevel: "standard" }), false);
  assert.equal(canUseNumberCountry({ isActive: true, riskLevel: "blocked" }), false);
});
