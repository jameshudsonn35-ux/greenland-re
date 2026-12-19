import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  giftCatalogItems,
  giftDeliveryEvents,
  giftOrders,
  notifications,
  serviceOrders,
  users,
  walletTransactions,
  wallets,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference } from "@/lib/format";
import {
  encryptGiftSecret,
  GiftRecipientEncryptionConfigError,
} from "@/lib/gift-recipient-crypto";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  status: z.enum(["processing", "shipped", "delivered", "cancelled"]),
  deliveryPayload: z.string().trim().min(4).max(1000).optional(),
  trackingNumber: z.string().trim().max(120).optional(),
  trackingUrl: z.string().trim().max(1000).optional(),
});

class GiftOrderUpdateError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const isAdmin = user.role === "admin";

  const { reference } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid gift-order update." }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid gift-order update." }, { status: 400 });
  }

  try {
    const updated = await db.transaction(async (tx) => {
      const [record] = await tx
        .select({
          giftOrder: giftOrders,
          order: serviceOrders,
          product: giftCatalogItems,
        })
        .from(giftOrders)
        .innerJoin(serviceOrders, eq(giftOrders.serviceOrderId, serviceOrders.id))
        .innerJoin(giftCatalogItems, eq(giftOrders.giftId, giftCatalogItems.id))
        .where(eq(serviceOrders.reference, reference))
        .for("update")
        .limit(1);
      if (!record) throw new GiftOrderUpdateError("Gift order not found.", 404);
      if (record.order.userId !== user.id && !isAdmin) {
        throw new GiftOrderUpdateError("Forbidden", 403);
      }

      const currentStatus = record.giftOrder.status;
      const nextStatus = parsed.data.status;
      if (currentStatus === nextStatus) {
        return { reference, status: currentStatus };
      }
      if (!isAdmin && (nextStatus !== "cancelled" || currentStatus !== "pending")) {
        throw new GiftOrderUpdateError("You can only cancel a gift order before fulfillment begins.", 409);
      }

      const allowedTransitions: Record<string, string[]> = {
        pending: ["processing", "cancelled"],
        processing: ["shipped", "delivered", "cancelled"],
        shipped: ["delivered"],
        delivered: [],
        cancelled: [],
      };
      if (!allowedTransitions[currentStatus]?.includes(nextStatus)) {
        throw new GiftOrderUpdateError("This gift order cannot move to that status.", 409);
      }
      if (nextStatus === "shipped" && record.giftOrder.fulfillmentModeSnapshot !== "physical") {
        throw new GiftOrderUpdateError("Digital gifts cannot be marked as shipped.", 400);
      }
      if (nextStatus === "delivered" && record.giftOrder.fulfillmentModeSnapshot === "digital" && !parsed.data.deliveryPayload) {
        throw new GiftOrderUpdateError("Enter the actual gift code or delivery link before marking this gift delivered.", 400);
      }
      if (nextStatus === "delivered" && record.giftOrder.fulfillmentModeSnapshot === "physical" && currentStatus !== "shipped") {
        throw new GiftOrderUpdateError("Ship the physical gift before marking it delivered.", 409);
      }
      if (nextStatus !== "delivered" && parsed.data.deliveryPayload) {
        throw new GiftOrderUpdateError("A delivery code can only be added when marking the gift delivered.", 400);
      }
      if (nextStatus !== "shipped" && (parsed.data.trackingNumber || parsed.data.trackingUrl)) {
        throw new GiftOrderUpdateError("Tracking details can only be added when marking the gift shipped.", 400);
      }
      if (parsed.data.trackingUrl) {
        let trackingUrl: URL;
        try {
          trackingUrl = new URL(parsed.data.trackingUrl);
        } catch {
          throw new GiftOrderUpdateError("Enter a valid tracking link.", 400);
        }
        if (!["http:", "https:"].includes(trackingUrl.protocol) || trackingUrl.username || trackingUrl.password) {
          throw new GiftOrderUpdateError("Enter a valid HTTP or HTTPS tracking link.", 400);
        }
      }

      const now = new Date();
      const serviceStatus = nextStatus === "cancelled"
        ? "refunded"
        : nextStatus === "shipped"
          ? "processing"
          : nextStatus;

      if (nextStatus === "cancelled") {
        const [refundedWallet] = await tx
          .update(wallets)
          .set({
            balanceCents: sql`${wallets.balanceCents} + ${record.order.amountCents}`,
            updatedAt: now,
          })
          .where(eq(wallets.userId, record.order.userId))
          .returning({ id: wallets.id });
        if (!refundedWallet) {
          throw new GiftOrderUpdateError("The buyer wallet is unavailable. Contact support.", 409);
        }

        await tx.insert(walletTransactions).values({
          userId: record.order.userId,
          type: "refund",
          amountCents: record.order.amountCents,
          status: "completed",
          reference: generateReference("REF"),
          relatedReference: record.order.reference,
          description: `Gift order refund · ${record.order.reference}`,
        });

        await tx
          .update(giftCatalogItems)
          .set({
            soldCount: sql`greatest(0, ${giftCatalogItems.soldCount} - 1)`,
            ...(record.giftOrder.stockReserved
              ? { stockQuantity: sql`${giftCatalogItems.stockQuantity} + 1` }
              : {}),
            updatedAt: now,
          })
          .where(eq(giftCatalogItems.id, record.product.id));
      }

      await tx
        .update(giftOrders)
        .set({
          status: nextStatus,
          ...(nextStatus === "delivered" && parsed.data.deliveryPayload
            ? { deliveryPayloadCiphertext: encryptGiftSecret(parsed.data.deliveryPayload) }
            : {}),
          ...(nextStatus === "shipped" && parsed.data.trackingNumber
            ? { trackingNumber: parsed.data.trackingNumber }
            : {}),
          ...(nextStatus === "shipped" && parsed.data.trackingUrl
            ? { trackingUrl: parsed.data.trackingUrl }
            : {}),
          ...(nextStatus === "shipped" ? { shippedAt: now } : {}),
          ...(nextStatus === "delivered" ? { deliveredAt: now } : {}),
          ...(nextStatus === "cancelled" ? { cancelledAt: now } : {}),
          updatedAt: now,
        })
        .where(eq(giftOrders.id, record.giftOrder.id));
      await tx
        .update(serviceOrders)
        .set({ status: serviceStatus, updatedAt: now })
        .where(eq(serviceOrders.id, record.order.id));
      await tx.insert(giftDeliveryEvents).values({
        giftOrderId: record.giftOrder.id,
        previousStatus: currentStatus,
        status: nextStatus,
        actorId: user.id,
        note: nextStatus === "cancelled"
          ? `Order cancelled and refunded by ${isAdmin ? "the Greenland team" : "the buyer"}.`
          : `Order marked ${nextStatus} by the Greenland team.`,
        createdAt: now,
      });
      const notificationRows = [{
        userId: record.order.userId,
        category: nextStatus === "cancelled" ? "wallet" : "order",
        title: nextStatus === "cancelled"
          ? `Gift order refunded · ${record.order.reference}`
          : `Gift order ${nextStatus} · ${record.order.reference}`,
        body: nextStatus === "cancelled"
          ? "The gift order was cancelled and the full amount was returned to your wallet."
          : `Your gift order is now marked ${nextStatus}.`,
        url: "/dashboard/gifting",
      }];
      if (nextStatus === "cancelled" && !isAdmin) {
        const admins = await tx.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
        notificationRows.push(...admins.map((admin) => ({
          userId: admin.id,
          category: "order",
          title: `Gift order cancelled · ${record.order.reference}`,
          body: "The buyer cancelled the gift order before fulfillment.",
          url: "/dashboard/gifting",
        })));
      }
      await tx.insert(notifications).values(notificationRows);

      return { reference, status: nextStatus };
    });

    return NextResponse.json({ order: updated });
  } catch (error) {
    if (error instanceof GiftOrderUpdateError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof GiftRecipientEncryptionConfigError) {
      return NextResponse.json({ error: "Secure gift fulfillment is not configured. Please contact support." }, { status: 503 });
    }
    console.error("gift order PATCH error:", error);
    return NextResponse.json({ error: "Could not update the gift order." }, { status: 500 });
  }
}
