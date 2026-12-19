import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, gte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  categoryAttributes,
  listingAttributeValues,
  listings,
  notifications,
  orderMessages,
  orders,
  users,
  wallets,
  walletTransactions,
  websiteProjectMessages,
  websiteProjectRequests,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateOrderNumber, generateReference } from "@/lib/format";
import { containsSensitiveOrderContent, sensitiveOrderContentMessage } from "@/lib/order-safety";
import { isWebsiteTemplateOrder } from "@/lib/order-delivery";

export const dynamic = "force-dynamic";

const createOrderSchema = z.object({
  listingId: z.string().uuid(),
  quantity: z.number().int().min(1).max(100).default(1),
  buyerNote: z.string().trim().max(500).optional().refine(
    (value) => !value || !containsSensitiveOrderContent(value),
    sensitiveOrderContentMessage,
  ),
});

class CheckoutError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope"); // buyer | seller | all

  const whereClause =
    scope === "seller"
      ? eq(orders.sellerId, user.id)
      : scope === "buyer"
        ? eq(orders.buyerId, user.id)
        : or(eq(orders.buyerId, user.id), eq(orders.sellerId, user.id));

  const rows = await db
    .select()
    .from(orders)
    .where(whereClause)
    .orderBy(desc(orders.createdAt))
    .limit(50);

  return NextResponse.json({ orders: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to place an order." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid order request." }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid order" }, { status: 400 });
  }

  try {
    const created = await db.transaction(async (tx) => {
      const [listing] = await tx
        .select()
        .from(listings)
        .where(eq(listings.id, parsed.data.listingId))
        .for("update");

      if (!listing || listing.status !== "active") {
        throw new CheckoutError("Listing is unavailable.", 404);
      }
      if (listing.category === "social-media-accounts") {
        throw new CheckoutError("Social media account transfers are not supported. Use service listings instead.", 400);
      }
      if (listing.sellerId === user.id) {
        throw new CheckoutError("You cannot purchase your own listing.", 400);
      }
      const maxAvailableQuantity = Math.min(listing.maxQuantity ?? 100, listing.stock ?? 100, 100);
      if (maxAvailableQuantity < listing.minQuantity) {
        throw new CheckoutError("Not enough stock to meet this listing's minimum quantity.", 409);
      }
      if (parsed.data.quantity < listing.minQuantity || parsed.data.quantity > maxAvailableQuantity) {
        throw new CheckoutError(
          `Choose a quantity between ${listing.minQuantity} and ${maxAvailableQuantity}.`,
          400,
        );
      }

      const [seller] = await tx
        .select({
          name: users.name,
          storeName: users.storeName,
          sellerPlan: users.sellerPlan,
        })
        .from(users)
        .where(eq(users.id, listing.sellerId))
        .limit(1);
      if (!seller) throw new CheckoutError("Seller is unavailable.", 409);

      const totalCents = listing.priceCents * parsed.data.quantity;
      const commissionPct =
        seller.sellerPlan === "business" ? 0.05 : seller.sellerPlan === "professional" ? 0.08 : 0.1;
      const feeCents = Math.round(totalCents * commissionPct);
      const netPayout = totalCents - feeCents;
      const now = new Date();

      const [debitedBuyer] = await tx
        .update(wallets)
        .set({
          balanceCents: sql`${wallets.balanceCents} - ${totalCents}`,
          updatedAt: now,
        })
        .where(and(eq(wallets.userId, user.id), gte(wallets.balanceCents, totalCents)))
        .returning({ id: wallets.id });
      if (!debitedBuyer) {
        throw new CheckoutError("Insufficient wallet balance. Top up in your Wallet first.", 400);
      }

      const [creditedEscrow] = await tx
        .update(wallets)
        .set({
          pendingCents: sql`${wallets.pendingCents} + ${netPayout}`,
          updatedAt: now,
        })
        .where(eq(wallets.userId, listing.sellerId))
        .returning({ id: wallets.id });
      if (!creditedEscrow) throw new CheckoutError("Seller wallet is unavailable.", 409);

      await tx
        .update(listings)
        .set({
          ...(listing.stock !== null
            ? { stock: sql`${listings.stock} - ${parsed.data.quantity}` }
            : {}),
          salesCount: sql`${listings.salesCount} + ${parsed.data.quantity}`,
          updatedAt: now,
        })
        .where(eq(listings.id, listing.id));

      const attributes = await tx
        .select({
          label: categoryAttributes.label,
          value: listingAttributeValues.value,
        })
        .from(listingAttributeValues)
        .innerJoin(
          categoryAttributes,
          eq(listingAttributeValues.categoryAttributeId, categoryAttributes.id),
        )
        .where(eq(listingAttributeValues.listingId, listing.id))
        .orderBy(categoryAttributes.sortOrder);

      const orderNumber = generateOrderNumber();
      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          buyerId: user.id,
          sellerId: listing.sellerId,
          listingId: listing.id,
          listingTitle: listing.title,
          listingCategory: listing.categoryLabel,
          quantity: parsed.data.quantity,
          unitPriceCents: listing.priceCents,
          totalCents,
          feeCents,
          status: "paid",
          buyerNote: parsed.data.buyerNote ?? "",
          listingSnapshot: {
            sellerName: seller.storeName ?? seller.name,
            category: listing.category,
            summary: listing.summary,
            description: listing.description,
            imageUrl: listing.imageUrl,
            platform: listing.platform,
            fulfillmentMode: listing.fulfillmentMode,
            deliveryEstimate: listing.deliveryEstimate,
            unitLabel: listing.unitLabel,
            terms: listing.terms,
            attributes,
          },
        })
        .returning();

      let projectReference: string | null = null;
      if (isWebsiteTemplateOrder(listing.categoryLabel, listing.category)) {
        projectReference = generateReference("WEB");
        const [project] = await tx
          .insert(websiteProjectRequests)
          .values({
            reference: projectReference,
            kind: "ready_made",
            orderId: order.id,
            userId: user.id,
            name: listing.title,
            description: listing.summary || listing.description,
            customerNotes: parsed.data.buyerNote ?? "",
            currencyCode: user.wallet.currency,
            status: "paid",
            paidAt: now,
          })
          .returning();

        await tx.insert(websiteProjectMessages).values({
          requestId: project.id,
          senderId: user.id,
          senderRole: "customer",
          body: "Template purchase confirmed. Use this project workspace to message the team and access your delivered files. Your existing order and escrow are unchanged.",
        });
        const admins = await tx.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
        await tx.insert(notifications).values([
          {
            userId: user.id,
            category: "order",
            title: `Website template workspace · ${project.reference}`,
            body: "Your purchase conversation and protected files are available from the project page.",
            url: `/dashboard/websites/projects/${project.reference}`,
          },
          ...admins.map((admin) => ({
            userId: admin.id,
            category: "order",
            title: `New website template project · ${project.reference}`,
            body: `${user.name} purchased ${listing.title}.`,
            url: "/dashboard/websites/requests",
          })),
        ]);
      }

      await tx.insert(walletTransactions).values({
        userId: user.id,
        type: "purchase",
        amountCents: -totalCents,
        status: "completed",
        reference: orderNumber,
        description: `Order #${orderNumber} · ${listing.title}`,
      });

      await tx.insert(orderMessages).values({
        orderId: order.id,
        senderId: user.id,
        senderRole: "system",
        body: `Order #${orderNumber} paid. Funds are held in escrow until the buyer confirms the seller's service delivery.`,
      });

      if (parsed.data.buyerNote) {
        await tx.insert(orderMessages).values({
          orderId: order.id,
          senderId: user.id,
          senderRole: "buyer",
          body: parsed.data.buyerNote,
        });
      }

      return { ...order, projectReference };
    });

    return NextResponse.json({ order: created }, { status: 201 });
  } catch (err) {
    if (err instanceof CheckoutError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Could not place order." }, { status: 500 });
  }
}
