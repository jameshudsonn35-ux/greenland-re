import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  numberOrders,
  numberProviders,
  serviceOrders,
  walletTransactions,
  wallets,
} from "@/db/schema";
import { generateReference } from "@/lib/format";
import {
  createPvaOrder,
  fetchPvaOrder,
  NumberProviderError,
  type PvaOrder,
} from "@/lib/numbers/provider";

export class NumberOrderError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "NumberOrderError";
  }
}

export function presentNumberOrder(
  order: typeof serviceOrders.$inferSelect,
  activation: typeof numberOrders.$inferSelect,
) {
  return {
    id: order.id,
    reference: order.reference,
    title: order.title,
    amountCents: order.amountCents,
    status: activation.status,
    providerStatus: activation.providerStatus,
    countryCode: activation.countryCode.trim(),
    serviceCode: activation.serviceCode,
    serviceName: activation.serviceName,
    phoneNumber: activation.phoneNumber,
    otpCode: activation.otpCode,
    expiresAt: activation.expiresAt.toISOString(),
    createdAt: order.createdAt.toISOString(),
    refundedCents: activation.refundedCents,
  };
}

export type NumberOrderView = ReturnType<typeof presentNumberOrder>;

export async function getNumberOrder(serviceOrderId: string, userId?: string) {
  const conditions = [eq(serviceOrders.id, serviceOrderId), eq(serviceOrders.serviceType, "number")];
  if (userId) conditions.push(eq(serviceOrders.userId, userId));
  const [row] = await db
    .select({ order: serviceOrders, activation: numberOrders })
    .from(serviceOrders)
    .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
    .where(and(...conditions))
    .limit(1);
  return row ? presentNumberOrder(row.order, row.activation) : null;
}

export async function listNumberOrders(userId: string) {
  const rows = await db
    .select({ order: serviceOrders, activation: numberOrders })
    .from(serviceOrders)
    .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
    .where(and(eq(serviceOrders.userId, userId), eq(serviceOrders.serviceType, "number")))
    .orderBy(desc(serviceOrders.createdAt))
    .limit(60);
  return rows.map(({ order, activation }) => presentNumberOrder(order, activation));
}

async function applyProviderOrder(serviceOrderId: string, providerOrder: PvaOrder) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ order: serviceOrders, activation: numberOrders })
      .from(serviceOrders)
      .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
      .where(eq(serviceOrders.id, serviceOrderId))
      .for("update");
    if (!row || row.order.serviceType !== "number") {
      throw new NumberOrderError("Number order was not found.", 404);
    }
    if (row.activation.status === "completed" || row.activation.status === "refunded") return;

    const providerExpiry = providerOrder.expiresAt ? new Date(providerOrder.expiresAt) : null;
    const providerCreatedAt = providerOrder.createdAt ? new Date(providerOrder.createdAt) : null;
    const derivedExpiry = providerOrder.expiresInSeconds
      ? new Date(
        (providerCreatedAt && Number.isFinite(providerCreatedAt.getTime()) ? providerCreatedAt.getTime() : Date.now())
        + providerOrder.expiresInSeconds * 1000,
      )
      : null;
    const expiresAt = providerExpiry && Number.isFinite(providerExpiry.getTime())
      ? providerExpiry
      : derivedExpiry ?? row.activation.expiresAt;
    const otpCode = providerOrder.otpCode?.trim() ?? "";
    const phoneNumber = providerOrder.phoneNumber ?? row.activation.phoneNumber;
    const status = otpCode
      ? "completed"
      : providerOrder.status === "expired" || providerOrder.status === "cancelled"
        ? "expired"
        : providerOrder.status === "completed"
          ? "needs_review"
          : phoneNumber
            ? "active"
            : "provisioning";
    const checkedAt = new Date();

    await tx.update(numberOrders).set({
      providerOrderId: providerOrder.id,
      phoneNumber,
      providerStatus: providerOrder.status,
      status,
      otpCode,
      expiresAt,
      lastCheckedAt: checkedAt,
      updatedAt: checkedAt,
    }).where(eq(numberOrders.serviceOrderId, serviceOrderId));
    await tx.update(serviceOrders).set({
      subtitle: phoneNumber,
      status: status === "completed" ? "completed"
        : status === "expired" ? "refunded"
          : status === "needs_review" ? "needs_review"
            : status === "active" ? "active" : "processing",
      updatedAt: checkedAt,
    }).where(eq(serviceOrders.id, serviceOrderId));

    if (status === "expired" && row.activation.refundedCents < row.order.amountCents) {
      const refundCents = row.order.amountCents - row.activation.refundedCents;
      const [wallet] = await tx
        .update(wallets)
        .set({
          balanceCents: sql`${wallets.balanceCents} + ${refundCents}`,
          updatedAt: checkedAt,
        })
        .where(eq(wallets.userId, row.order.userId))
        .returning({ id: wallets.id });
      if (!wallet) throw new Error("User wallet was not found for the confirmed number refund.");

      await tx.insert(walletTransactions).values({
        userId: row.order.userId,
        type: "refund",
        amountCents: refundCents,
        status: "completed",
        reference: generateReference("REF"),
        relatedReference: row.order.reference,
        description: `Number activation refund · ${row.order.reference}`,
      });
      await tx.update(numberOrders).set({ refundedCents: row.order.amountCents })
        .where(eq(numberOrders.serviceOrderId, serviceOrderId));
    }
  });
}

