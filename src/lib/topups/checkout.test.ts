import assert from "node:assert/strict";
import test from "node:test";
import { maskTopupPhone, normalizeTopupPhone } from "./checkout";

test("normalizes national numbers with the selected country calling code", () => {
  assert.equal(normalizeTopupPhone("0803 123 4567", "+234"), "+2348031234567");
  assert.equal(normalizeTopupPhone("+1 (415) 555-0100", "1"), "+14155550100");
  assert.equal(maskTopupPhone("+2348031234567"), "*** 4567");
});

test("rejects country-code mismatches and invalid phone lengths", () => {
  assert.throws(() => normalizeTopupPhone("+14155550100", "234"), /matches the selected country/);
  assert.throws(() => normalizeTopupPhone("2348031234567", "234"), /calling code is already selected/);
  assert.throws(() => normalizeTopupPhone("123", "1"), /valid phone number/);
});
