import { and, eq, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { p2pOffers, serviceOrders } from "@/db/schema";
import { isUuid } from "@/lib/format";

export function getP2pReservation(details: Record<string, unknown>) {
  const offerId = details.offerId;
  const cryptoAmount = Number(details.cryptoAmount);

  if (typeof offerId !== "string" || !isUuid(offerId) || !Number.isFinite(cryptoAmount) || cryptoAmount <= 0) {
    return null;
  }

  return { offerId, cryptoAmount };
}

export async function expirePendingP2pOrders(): Promise<void> {
  const now = new Date();
  const candidates = await db
    .select({ id: serviceOrders.id })
    .from(serviceOrders)
    .where(
      and(
        eq(serviceOrders.serviceType, "p2p"),
        eq(serviceOrders.status, "pending"),
        lte(serviceOrders.expiresAt, now)
      )
    );

  for (const candidate of candidates) {
    await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(serviceOrders)
        .where(eq(serviceOrders.id, candidate.id))
        .for("update")
        .limit(1);

      if (
        !order ||
        order.serviceType !== "p2p" ||
        order.status !== "pending" ||
        !order.expiresAt ||
        order.expiresAt > now
      ) {
        return;
      }

      const details = (order.details ?? {}) as Record<string, unknown>;
      await tx
        .update(serviceOrders)
        .set({
          status: "cancelled",
          details: { ...details, expiredAt: now.toISOString(), cancelReason: "payment_window_expired" },
          updatedAt: now,
        })
        .where(eq(serviceOrders.id, order.id));

      const reservation = getP2pReservation(details);
      if (reservation) {
        await tx
          .update(p2pOffers)
          .set({
            availableAmount: sql`ROUND(${p2pOffers.availableAmount}::numeric + ${reservation.cryptoAmount}, 8)::real`,
          })
          .where(eq(p2pOffers.id, reservation.offerId));
      }
    });
  }
}
