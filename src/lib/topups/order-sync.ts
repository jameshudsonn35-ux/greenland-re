import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { serviceOrders, topupOrders, walletTransactions, wallets } from "@/db/schema";
import { fetchReloadlyTransactionByCustomIdentifier } from "@/lib/topups/provider";

const FINAL_STATUSES = ["completed", "failed"];

export async function syncTopupOrder(serviceOrderId: string): Promise<string> {
  const [current] = await db
    .select({ order: serviceOrders, topup: topupOrders })
    .from(serviceOrders)
    .innerJoin(topupOrders, eq(topupOrders.serviceOrderId, serviceOrders.id))
    .where(and(eq(serviceOrders.id, serviceOrderId), eq(serviceOrders.serviceType, "topup")))
    .limit(1);
  if (!current) throw new Error("Top-up order not found.");
  if (FINAL_STATUSES.includes(current.topup.status)) return current.topup.status;

  const report = await fetchReloadlyTransactionByCustomIdentifier(current.topup.customIdentifier);
  let resultingStatus = current.topup.status;

  await db.transaction(async (tx) => {
    const [locked] = await tx
      .select({ order: serviceOrders, topup: topupOrders })
      .from(serviceOrders)
      .innerJoin(topupOrders, eq(topupOrders.serviceOrderId, serviceOrders.id))
      .where(eq(serviceOrders.id, serviceOrderId))
      .for("update");
    if (!locked || FINAL_STATUSES.includes(locked.topup.status)) {
      resultingStatus = locked?.topup.status ?? "missing";
      return;
    }

    const checkedAt = new Date();
    if (!report || report.status === "unknown") {
      resultingStatus = "needs_review";
      await tx.update(topupOrders).set({
        status: resultingStatus,
        providerStatus: report?.rawStatus || "Transaction not found in provider report",
        lastCheckedAt: checkedAt,
        updatedAt: checkedAt,
      }).where(eq(topupOrders.serviceOrderId, serviceOrderId));
      await tx.update(serviceOrders).set({ status: resultingStatus, updatedAt: checkedAt })
        .where(eq(serviceOrders.id, serviceOrderId));
      return;
    }

    if (report.status === "processing") {
      resultingStatus = "processing";
      await tx.update(topupOrders).set({
        status: resultingStatus,
        providerStatus: report.rawStatus,
        providerTransactionId: report.transactionId ?? locked.topup.providerTransactionId,
        operatorTransactionId: report.operatorTransactionId ?? locked.topup.operatorTransactionId,
        lastCheckedAt: checkedAt,
        updatedAt: checkedAt,
      }).where(eq(topupOrders.serviceOrderId, serviceOrderId));
      await tx.update(serviceOrders).set({ status: "processing", updatedAt: checkedAt })
        .where(eq(serviceOrders.id, serviceOrderId));
      return;
    }

    if (report.status === "completed") {
      resultingStatus = "completed";
      await tx.update(topupOrders).set({
        status: resultingStatus,
        providerStatus: report.rawStatus,
        providerTransactionId: report.transactionId ?? locked.topup.providerTransactionId,
        operatorTransactionId: report.operatorTransactionId ?? locked.topup.operatorTransactionId,
        lastCheckedAt: checkedAt,
        updatedAt: checkedAt,
      }).where(eq(topupOrders.serviceOrderId, serviceOrderId));
      await tx.update(serviceOrders).set({ status: "completed", updatedAt: checkedAt })
        .where(eq(serviceOrders.id, serviceOrderId));
      return;
    }

    const [wallet] = await tx
      .update(wallets)
      .set({
        balanceCents: sql`${wallets.balanceCents} + ${locked.order.amountCents}`,
        updatedAt: checkedAt,
      })
      .where(eq(wallets.userId, locked.order.userId))
      .returning({ id: wallets.id });
    if (!wallet) throw new Error("Wallet was not found for the confirmed top-up refund.");

    await tx.insert(walletTransactions).values({
      userId: locked.order.userId,
      type: "refund",
      amountCents: locked.order.amountCents,
      status: "completed",
      reference: locked.order.reference,
      description: `Failed top-up refunded · ${locked.order.reference}`,
    });
    resultingStatus = "failed";
    await tx.update(topupOrders).set({
      status: resultingStatus,
      providerStatus: report.rawStatus,
      providerTransactionId: report.transactionId ?? locked.topup.providerTransactionId,
      operatorTransactionId: report.operatorTransactionId ?? locked.topup.operatorTransactionId,
      refundedCents: locked.order.amountCents,
      lastCheckedAt: checkedAt,
      updatedAt: checkedAt,
    }).where(eq(topupOrders.serviceOrderId, serviceOrderId));
    await tx.update(serviceOrders).set({ status: "refunded", updatedAt: checkedAt })
      .where(eq(serviceOrders.id, serviceOrderId));
  });

  return resultingStatus;
}
