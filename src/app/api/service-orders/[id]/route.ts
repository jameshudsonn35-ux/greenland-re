import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { giftCardOffers, notifications, serviceOrders, users, wallets, walletTransactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference, isUuid } from "@/lib/format";

const patchSchema = z.object({
  action: z.enum([
    "simulate_sms",
    "reveal",
    "confirm",
    "deliver",
    "mark_paid",
    "release",
    "cancel",
    "refund",
    "advance_milestone",
    "complete",
  ]),
  payload: z.string().max(1000).optional(),
});

class GiftCardActionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [order] = await db.select().from(serviceOrders).where(eq(serviceOrders.id, id)).limit(1);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.userId !== user.id && order.merchantId !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (order.serviceType === "p2p") {
    return NextResponse.json({ error: "Use the P2P trade room to update this order." }, { status: 409 });
  }
  if (order.serviceType === "website_project") {
    return NextResponse.json({ error: "Use the website project page to manage this request." }, { status: 409 });
  }
  if (order.serviceType === "gift") {
    return NextResponse.json({ error: "Use the gifting order workflow to manage this gift." }, { status: 409 });
  }
  if (order.serviceType === "premium") {
    return NextResponse.json({ error: "Use the premium subscription order workflow to manage this order." }, { status: 409 });
  }
  if (order.serviceType === "topup") {
    return NextResponse.json({ error: "Use the provider-backed top-up order workflow to manage this order." }, { status: 409 });
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid action" }, { status: 400 });

  const { action, payload } = parsed.data;
  const details = (order.details ?? {}) as Record<string, unknown>;

  if (order.serviceType === "giftcard") {
    const storedPayout = details.sellerPayoutCents;
    const payoutCents = typeof storedPayout === "number"
      && Number.isInteger(storedPayout)
      && storedPayout >= 0
      && storedPayout <= order.amountCents
      ? storedPayout
      : order.amountCents;
    try {
      if (action === "deliver") {
        if (order.merchantId !== user.id) {
          return NextResponse.json({ error: "Only this offer's seller can deliver the code." }, { status: 403 });
        }
        const code = payload?.trim();
        if (!code || code.length < 4) {
          return NextResponse.json({ error: "Enter the actual gift-card code before delivery." }, { status: 400 });
        }
        const [updated] = await db
          .update(serviceOrders)
          .set({
            status: "delivered",
            deliveryPayload: code,
            details: { ...details, deliveredAt: new Date().toISOString(), revealed: false },
            updatedAt: new Date(),
          })
          .where(and(eq(serviceOrders.id, id), eq(serviceOrders.merchantId, user.id), eq(serviceOrders.status, "pending")))
          .returning();
        if (!updated) return NextResponse.json({ error: "This order is no longer awaiting delivery." }, { status: 409 });
        await db.insert(notifications).values({
          userId: order.userId,
          category: "order",
          title: `Gift-card code delivered · ${order.reference}`,
          body: "Your seller has delivered the gift card. Check the region and redeem the code before confirming.",
          url: "/dashboard/gift-cards",
        });
        return NextResponse.json({ order: { ...updated, deliveryPayload: "" } });
      }

      if (action === "reveal") {
        if (order.userId !== user.id) {
          return NextResponse.json({ error: "Only the buyer can reveal the gift-card code." }, { status: 403 });
        }
        if (order.status !== "delivered" || !order.deliveryPayload) {
          return NextResponse.json({ error: "The seller has not delivered a code yet." }, { status: 409 });
        }
        const [updated] = await db
          .update(serviceOrders)
          .set({ details: { ...details, revealed: true }, updatedAt: new Date() })
          .where(and(eq(serviceOrders.id, id), eq(serviceOrders.userId, user.id), eq(serviceOrders.status, "delivered")))
          .returning();
        if (!updated) return NextResponse.json({ error: "This order is no longer available to reveal." }, { status: 409 });
        return NextResponse.json({ order: updated });
      }

      if (action === "confirm") {
        if (order.userId !== user.id) {
          return NextResponse.json({ error: "Only the buyer can confirm this order." }, { status: 403 });
        }
        if (order.status !== "delivered" || details.revealed !== true || !order.deliveryPayload || !order.merchantId) {
          return NextResponse.json({ error: "Reveal and verify the delivered code before confirming." }, { status: 409 });
        }
        const sellerId = order.merchantId;

        const updated = await db.transaction(async (tx) => {
          const [completed] = await tx
            .update(serviceOrders)
            .set({ status: "completed", updatedAt: new Date() })
            .where(and(eq(serviceOrders.id, id), eq(serviceOrders.userId, user.id), eq(serviceOrders.status, "delivered")))
            .returning();
          if (!completed) throw new GiftCardActionError("This order is no longer awaiting confirmation.", 409);

          const [released] = await tx
            .update(wallets)
            .set({
              pendingCents: sql`${wallets.pendingCents} - ${payoutCents}`,
              balanceCents: sql`${wallets.balanceCents} + ${payoutCents}`,
              updatedAt: new Date(),
            })
            .where(and(eq(wallets.userId, sellerId), gte(wallets.pendingCents, payoutCents)))
            .returning({ id: wallets.id });
          if (!released) throw new GiftCardActionError("Held seller funds are unavailable. Contact support.", 409);

          await tx
            .update(users)
            .set({ sellerSalesCount: sql`${users.sellerSalesCount} + 1` })
            .where(eq(users.id, sellerId));
          const [releasedEntry] = typeof details.sellerHoldReference === "string"
            ? await tx
              .update(walletTransactions)
              .set({ type: "sale_release", status: "completed" })
              .where(and(
                eq(walletTransactions.userId, sellerId),
                eq(walletTransactions.reference, details.sellerHoldReference),
              ))
              .returning({ id: walletTransactions.id })
            : [];
          if (!releasedEntry) {
            await tx.insert(walletTransactions).values({
              userId: sellerId,
              type: "sale_release",
              amountCents: payoutCents,
              status: "completed",
              reference: generateReference("REL"),
              description: `Gift-card sale released · ${order.reference}`,
            });
          }
          return completed;
        });

        return NextResponse.json({ order: updated });
      }

      if (action === "cancel" || action === "refund") {
        if (order.userId !== user.id) {
          return NextResponse.json({ error: "Only the buyer can cancel this order." }, { status: 403 });
        }
        if (order.status !== "pending" || !order.merchantId || typeof details.offerId !== "string" || !isUuid(details.offerId)) {
          return NextResponse.json({ error: "Gift-card orders can only be cancelled before the seller delivers." }, { status: 409 });
        }
        const sellerId = order.merchantId;
        const offerId = details.offerId;
        const refunded = await db.transaction(async (tx) => {
          const [cancelled] = await tx
            .update(serviceOrders)
            .set({ status: "refunded", updatedAt: new Date() })
            .where(and(eq(serviceOrders.id, id), eq(serviceOrders.userId, user.id), eq(serviceOrders.status, "pending")))
            .returning();
          if (!cancelled) throw new GiftCardActionError("This order is no longer eligible for cancellation.", 409);

          const [buyerWallet] = await tx
            .update(wallets)
            .set({
              balanceCents: sql`${wallets.balanceCents} + ${order.amountCents}`,
              updatedAt: new Date(),
            })
            .where(eq(wallets.userId, order.userId))
            .returning({ id: wallets.id });
          if (!buyerWallet) throw new GiftCardActionError("Buyer wallet is unavailable. Contact support.", 409);

          const [sellerWallet] = await tx
            .update(wallets)
            .set({
              pendingCents: sql`${wallets.pendingCents} - ${payoutCents}`,
              updatedAt: new Date(),
            })
            .where(and(eq(wallets.userId, sellerId), gte(wallets.pendingCents, payoutCents)))
            .returning({ id: wallets.id });
          if (!sellerWallet) throw new GiftCardActionError("Held seller funds are unavailable. Contact support.", 409);

          await tx
            .update(giftCardOffers)
            .set({ stock: sql`${giftCardOffers.stock} + 1` })
            .where(eq(giftCardOffers.id, offerId));
          await tx.insert(walletTransactions).values({
            userId: order.userId,
            type: "refund",
            amountCents: order.amountCents,
            status: "completed",
            reference: generateReference("REF"),
            relatedReference: order.reference,
            description: `Gift-card order refund · ${order.reference}`,
          });
          if (typeof details.sellerHoldReference === "string") {
            await tx
              .update(walletTransactions)
              .set({ status: "cancelled" })
              .where(and(
                eq(walletTransactions.userId, sellerId),
                eq(walletTransactions.reference, details.sellerHoldReference),
              ));
          }
          return cancelled;
        });
        return NextResponse.json({ order: refunded });
      }

      return NextResponse.json({ error: "Unsupported action for a gift-card order." }, { status: 400 });
    } catch (error) {
      if (error instanceof GiftCardActionError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      console.error("gift-card order update error:", error);
      return NextResponse.json({ error: "Could not update the gift-card order." }, { status: 500 });
    }
  }

  if (action === "simulate_sms") {
    const code = String(Math.floor(100000 + Math.random() * 899999));
    const [updated] = await db
      .update(serviceOrders)
      .set({
        status: "completed",
        deliveryPayload: code,
        details: { ...details, smsCode: code, smsText: `Your verification code is ${code}. Do not share it.` },
        updatedAt: new Date(),
      })
      .where(eq(serviceOrders.id, id))
      .returning();
    return NextResponse.json({ order: updated });
  }

  if (action === "reveal") {
    const [updated] = await db
      .update(serviceOrders)
      .set({ details: { ...details, revealed: true }, updatedAt: new Date() })
      .where(eq(serviceOrders.id, id))
      .returning();
    return NextResponse.json({ order: updated });
  }

  if (action === "deliver") {
    const [updated] = await db
      .update(serviceOrders)
      .set({
        status: "delivered",
        deliveryPayload: payload?.trim() || order.deliveryPayload || `GL-CODE-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
        updatedAt: new Date(),
      })
      .where(eq(serviceOrders.id, id))
      .returning();
    return NextResponse.json({ order: updated });
  }

  if (action === "mark_paid") {
    const [updated] = await db
      .update(serviceOrders)
      .set({ status: "processing", details: { ...details, paidAt: new Date().toISOString() }, updatedAt: new Date() })
      .where(eq(serviceOrders.id, id))
      .returning();
    return NextResponse.json({ order: updated });
  }

  if (action === "confirm" || action === "release" || action === "complete") {
    const [updated] = await db
      .update(serviceOrders)
      .set({ status: "completed", updatedAt: new Date() })
      .where(eq(serviceOrders.id, id))
      .returning();
    return NextResponse.json({ order: updated });
  }

  if (action === "advance_milestone") {
    const current = Number(details.milestone ?? 1);
    const next = Math.min(4, current + 1);
    const [updated] = await db
      .update(serviceOrders)
      .set({
        status: next >= 4 ? "completed" : "processing",
        details: { ...details, milestone: next },
        updatedAt: new Date(),
      })
      .where(eq(serviceOrders.id, id))
      .returning();
    return NextResponse.json({ order: updated });
  }

  if (action === "cancel" || action === "refund") {
    if (order.status === "completed" || order.status === "refunded" || order.status === "cancelled") {
      return NextResponse.json({ error: "Order already closed." }, { status: 400 });
    }
    const shouldRefund = order.amountCents > 0 && order.serviceType !== "p2p" && order.serviceType !== "website_project";
    const updated = await db.transaction(async (tx) => {
      const [u] = await tx
        .update(serviceOrders)
        .set({ status: shouldRefund ? "refunded" : "cancelled", updatedAt: new Date() })
        .where(eq(serviceOrders.id, id))
        .returning();

      if (shouldRefund) {
        await tx
          .update(wallets)
          .set({ balanceCents: sql`${wallets.balanceCents} + ${order.amountCents}`, updatedAt: new Date() })
          .where(eq(wallets.userId, order.userId));
        await tx.insert(walletTransactions).values({
          userId: order.userId,
          type: "refund",
          amountCents: order.amountCents,
          status: "completed",
          reference: generateReference("REF"),
          relatedReference: order.reference,
          description: `Refund · ${order.reference} (${order.title})`,
        });
      }
      return u;
    });
    return NextResponse.json({ order: updated });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
