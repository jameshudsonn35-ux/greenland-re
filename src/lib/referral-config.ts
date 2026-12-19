import { randomBytes } from "node:crypto";

type ReferralEnvironment = Record<string, string | undefined>;

export function getReferralSettings(env: ReferralEnvironment = process.env) {
  const rewardCents = Number.parseInt(env.REFERRAL_ORDER_REWARD_CENTS ?? "500", 10);
  const holdDays = Number.parseInt(env.REFERRAL_HOLD_DAYS ?? "7", 10);
  const enabled =
    env.REFERRALS_ENABLED === "true" ||
    (env.NODE_ENV !== "production" && env.REFERRALS_ENABLED !== "false");

  if (!Number.isSafeInteger(rewardCents) || rewardCents < 1) {
    throw new Error("REFERRAL_ORDER_REWARD_CENTS must be a positive integer.");
  }
  if (!Number.isSafeInteger(holdDays) || holdDays < 1 || holdDays > 90) {
    throw new Error("REFERRAL_HOLD_DAYS must be between 1 and 90.");
  }

  return { enabled, rewardCents, holdDays };
}

export function normalizeReferralCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9]{6,32}$/.test(code) ? code : null;
}

export function createReferralCode(): string {
  return randomBytes(10).toString("hex").toUpperCase();
}

export function isQualifyingReferralPurchase(
  purchase: {
    type: string;
    status: string;
    amountCents: number;
    createdAt: Date;
    completedAt: Date | null;
    refunded: boolean;
  },
  referredAt: Date
): boolean {
  return (
    purchase.type === "purchase" &&
    purchase.status === "completed" &&
    purchase.amountCents < 0 &&
    purchase.createdAt > referredAt &&
    purchase.completedAt !== null &&
    purchase.completedAt > referredAt &&
    !purchase.refunded
  );
}

export function isReferralHoldComplete(qualifiedAt: Date, holdDays: number, now: Date): boolean {
  return qualifiedAt.getTime() + holdDays * 24 * 60 * 60 * 1000 <= now.getTime();
}
