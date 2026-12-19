import { and, asc, eq, exists, gt, ilike, isNotNull, lt, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  orders,
  referrals,
  serviceOrders,
  wallets,
  walletTransactions,
  websiteProjectQuotes,
  websiteProjectRequests,
} from "@/db/schema";
import { generateReference } from "@/lib/format";
import {
  getReferralSettings,
  isQualifyingReferralPurchase,
  isReferralHoldComplete,
} from "@/lib/referral-config";

export interface ReferralSettlementResult {
  qualified: number;
  paid: number;
  reversed: number;
  expiredForTestActivity: number;
}

async function findRefund(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], userId: string, reference: string) {
  const [refund] = await tx
    .select({ id: walletTransactions.id })
    .from(walletTransactions)
    .where(
      and(
        eq(walletTransactions.userId, userId),
        eq(walletTransactions.type, "refund"),
        eq(walletTransactions.status, "completed"),
        or(
          eq(walletTransactions.relatedReference, reference),
          eq(walletTransactions.reference, reference)
        )
      )
    )
    .limit(1);
  return refund;
}

async function findCompletedOrder(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  userId: string,
  reference: string,
  amountCents: number
) {
  const [serviceOrder] = await tx
    .select({ completedAt: serviceOrders.updatedAt })
    .from(serviceOrders)
    .where(
      and(
        eq(serviceOrders.userId, userId),
        eq(serviceOrders.reference, reference),
        eq(serviceOrders.status, "completed"),
        eq(serviceOrders.amountCents, amountCents)
      )
    )
    .limit(1);
  if (serviceOrder) return serviceOrder.completedAt;

  const [marketplaceOrder] = await tx
    .select({ completedAt: orders.updatedAt })
    .from(orders)
    .where(
      and(
        eq(orders.buyerId, userId),
        eq(orders.orderNumber, reference),
        eq(orders.status, "completed"),
        eq(orders.totalCents, amountCents)
      )
    )
    .limit(1);
  if (marketplaceOrder) return marketplaceOrder.completedAt;

  const [websiteProject] = await tx
    .select({ completedAt: websiteProjectRequests.completedAt })
    .from(websiteProjectQuotes)
    .innerJoin(
      websiteProjectRequests,
      eq(websiteProjectQuotes.requestId, websiteProjectRequests.id)
    )
    .where(
      and(
        eq(websiteProjectRequests.userId, userId),
        eq(websiteProjectRequests.reference, reference),
        eq(websiteProjectRequests.status, "completed"),
        eq(websiteProjectQuotes.status, "accepted"),
        eq(websiteProjectQuotes.amountCents, amountCents)
      )
    )
    .limit(1);
  return websiteProject?.completedAt ?? null;
}

async function hasSandboxFunding(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  userId: string,
  before: Date
) {
  const [sandboxFunding] = await tx
    .select({ id: walletTransactions.id })
    .from(walletTransactions)
    .where(
      and(
        eq(walletTransactions.userId, userId),
        eq(walletTransactions.type, "deposit"),
        eq(walletTransactions.status, "completed"),
        ilike(walletTransactions.description, "%sandbox%"),
        lte(walletTransactions.createdAt, before)
      )
    )
    .limit(1);
  return Boolean(sandboxFunding);
}

async function reverseIfRefunded(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  referral: typeof referrals.$inferSelect,
  now: Date
) {
  if (!referral.qualificationReference || !referral.referredUserId) return false;
  const refund = await findRefund(tx, referral.referredUserId, referral.qualificationReference);
  if (!refund) return false;

  if (referral.status === "paid" && !referral.reversedAt) {
    const [reversedWallet] = await tx
      .update(wallets)
      .set({
        balanceCents: sql`${wallets.balanceCents} - ${referral.rewardCents}`,
        updatedAt: now,
      })
      .where(eq(wallets.userId, referral.referrerId))
      .returning({ userId: wallets.userId });
    if (!reversedWallet) throw new Error(`Wallet missing for referral reversal ${referral.id}.`);
    await tx.insert(walletTransactions).values({
      userId: referral.referrerId,
      type: "referral_reversal",
      amountCents: -referral.rewardCents,
      status: "completed",
      reference: generateReference("RVR"),
      relatedReference: referral.qualificationReference,
      description: `Referral reward reversed · ${referral.referredName}`,
      createdAt: now,
    });
  }

  await tx
    .update(referrals)
    .set({
      status: "expired",
      reversedAt: referral.status === "paid" ? now : referral.reversedAt,
    })
    .where(eq(referrals.id, referral.id));
  return true;
}

