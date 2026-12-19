import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { p2pOffers, serviceOrders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getP2pReservation, expirePendingP2pOrders } from "@/lib/p2p-trades";

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  action: z.enum(["mark_paid", "confirm_payment", "mark_crypto_sent", "confirm_received", "cancel", "dispute"]),
  transactionHash: z.string().trim().min(8).max(128).optional(),
  reason: z.string().trim().min(5).max(1000).optional(),
});

type RouteContext = { params: Promise<{ reference: string }> };

function isParticipant(order: typeof serviceOrders.$inferSelect, userId: string): boolean {
  return order.userId === userId || order.merchantId === userId;
}

function isLegacyP2pOrder(order: typeof serviceOrders.$inferSelect): boolean {
  const details = (order.details ?? {}) as Record<string, unknown>;
  return details.p2pVersion !== 1;
}

export async function GET(_req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reference } = await params;
  try {
    await expirePendingP2pOrders();
    const [order] = await db
      .select()
      .from(serviceOrders)
      .where(and(eq(serviceOrders.reference, reference), eq(serviceOrders.serviceType, "p2p")))
      .limit(1);

    if (!order) return NextResponse.json({ error: "Trade not found." }, { status: 404 });
    if (!isParticipant(order, user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    return NextResponse.json({
      order,
      viewerRole: order.userId === user.id ? "buyer" : "seller",
      isLegacy: isLegacyP2pOrder(order),
    });
  } catch (error) {
    console.error("P2P order lookup failed:", error);
    return NextResponse.json({ error: "Could not load this trade." }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reference } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid action" }, { status: 400 });
  }

  try {
    await expirePendingP2pOrders();
    const [current] = await db
      .select()
      .from(serviceOrders)
      .where(and(eq(serviceOrders.reference, reference), eq(serviceOrders.serviceType, "p2p")))
      .limit(1);

    if (!current) return NextResponse.json({ error: "Trade not found." }, { status: 404 });
    if (!isParticipant(current, user.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (isLegacyP2pOrder(current)) {
      return NextResponse.json({ error: "This older trade is read-only and cannot be updated." }, { status: 409 });
    }

    const result = await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(serviceOrders)
        .where(eq(serviceOrders.id, current.id))
        .for("update")
        .limit(1);

      if (!order || order.serviceType !== "p2p") {
        return { error: "Trade not found.", status: 404 as const };
      }
      if (!isParticipant(order, user.id)) return { error: "Forbidden", status: 403 as const };

      const details = (order.details ?? {}) as Record<string, unknown>;
      const now = new Date();
      const action = parsed.data.action;
      const isBuyer = order.userId === user.id;
      const isSeller = order.merchantId === user.id;

      const updateOrder = async (
        status: string,
        nextDetails: Record<string, unknown> = details
      ) => {
        const [updated] = await tx
          .update(serviceOrders)
          .set({ status, details: nextDetails, updatedAt: now })
          .where(eq(serviceOrders.id, order.id))
          .returning();
        if (!updated) throw new Error("P2P order update returned no row.");
        return updated;
      };

      const restoreInventory = async () => {
        const reservation = getP2pReservation(details);
        if (!reservation || details.inventoryRestoredAt) return;

        await tx
          .update(p2pOffers)
          .set({
            availableAmount: sql`ROUND(${p2pOffers.availableAmount}::numeric + ${reservation.cryptoAmount}, 8)::real`,
          })
          .where(eq(p2pOffers.id, reservation.offerId));
      };

      if (action === "mark_paid") {
        if (!isBuyer) return { error: "Only the buyer can mark the fiat payment as sent.", status: 403 as const };
        if (order.status !== "pending") return { error: "This trade is no longer awaiting payment.", status: 409 as const };
        if (!order.expiresAt || order.expiresAt <= now) {
          await restoreInventory();
          const expired = await updateOrder("cancelled", {
            ...details,
            expiredAt: now.toISOString(),
            cancelReason: "payment_window_expired",
            inventoryRestoredAt: now.toISOString(),
          });
          return { order: expired, error: "The payment window expired and the offer was released.", status: 409 as const };
        }

        const updated = await updateOrder("processing", { ...details, paidAt: now.toISOString() });
        return { order: updated };
      }

      if (action === "confirm_payment") {
        if (!isSeller) return { error: "Only the seller can confirm receipt of fiat.", status: 403 as const };
        if (order.status !== "processing" || details.sellerFiatReceivedAt) {
          return { error: "This trade is not waiting for payment confirmation.", status: 409 as const };
        }

        const updated = await updateOrder("processing", { ...details, sellerFiatReceivedAt: now.toISOString() });
        return { order: updated };
      }

      if (action === "mark_crypto_sent") {
        if (!isSeller) return { error: "Only the seller can mark crypto as sent.", status: 403 as const };
        if (order.status !== "processing" || !details.sellerFiatReceivedAt) {
          return { error: "Confirm the fiat payment before marking crypto as sent.", status: 409 as const };
        }
        if (!parsed.data.transactionHash) {
          return { error: "Enter the transaction hash before continuing.", status: 400 as const };
        }

        const updated = await updateOrder("delivered", {
          ...details,
          transactionHash: parsed.data.transactionHash,
          cryptoSentAt: now.toISOString(),
        });
        return { order: updated };
      }

      if (action === "confirm_received") {
        if (!isBuyer) return { error: "Only the buyer can confirm crypto receipt.", status: 403 as const };
        if (order.status !== "delivered") return { error: "The seller has not marked crypto as sent.", status: 409 as const };

        const updated = await updateOrder("completed", { ...details, completedAt: now.toISOString() });
        return { order: updated };
      }

      if (action === "cancel") {
        if (order.status !== "pending") {
          return { error: "A trade cannot be cancelled after the buyer marks payment as sent.", status: 409 as const };
        }

        await restoreInventory();
        const updated = await updateOrder("cancelled", {
          ...details,
          cancelledAt: now.toISOString(),
          inventoryRestoredAt: now.toISOString(),
        });
        return { order: updated };
      }

      if (!isBuyer && !isSeller) return { error: "Forbidden", status: 403 as const };
      if (!["processing", "delivered"].includes(order.status)) {
        return { error: "A dispute can only be opened after payment is marked as sent.", status: 409 as const };
      }
      if (!parsed.data.reason) return { error: "Describe the issue before opening a dispute.", status: 400 as const };

      const updated = await updateOrder("disputed", {
        ...details,
        disputeReason: parsed.data.reason,
        disputedAt: now.toISOString(),
        disputedBy: user.id,
      });
      return { order: updated };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error, order: result.order }, { status: result.status });
    }

    return NextResponse.json({ order: result.order });
  } catch (error) {
    console.error("P2P order update failed:", error);
    return NextResponse.json({ error: "Could not update this trade." }, { status: 500 });
  }
}
