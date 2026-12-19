import assert from "node:assert/strict";
import test from "node:test";
import { calculateNumberGrossMarginCents } from "./earnings";

test("number gross margin is customer payment less refund and provider cost", () => {
  assert.equal(calculateNumberGrossMarginCents({
    status: "completed",
    amountCents: 150,
    providerPriceCents: 100,
    refundedCents: 0,
  }), 50);

  assert.equal(calculateNumberGrossMarginCents({
    status: "completed",
    amountCents: 150,
    providerPriceCents: 100,
    refundedCents: 25,
  }), 25);
});

test("unsettled or refunded activations do not count as earned margin", () => {
  for (const status of ["provisioning", "active", "needs_review", "expired", "failed"]) {
    assert.equal(calculateNumberGrossMarginCents({
      status,
      amountCents: 150,
      providerPriceCents: 100,
      refundedCents: 150,
    }), null);
  }
});
