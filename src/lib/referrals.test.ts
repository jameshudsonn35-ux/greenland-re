import assert from "node:assert/strict";
import test from "node:test";
import {
  getReferralSettings,
  isQualifyingReferralPurchase,
  isReferralHoldComplete,
  normalizeReferralCode,
} from "./referral-config";

test("referral codes are normalized and reject malformed input", () => {
  assert.equal(normalizeReferralCode("  ab12cd  "), "AB12CD");
  assert.equal(normalizeReferralCode("abc"), null);
  assert.equal(normalizeReferralCode("AB12-CD"), null);
  assert.equal(normalizeReferralCode(null), null);
});

test("production referrals require an explicit enable switch", () => {
  assert.equal(getReferralSettings({ NODE_ENV: "production" }).enabled, false);
  assert.equal(
    getReferralSettings({ NODE_ENV: "production", REFERRALS_ENABLED: "true" }).enabled,
    true
  );
  assert.equal(
    getReferralSettings({ NODE_ENV: "development", REFERRALS_ENABLED: "false" }).enabled,
    false
  );
});

test("only a post-signup completed, paid, non-refunded order qualifies", () => {
  const referredAt = new Date("2026-01-01T00:00:00.000Z");
  const validPurchase = {
    type: "purchase",
    status: "completed",
    amountCents: -1500,
    createdAt: new Date("2026-01-02T00:00:00.000Z"),
    completedAt: new Date("2026-01-03T00:00:00.000Z"),
    refunded: false,
  };

  assert.equal(isQualifyingReferralPurchase(validPurchase, referredAt), true);
  assert.equal(
    isQualifyingReferralPurchase({ ...validPurchase, completedAt: null }, referredAt),
    false
  );
  assert.equal(
    isQualifyingReferralPurchase({ ...validPurchase, refunded: true }, referredAt),
    false
  );
  assert.equal(
    isQualifyingReferralPurchase(
      { ...validPurchase, createdAt: new Date("2025-12-31T23:59:59.000Z") },
      referredAt
    ),
    false
  );
});

test("referral rewards become payable only after the hold period", () => {
  const qualifiedAt = new Date("2026-01-01T00:00:00.000Z");
  assert.equal(
    isReferralHoldComplete(qualifiedAt, 7, new Date("2026-01-07T23:59:59.999Z")),
    false
  );
  assert.equal(
    isReferralHoldComplete(qualifiedAt, 7, new Date("2026-01-08T00:00:00.000Z")),
    true
  );
});
