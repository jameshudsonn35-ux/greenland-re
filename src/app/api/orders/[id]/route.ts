import { NextResponse } from "next/server";
import { z } from "zod";
import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  listings,
  orderDeliveryFiles,
  orderMessages,
  orders,
  users,
  wallets,
  walletTransactions,
  websiteProjectRequests,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference, isUuid } from "@/lib/format";
import { canViewOrderDeliveryFiles, isWebsiteTemplateOrder } from "@/lib/order-delivery";
import {
  containsSensitiveOrderContent,
  isSandboxInstantDelivery,
  sensitiveOrderContentMessage,
} from "@/lib/order-safety";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.buyerId !== user.id && order.sellerId !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const [project] = await db
    .select({ reference: websiteProjectRequests.reference })
    .from(websiteProjectRequests)
    .where(eq(websiteProjectRequests.orderId, order.id))
    .limit(1);
  const isTemplateOrder = isWebsiteTemplateOrder(order.listingCategory, order.listingSnapshot?.category);

  const [messages, files] = await Promise.all([
    isTemplateOrder
      ? Promise.resolve([])
      : db
          .select({
            id: orderMessages.id,
            senderId: orderMessages.senderId,
            senderRole: orderMessages.senderRole,
            body: orderMessages.body,
            createdAt: orderMessages.createdAt,
            senderName: users.name,
          })
          .from(orderMessages)
          .innerJoin(users, eq(orderMessages.senderId, users.id))
          .where(eq(orderMessages.orderId, order.id))
          .orderBy(asc(orderMessages.createdAt)),
    canViewOrderDeliveryFiles(order, user) && isWebsiteTemplateOrder(order.listingCategory, order.listingSnapshot?.category)
      ? db
          .select({
            id: orderDeliveryFiles.id,
            originalName: orderDeliveryFiles.originalName,
            sizeBytes: orderDeliveryFiles.sizeBytes,
            createdAt: orderDeliveryFiles.createdAt,
          })
          .from(orderDeliveryFiles)
          .where(eq(orderDeliveryFiles.orderId, order.id))
          .orderBy(asc(orderDeliveryFiles.createdAt))
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    order: { ...order, projectReference: project?.reference ?? null },
    messages,
    deliveryFiles: files.map((file) => ({ ...file, createdAt: file.createdAt.toISOString() })),
  });
}

const actionSchema = z.object({
  action: z.enum(["deliver", "complete", "dispute", "refund"]),
  payload: z.string().trim().max(1000).optional(),
});

class OrderActionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid order action." }, { status: 400 });
  }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  if (order.buyerId !== user.id && order.sellerId !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!order.buyerId || !order.sellerId) {
    return NextResponse.json({ error: "This order is archived because an account was deleted." }, { status: 409 });
  }

  const buyerId = order.buyerId;
  const sellerId = order.sellerId;
  const { action, payload } = parsed.data;
  const isBuyer = order.buyerId === user.id;
  const isSeller = order.sellerId === user.id;
  const isAdmin = user.role === "admin";
  const isLegacySandboxDelivery = isSandboxInstantDelivery(order.deliveryPayload);
  const netPayout = order.totalCents - order.feeCents;
  const isTemplateOrder = isWebsiteTemplateOrder(order.listingCategory, order.listingSnapshot?.category);
  if (isTemplateOrder && (action === "deliver" || action === "complete")) {
    return NextResponse.json(
      { error: "Manage website-template delivery and completion from its website project page." },
      { status: 409 },
    );
  }

  try {
    if (action === "deliver") {
      if (!isSeller && !isAdmin) {
        return NextResponse.json({ error: "Only the seller can mark delivered." }, { status: 403 });
      }
      if (order.status !== "paid" && !isLegacySandboxDelivery) {
        return NextResponse.json({ error: "Order is not awaiting delivery." }, { status: 409 });
      }
      const deliveryText = payload?.trim() ?? "";
      if (deliveryText.length < 10) {
        return NextResponse.json({ error: "Add a clear summary of the completed service or deliverable." }, { status: 400 });
      }
      if (containsSensitiveOrderContent(deliveryText)) {
        return NextResponse.json({ error: sensitiveOrderContentMessage }, { status: 400 });
      }

      const updated = await db.transaction(async (tx) => {
        const [lockedOrder] = await tx.select().from(orders).where(eq(orders.id, order.id)).for("update");
        if (!lockedOrder || (lockedOrder.status !== "paid" && !isLegacySandboxDelivery)) {
          throw new OrderActionError("Order is no longer awaiting delivery.", 409);
        }
        if (isWebsiteTemplateOrder(lockedOrder.listingCategory, lockedOrder.listingSnapshot?.category)) {
          const files = await tx
            .select({ originalName: orderDeliveryFiles.originalName })
            .from(orderDeliveryFiles)
            .where(eq(orderDeliveryFiles.orderId, lockedOrder.id));
          if (!files.some((file) => file.originalName.toLowerCase().endsWith(".zip"))) {
            throw new OrderActionError("Upload the website source ZIP before marking this template as delivered.", 400);
          }
        }

        const [delivered] = await tx
          .update(orders)
          .set({ status: "delivered", deliveryPayload: deliveryText, updatedAt: new Date() })
          .where(
            and(
              eq(orders.id, order.id),
              inArray(orders.status, isLegacySandboxDelivery ? ["paid", "delivered"] : ["paid"]),
            ),
          )
          .returning();
        if (!delivered) throw new OrderActionError("Order is no longer awaiting delivery.", 409);

        await tx.insert(orderMessages).values({
          orderId: order.id,
          senderId: user.id,
          senderRole: "seller",
          body: "Seller submitted the service delivery for buyer review.",
        });
        return delivered;
      });

      return NextResponse.json({ order: updated });
    }

    if (action === "complete") {
      if (!isBuyer && !isAdmin) {
        return NextResponse.json({ error: "Only the buyer can confirm delivery." }, { status: 403 });
      }
      if (order.status !== "delivered" || isLegacySandboxDelivery) {
        return NextResponse.json({ error: "The seller must deliver before the buyer can confirm." }, { status: 409 });
      }

      const updated = await db.transaction(async (tx) => {
        const [completed] = await tx
          .update(orders)
          .set({ status: "completed", updatedAt: new Date() })
          .where(and(eq(orders.id, order.id), eq(orders.status, "delivered")))
          .returning();
        if (!completed) throw new OrderActionError("Order is no longer awaiting confirmation.", 409);

        const [releasedWallet] = await tx
          .update(wallets)
          .set({
            pendingCents: sql`${wallets.pendingCents} - ${netPayout}`,
            balanceCents: sql`${wallets.balanceCents} + ${netPayout}`,
            updatedAt: new Date(),
          })
          .where(and(eq(wallets.userId, sellerId), gte(wallets.pendingCents, netPayout)))
          .returning({ id: wallets.id });
        if (!releasedWallet) throw new OrderActionError("Escrow funds are unavailable; contact support.", 409);

        await tx
          .update(users)
          .set({ sellerSalesCount: sql`${users.sellerSalesCount} + 1` })
          .where(eq(users.id, sellerId));

        await tx.insert(walletTransactions).values({
          userId: sellerId,
          type: "sale_release",
          amountCents: netPayout,
          status: "completed",
          reference: generateReference("REL"),
          description: `Escrow released · Order #${order.orderNumber}`,
        });

        await tx.insert(orderMessages).values({
          orderId: order.id,
          senderId: user.id,
          senderRole: "system",
          body: "Buyer confirmed the service delivery. Escrow funds have been released to the seller.",
        });

        return completed;
      });

      return NextResponse.json({ order: updated });
    }

    if (action === "dispute") {
      if (!isBuyer) return NextResponse.json({ error: "Only the buyer can open a dispute." }, { status: 403 });
      if (!["paid", "delivered"].includes(order.status)) {
        return NextResponse.json({ error: "Only open orders can be disputed." }, { status: 409 });
      }
      if (payload && containsSensitiveOrderContent(payload)) {
        return NextResponse.json({ error: sensitiveOrderContentMessage }, { status: 400 });
      }

      const updated = await db.transaction(async (tx) => {
        if (isTemplateOrder) {
          await tx
            .select({ id: websiteProjectRequests.id })
            .from(websiteProjectRequests)
            .where(eq(websiteProjectRequests.orderId, order.id))
            .for("update");
        }
        const [disputed] = await tx
          .update(orders)
          .set({ status: "disputed", updatedAt: new Date() })
          .where(and(eq(orders.id, order.id), inArray(orders.status, ["paid", "delivered"])))
          .returning();
        if (!disputed) throw new OrderActionError("Order is no longer open for disputes.", 409);

        await tx.insert(orderMessages).values({
          orderId: order.id,
          senderId: user.id,
          senderRole: "system",
          body: `Dispute opened by buyer${payload ? `: "${payload}"` : "."} Escrow remains locked while support reviews.`,
        });
        if (isTemplateOrder) {
          await tx
            .update(websiteProjectRequests)
            .set({ status: "disputed", updatedAt: new Date() })
            .where(eq(websiteProjectRequests.orderId, order.id));
        }
        return disputed;
      });

      return NextResponse.json({ order: updated });
    }

    if (action === "refund") {
      const buyerMayCancel =
        isBuyer &&
        (order.status === "paid" || order.status === "disputed" || isLegacySandboxDelivery);
      if (!isSeller && !isAdmin && !buyerMayCancel) {
        return NextResponse.json({ error: "Not authorized to issue a refund." }, { status: 403 });
      }
      if (!["paid", "delivered", "disputed"].includes(order.status)) {
        return NextResponse.json({ error: "Order is already finalized." }, { status: 409 });
      }

      const refunded = await db.transaction(async (tx) => {
        if (isTemplateOrder) {
          await tx
            .select({ id: websiteProjectRequests.id })
            .from(websiteProjectRequests)
            .where(eq(websiteProjectRequests.orderId, order.id))
            .for("update");
        }
        const [closed] = await tx
          .update(orders)
          .set({ status: "refunded", updatedAt: new Date() })
          .where(and(eq(orders.id, order.id), inArray(orders.status, ["paid", "delivered", "disputed"])))
          .returning();
        if (!closed) throw new OrderActionError("Order is already finalized.", 409);

        const [reversedEscrow] = await tx
          .update(wallets)
          .set({
            pendingCents: sql`${wallets.pendingCents} - ${netPayout}`,
            updatedAt: new Date(),
          })
          .where(and(eq(wallets.userId, sellerId), gte(wallets.pendingCents, netPayout)))
          .returning({ id: wallets.id });
        if (!reversedEscrow) throw new OrderActionError("Escrow funds are unavailable; contact support.", 409);

        const [refundedBuyer] = await tx
          .update(wallets)
          .set({
            balanceCents: sql`${wallets.balanceCents} + ${order.totalCents}`,
            updatedAt: new Date(),
          })
          .where(eq(wallets.userId, buyerId))
          .returning({ id: wallets.id });
        if (!refundedBuyer) throw new OrderActionError("Buyer wallet is unavailable; contact support.", 409);

        if (order.listingId) {
          await tx
            .update(listings)
            .set({
              stock: sql`CASE WHEN ${listings.stock} IS NULL THEN NULL ELSE ${listings.stock} + ${order.quantity} END`,
              salesCount: sql`GREATEST(0, ${listings.salesCount} - ${order.quantity})`,
              updatedAt: new Date(),
            })
            .where(eq(listings.id, order.listingId));
        }

        await tx.insert(walletTransactions).values({
          userId: order.buyerId,
          type: "refund",
          amountCents: order.totalCents,
          status: "completed",
          reference: generateReference("REF"),
          relatedReference: order.orderNumber,
          description: `Refund · Order #${order.orderNumber}`,
        });

        await tx.insert(orderMessages).values({
          orderId: order.id,
          senderId: user.id,
          senderRole: "system",
          body: `Order #${order.orderNumber} refunded. Full amount returned to buyer wallet.`,
        });
        if (isTemplateOrder) {
          await tx
            .update(websiteProjectRequests)
            .set({ status: "refunded", updatedAt: new Date() })
            .where(eq(websiteProjectRequests.orderId, order.id));
        }

        return closed;
      });

      return NextResponse.json({ order: refunded });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    if (error instanceof OrderActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Update order error:", error);
    return NextResponse.json({ error: "Could not update order." }, { status: 500 });
  }
}