async function refundRejectedProvision(serviceOrderId: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ order: serviceOrders, activation: numberOrders })
      .from(serviceOrders)
      .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
      .where(eq(serviceOrders.id, serviceOrderId))
      .for("update");
    if (!row || row.activation.refundedCents >= row.order.amountCents) return;

    const refundCents = row.order.amountCents - row.activation.refundedCents;
    const checkedAt = new Date();
    const [wallet] = await tx
      .update(wallets)
      .set({
        balanceCents: sql`${wallets.balanceCents} + ${refundCents}`,
        updatedAt: checkedAt,
      })
      .where(eq(wallets.userId, row.order.userId))
      .returning({ id: wallets.id });
    if (!wallet) throw new Error("User wallet was not found for the number order refund.");

    await tx.insert(walletTransactions).values({
      userId: row.order.userId,
      type: "refund",
      amountCents: refundCents,
      status: "completed",
      reference: generateReference("REF"),
      relatedReference: row.order.reference,
      description: `Rejected number activation refunded · ${row.order.reference}`,
    });
    await tx.update(numberOrders).set({
      status: "failed",
      providerStatus: "rejected",
      refundedCents: row.order.amountCents,
      updatedAt: checkedAt,
    }).where(eq(numberOrders.serviceOrderId, serviceOrderId));
    await tx.update(serviceOrders).set({ status: "refunded", updatedAt: checkedAt })
      .where(eq(serviceOrders.id, serviceOrderId));
  });
}

export async function provisionNumberOrder(
  serviceOrderId: string,
): Promise<{ order: NumberOrderView | null; uncertain: boolean }> {
  const [row] = await db
    .select({ order: serviceOrders, activation: numberOrders, provider: numberProviders })
    .from(serviceOrders)
    .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
    .innerJoin(numberProviders, eq(numberProviders.id, numberOrders.providerId))
    .where(eq(serviceOrders.id, serviceOrderId))
    .limit(1);
  if (!row || row.order.serviceType !== "number") {
    throw new NumberOrderError("Number order was not found.", 404);
  }
  if (row.activation.providerOrderId) {
    return { order: await refreshNumberOrder(serviceOrderId), uncertain: false };
  }
  if (row.activation.status !== "provisioning") {
    return { order: presentNumberOrder(row.order, row.activation), uncertain: false };
  }
  if (row.activation.operatorId === null) {
    throw new NumberOrderError("The selected provider route is missing. Contact support before retrying.", 409);
  }

  try {
    const providerOrder = await createPvaOrder({
      countryCode: row.activation.countryCode.trim(),
      serviceCode: row.activation.serviceCode,
      operatorId: row.activation.operatorId,
      idempotencyKey: row.activation.idempotencyKey,
    });
    await applyProviderOrder(serviceOrderId, providerOrder);
  } catch (error) {
    if (error instanceof NumberProviderError && error.uncertain) {
      await db.update(numberOrders).set({
        providerStatus: "submission_uncertain",
        updatedAt: new Date(),
      }).where(and(
        eq(numberOrders.serviceOrderId, serviceOrderId),
        eq(numberOrders.providerStatus, "provisioning"),
      ));
      return { order: await getNumberOrder(serviceOrderId), uncertain: true };
    }
    if (error instanceof NumberProviderError && error.kind === "rejected") {
      await refundRejectedProvision(serviceOrderId);
    }
    throw error;
  }
  return { order: await getNumberOrder(serviceOrderId), uncertain: false };
}

export async function refreshNumberOrder(serviceOrderId: string): Promise<NumberOrderView | null> {
  const [row] = await db
    .select({ order: serviceOrders, activation: numberOrders })
    .from(serviceOrders)
    .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
    .where(eq(serviceOrders.id, serviceOrderId))
    .limit(1);
  if (!row || row.order.serviceType !== "number") {
    throw new NumberOrderError("Number order was not found.", 404);
  }
  if (
    row.activation.status === "completed"
    || row.activation.status === "expired"
    || row.activation.status === "refunded"
    || row.activation.status === "failed"
  ) {
    return getNumberOrder(serviceOrderId);
  }
  if (!row.activation.providerOrderId) {
    const result = await provisionNumberOrder(serviceOrderId);
    return result.order;
  }

  const providerOrder = await fetchPvaOrder(row.activation.providerOrderId);
  await applyProviderOrder(serviceOrderId, providerOrder);
  return getNumberOrder(serviceOrderId);
}

export async function cancelExpiredNumberOrder(serviceOrderId: string, userId: string) {
  const [row] = await db
    .select({ order: serviceOrders, activation: numberOrders })
    .from(serviceOrders)
    .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
    .where(and(
      eq(serviceOrders.id, serviceOrderId),
      eq(serviceOrders.userId, userId),
      eq(serviceOrders.serviceType, "number"),
    ))
    .limit(1);
  if (!row) throw new NumberOrderError("Number order was not found.", 404);
  if (Date.now() < row.activation.expiresAt.getTime()) {
    throw new NumberOrderError("You can cancel and receive a refund after the activation timer expires.", 409);
  }

  const refreshed = await refreshNumberOrder(serviceOrderId);
  if (!refreshed) throw new NumberOrderError("Number order was not found.", 404);
  if (refreshed.status !== "expired" && refreshed.status !== "refunded" && refreshed.status !== "failed") {
    throw new NumberOrderError(
      "PVAPins has not confirmed that this activation expired. Check again shortly; the balance has not been refunded.",
      409,
    );
  }
  return refreshed;
}