export async function processReferralSettlements(
  now = new Date()
): Promise<ReferralSettlementResult> {
  const settings = getReferralSettings();
  if (process.env.NODE_ENV !== "production") {
    throw new Error("Referral settlements may only run in production.");
  }
  if (!settings.enabled) {
    throw new Error("Referral settlements are disabled; set REFERRALS_ENABLED=true to enable them.");
  }

  const result: ReferralSettlementResult = {
    qualified: 0,
    paid: 0,
    reversed: 0,
    expiredForTestActivity: 0,
  };
  const pendingIds = await db
    .select({ id: referrals.id })
    .from(referrals)
    .where(eq(referrals.status, "pending"))
    .orderBy(asc(referrals.createdAt));
  const matchingRefund = db
    .select({ id: walletTransactions.id })
    .from(walletTransactions)
    .where(
      and(
        eq(walletTransactions.userId, referrals.referredUserId),
        eq(walletTransactions.type, "refund"),
        eq(walletTransactions.status, "completed"),
        or(
          eq(walletTransactions.relatedReference, referrals.qualificationReference),
          eq(walletTransactions.reference, referrals.qualificationReference)
        )
      )
    );
  const paidIds = await db
    .select({ id: referrals.id })
    .from(referrals)
    .where(
      and(
        eq(referrals.status, "paid"),
        isNotNull(referrals.referredUserId),
        isNotNull(referrals.qualificationReference),
        exists(matchingRefund)
      )
    )
    .orderBy(asc(referrals.payoutAt))
    .limit(500);

  for (const { id } of [...pendingIds, ...paidIds]) {
    await db.transaction(async (tx) => {
      const [referral] = await tx
        .select()
        .from(referrals)
        .where(eq(referrals.id, id))
        .for("update")
        .limit(1);
      if (!referral || !referral.referredUserId || referral.status === "expired") return;

      if (await reverseIfRefunded(tx, referral, now)) {
        if (referral.status === "paid") result.reversed += 1;
        return;
      }

      if (referral.status === "pending" && referral.event === "signup") {
        const purchases = await tx
          .select()
          .from(walletTransactions)
          .where(
            and(
              eq(walletTransactions.userId, referral.referredUserId),
              eq(walletTransactions.type, "purchase"),
              eq(walletTransactions.status, "completed"),
              lt(walletTransactions.amountCents, 0),
              gt(walletTransactions.createdAt, referral.createdAt)
            )
          )
          .orderBy(asc(walletTransactions.createdAt))
          .limit(100);

        for (const purchase of purchases) {
          const completedAt = await findCompletedOrder(
            tx,
            referral.referredUserId,
            purchase.reference,
            Math.abs(purchase.amountCents)
          );
          if (!completedAt) continue;
          const refunded = Boolean(
            await findRefund(tx, referral.referredUserId, purchase.reference)
          );
          if (
            !isQualifyingReferralPurchase(
              { ...purchase, completedAt, refunded },
              referral.createdAt
            )
          ) {
            continue;
          }

          if (await hasSandboxFunding(tx, referral.referredUserId, completedAt)) {
            await tx
              .update(referrals)
              .set({ event: "test_activity", rewardCents: 0, status: "expired" })
              .where(eq(referrals.id, referral.id));
            result.expiredForTestActivity += 1;
            return;
          }

          await tx
            .update(referrals)
            .set({
              event: "first_completed_order",
              rewardCents: settings.rewardCents,
              qualificationReference: purchase.reference,
              qualifiedAt: completedAt,
            })
            .where(eq(referrals.id, referral.id));
          result.qualified += 1;
          break;
        }
      }

      const [qualifiedReferral] = await tx
        .select()
        .from(referrals)
        .where(eq(referrals.id, referral.id))
        .limit(1);
      if (
        !qualifiedReferral ||
        qualifiedReferral.status !== "pending" ||
        !qualifiedReferral.qualifiedAt ||
        !qualifiedReferral.qualificationReference
      ) {
        return;
      }

      if (!isReferralHoldComplete(qualifiedReferral.qualifiedAt, settings.holdDays, now)) return;

      const [wallet] = await tx
        .select({ userId: wallets.userId })
        .from(wallets)
        .where(eq(wallets.userId, qualifiedReferral.referrerId))
        .for("update")
        .limit(1);
      if (!wallet) throw new Error(`Wallet missing for referral ${qualifiedReferral.id}.`);

      await tx
        .update(wallets)
        .set({
          balanceCents: sql`${wallets.balanceCents} + ${qualifiedReferral.rewardCents}`,
          updatedAt: now,
        })
        .where(eq(wallets.userId, qualifiedReferral.referrerId));
      await tx.insert(walletTransactions).values({
        userId: qualifiedReferral.referrerId,
        type: "referral",
        amountCents: qualifiedReferral.rewardCents,
        status: "completed",
        reference: generateReference("REF"),
        relatedReference: qualifiedReferral.qualificationReference,
        description: `Referral reward · ${qualifiedReferral.referredName}`,
        createdAt: now,
      });
      await tx
        .update(referrals)
        .set({ status: "paid", payoutAt: now })
        .where(eq(referrals.id, qualifiedReferral.id));
      result.paid += 1;
    });
  }

  return result;
}
