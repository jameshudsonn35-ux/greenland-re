import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { boostOrders, notifications, serviceOrders, walletTransactions, wallets } from "@/db/schema";
import { fetchProviderOrderStatus } from "@/lib/boost/provider";

const FINAL_STATUSES = ["completed", "partial", "failed", "cancelled", "refunded"];

export async function syncBoostProviderOrder(serviceOrderId: string): Promise<string> {
  const [current] = await db
    .select({ order: serviceOrders, boost: boostOrders })
    .from(serviceOrders)
    .innerJoin(boostOrders, eq(boostOrders.serviceOrderId, serviceOrders.id))
    .where(and(eq(serviceOrders.id, serviceOrderId), eq(serviceOrders.serviceType, "boost")))
    .limit(1);
  if (!current) throw new Error("Boost order not found.");
  if (FINAL_STATUSES.includes(current.boost.status)) return current.boost.status;
  if (!current.boost.providerOrderId) return current.boost.status;

  const providerStatus = await fetchProviderOrderStatus(current.boost.providerOrderId);
  let resultingStatus = current.boost.status;

  await db.transaction(async (tx) => {
    const [locked] = await tx
      .select({ order: serviceOrders, boost: boostOrders })
      .from(serviceOrders)
      .innerJoin(boostOrders, eq(boostOrders.serviceOrderId, serviceOrders.id))
      .where(eq(serviceOrders.id, serviceOrderId))
      .for("update");
    if (!locked || FINAL_STATUSES.includes(locked.boost.status)) {
      resultingStatus = locked?.boost.status ?? "missing";
      return;
    }

    const checkedAt = new Date();
    const remains = providerStatus.remaining;
    if (providerStatus.status === "unknown" || (remains !== null && remains > locked.boost.quantity)) {
      resultingStatus = "needs_review";
      await tx.update(boostOrders).set({
        status: resultingStatus,
        providerStatus: providerStatus.rawStatus || "Unknown",
        lastCheckedAt: checkedAt,
        updatedAt: checkedAt,
      }).where(eq(boostOrders.id, locked.boost.id));
      await tx.update(serviceOrders).set({ status: resultingStatus, updatedAt: checkedAt })
        .where(eq(serviceOrders.id, serviceOrderId));
      return;
    }

    if (providerStatus.status === "pending" || providerStatus.status === "processing") {
      resultingStatus = providerStatus.status;
      const delivered = remains === null
        ? locked.boost.deliveredQuantity
        : Math.max(0, locked.boost.quantity - remains);
      await tx.update(boostOrders).set({
        status: resultingStatus,
        providerStatus: providerStatus.rawStatus,
        deliveredQuantity: delivered,
        remainingQuantity: remains,
        lastCheckedAt: checkedAt,
        updatedAt: checkedAt,
      }).where(eq(boostOrders.id, locked.boost.id));
      await tx.update(serviceOrders).set({ status: "processing", updatedAt: checkedAt })
        .where(eq(serviceOrders.id, serviceOrderId));
      return;
    }

    if ((providerStatus.status === "partial" || providerStatus.status === "cancelled") && remains === null) {
      resultingStatus = "needs_review";
      await tx.update(boostOrders).set({
        status: resultingStatus,
        providerStatus: providerStatus.rawStatus,
        lastCheckedAt: checkedAt,
        updatedAt: checkedAt,
      }).where(eq(boostOrders.id, locked.boost.id));
      await tx.update(serviceOrders).set({ status: resultingStatus, updatedAt: checkedAt })
        .where(eq(serviceOrders.id, serviceOrderId));
      return;
    }

    const delivered = providerStatus.status === "completed" && remains === null
      ? locked.boost.quantity
      : remains === null
        ? 0
        : Math.max(0, locked.boost.quantity - remains);
    resultingStatus = delivered === locked.boost.quantity
      ? "completed"
      : providerStatus.status === "cancelled" && delivered === 0
        ? "cancelled"
        : delivered > 0
          ? "partial"
          : "failed";
    const refundCents = Math.floor(
      locked.order.amountCents * (locked.boost.quantity - delivered) / locked.boost.quantity,
    );

    if (refundCents > 0) {
      const [wallet] = await tx
        .update(wallets)
        .set({ balanceCents: sql`${wallets.balanceCents} + ${refundCents}`, updatedAt: checkedAt })
        .where(eq(wallets.userId, locked.order.userId))
        .returning({ id: wallets.id });
      if (!wallet) throw new Error("Wallet was not found for boost refund.");
      await tx.insert(walletTransactions).values({
        userId: locked.order.userId,
        type: "refund",
        amountCents: refundCents,
        status: "completed",
        reference: locked.order.reference,
        description: `Undelivered boost quantity refunded · ${locked.order.reference}`,
      });
      await tx.insert(notifications).values({
        userId: locked.order.userId,
        category: "wallet",
        title: "Boost order refund issued",
        body: "The undelivered portion of your boost order has been returned to your wallet.",
        url: "/dashboard/boost",
      });
    }

    await tx.update(boostOrders).set({
      status: resultingStatus,
      providerStatus: providerStatus.rawStatus,
      deliveredQuantity: delivered,
      remainingQuantity: remains,
      refundedCents: refundCents,
      lastCheckedAt: checkedAt,
      updatedAt: checkedAt,
    }).where(eq(boostOrders.id, locked.boost.id));
    await tx.update(serviceOrders).set({
      status: refundCents === locked.order.amountCents ? "refunded" : resultingStatus,
      updatedAt: checkedAt,
    }).where(eq(serviceOrders.id, serviceOrderId));
  });

  return resultingStatus;
}

export async function flagStuckBoostSubmissions(olderThanMinutes = 5): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanMinutes * 60_000);
  const rows = await db
    .select({ id: boostOrders.id, serviceOrderId: boostOrders.serviceOrderId })
    .from(boostOrders)
    .where(and(
      eq(boostOrders.status, "submitting"),
      sql`${boostOrders.providerOrderId} IS NULL`,
      sql`${boostOrders.createdAt} < ${cutoff}`,
    ))
    .limit(100);
  if (rows.length === 0) return 0;

  await db.transaction(async (tx) => {
    for (const row of rows) {
      await tx.update(boostOrders).set({
        status: "needs_review",
        providerStatus: "Submission unconfirmed",
        updatedAt: new Date(),
      }).where(eq(boostOrders.id, row.id));
      await tx.update(serviceOrders).set({ status: "needs_review", updatedAt: new Date() })
        .where(eq(serviceOrders.id, row.serviceOrderId));
    }
  });
  return rows.length;
}
