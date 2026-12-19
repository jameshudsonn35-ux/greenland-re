import assert from "node:assert/strict";
import test from "node:test";
import { calculateNumberRetailPriceCents } from "./pricing";

test("adds the configured markup and minimum margin using upward cent rounding", () => {
  assert.equal(calculateNumberRetailPriceCents("0.10", "25", 5), 15);
  assert.equal(calculateNumberRetailPriceCents("0.10", "0", 5), 15);
  assert.equal(calculateNumberRetailPriceCents("1.23", "10", 0), 136);
});

test("rejects invalid supplier prices and out-of-range markup settings", () => {
  assert.throws(() => calculateNumberRetailPriceCents("0", "25", 5), /invalid number price/i);
  assert.throws(() => calculateNumberRetailPriceCents("1", "301", 5), /between 0 and 300/);
  assert.throws(() => calculateNumberRetailPriceCents("1", "10", -1), /NUMBERS_MINIMUM_MARKUP_CENTS/);
});
