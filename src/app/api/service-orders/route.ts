import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, gt, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { giftCardBrands, giftCardOffers, notifications, serviceOrders, users, wallets, walletTransactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney, generateReference } from "@/lib/format";
import { expirePendingP2pOrders } from "@/lib/p2p-trades";

export const dynamic = "force-dynamic";

const PREFIX: Record<string, string> = {
  boost: "BST",
  number: "NUM",
  proxy: "PRX",
  topup: "TOP",
  bill: "BIL",
  premium: "PRM",
  gift: "GFT",
  domain: "DOM",
  giftcard: "GC",
  gaming: "GMG",
  p2p: "P2P",
  website_project: "WEB",
  package: "PKG",
};

const createSchema = z.object({
  serviceType: z.enum([
    "boost",
    "number",
    "proxy",
    "topup",
    "bill",
    "premium",
    "gift",
    "domain",
    "giftcard",
    "gaming",
    "p2p",
    "website_project",
    "package",
  ]),
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(200).optional(),
  amountCents: z.number().int().min(0).max(5000000),
  merchantId: z.string().uuid().nullable().optional(),
  giftCardOfferId: z.string().uuid().optional(),
  idempotencyKey: z.string().uuid().optional(),
  details: z.record(z.string(), z.unknown()).optional(),
  deliveryPayload: z.string().max(1000).optional(),
  status: z.enum(["pending", "active", "processing", "delivered", "completed"]).optional(),
  skipCharge: z.boolean().optional(),
  expiresInMinutes: z.number().int().min(1).max(1440).optional(),
});

function hasPostgresCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const scope = searchParams.get("scope");

  if (type === "number") {
    return NextResponse.json({ error: "Use the provider-backed number orders endpoint." }, { status: 409 });
  }

  if (type === "p2p") await expirePendingP2pOrders();

  const conditions = [
    scope === "merchant" ? eq(serviceOrders.merchantId, user.id) : eq(serviceOrders.userId, user.id),
  ];
  if (type) conditions.push(eq(serviceOrders.serviceType, type));

  const rows = await db
    .select()
    .from(serviceOrders)
    .where(and(...conditions))
    .orderBy(desc(serviceOrders.createdAt))
    .limit(60);

  const visibleRows = rows.map((row) => {
    if (row.serviceType === "gift") {
      return { ...row, subtitle: "", details: {}, deliveryPayload: "" };
    }
    if (row.serviceType === "premium") {
      return { ...row, details: {}, deliveryPayload: "" };
    }
    if (row.serviceType !== "giftcard") return row;
    if (scope === "merchant") return { ...row, deliveryPayload: "" };
    const details = (row.details ?? {}) as Record<string, unknown>;
    return details.revealed === true ? row : { ...row, deliveryPayload: "" };
  });
  return NextResponse.json({ orders: visibleRows });
}

class GiftCardOrderError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid order" }, { status: 400 });
    }

    const d = parsed.data;
    if (d.serviceType === "number") {
      return NextResponse.json({ error: "Place number orders through the provider-backed number checkout." }, { status: 409 });
    }
    if (d.serviceType === "boost") {
      return NextResponse.json({ error: "Place boost orders through the provider-backed boost checkout." }, { status: 409 });
    }
    if (d.serviceType === "p2p") {
      return NextResponse.json({ error: "Create P2P trades through the P2P offer board." }, { status: 400 });
    }
    if (d.serviceType === "website_project") {
      return NextResponse.json({ error: "Submit custom website briefs through the website request form." }, { status: 400 });
    }
    if (d.serviceType === "premium") {
      return NextResponse.json({ error: "Place subscription orders through the premium catalogue checkout." }, { status: 409 });
    }
    if (d.serviceType === "gift") {
      return NextResponse.json({ error: "Place gift purchases through the secure gifting checkout." }, { status: 409 });
    }
    if (d.serviceType === "topup") {
      return NextResponse.json({ error: "Place top-ups through the provider-backed top-up checkout." }, { status: 409 });
    }

    if (d.serviceType === "giftcard") {
      const offerId = d.giftCardOfferId;
      if (!offerId) {
        return NextResponse.json({ error: "Choose an available gift-card offer." }, { status: 400 });
      }
      if (!d.idempotencyKey) {
        return NextResponse.json({ error: "Refresh the page and try your purchase again." }, { status: 400 });
      }

      const [existingOrder] = await db
        .select()
        .from(serviceOrders)
        .where(and(
          eq(serviceOrders.idempotencyKey, d.idempotencyKey),
          eq(serviceOrders.userId, user.id),
          eq(serviceOrders.serviceType, "giftcard"),
        ))
        .limit(1);
      if (existingOrder) return NextResponse.json({ order: existingOrder }, { status: 200 });

      try {
        const order = await db.transaction(async (tx) => {
          const [listing] = await tx
            .select({
              offer: giftCardOffers,
              brand: giftCardBrands,
              sellerName: users.storeName,
              sellerFallback: users.name,
              sellerPlan: users.sellerPlan,
            })
            .from(giftCardOffers)
            .innerJoin(giftCardBrands, eq(giftCardOffers.brandId, giftCardBrands.id))
            .innerJoin(users, eq(giftCardOffers.sellerId, users.id))
            .where(and(
              eq(giftCardOffers.id, offerId),
              eq(giftCardOffers.status, "active"),
              eq(giftCardBrands.isActive, true),
              gt(giftCardOffers.stock, 0),
            ))
            .limit(1);

          if (!listing) throw new GiftCardOrderError("This offer is no longer available.", 409);
          if (listing.offer.sellerId === user.id) {
            throw new GiftCardOrderError("You cannot purchase your own offer.", 400);
          }

          const [reserved] = await tx
            .update(giftCardOffers)
            .set({ stock: sql`${giftCardOffers.stock} - 1` })
            .where(and(
              eq(giftCardOffers.id, listing.offer.id),
              eq(giftCardOffers.status, "active"),
              gt(giftCardOffers.stock, 0),
            ))
            .returning({ id: giftCardOffers.id });
          if (!reserved) throw new GiftCardOrderError("This offer has just sold out.", 409);

          const commissionRate = listing.sellerPlan === "business" ? 0.05 : listing.sellerPlan === "professional" ? 0.08 : 0.1;
          const platformFeeCents = Math.round(listing.offer.priceCents * commissionRate);
          const sellerPayoutCents = listing.offer.priceCents - platformFeeCents;
          const [charged] = await tx
            .update(wallets)
            .set({
              balanceCents: sql`${wallets.balanceCents} - ${listing.offer.priceCents}`,
              updatedAt: new Date(),
            })
            .where(and(eq(wallets.userId, user.id), gte(wallets.balanceCents, listing.offer.priceCents)))
            .returning({ id: wallets.id });
          if (!charged) throw new GiftCardOrderError("Insufficient wallet balance. Add funds before purchasing.", 400);

          const [held] = await tx
            .update(wallets)
            .set({
              pendingCents: sql`${wallets.pendingCents} + ${sellerPayoutCents}`,
              updatedAt: new Date(),
            })
            .where(eq(wallets.userId, listing.offer.sellerId))
            .returning({ id: wallets.id });
          if (!held) throw new GiftCardOrderError("Seller wallet is unavailable. Please contact support.", 409);

          const reference = generateReference("GC");
          const title = `${listing.brand.name} ${formatMoney(listing.offer.faceValueCents)} Gift Card (${listing.offer.region})`;
          const sellerName = listing.sellerName ?? listing.sellerFallback;
          const sellerHoldReference = generateReference("HLD");
          const details = {
            offerId: listing.offer.id,
            brandSlug: listing.brand.slug,
            brandName: listing.brand.name,
            brandImageUrl: listing.brand.imageUrl,
            category: listing.brand.category,
            region: listing.offer.region,
            faceValueCents: listing.offer.faceValueCents,
            sellerPayoutCents,
            platformFeeCents,
            revealed: false,
            sellerHoldReference,
          };

          await tx.insert(walletTransactions).values({
            userId: user.id,
            type: "purchase",
            amountCents: -listing.offer.priceCents,
            status: "completed",
            reference,
            description: title,
          });
          await tx.insert(walletTransactions).values({
            userId: listing.offer.sellerId,
            type: "sale_pending",
            amountCents: sellerPayoutCents,
            status: "pending",
            reference: sellerHoldReference,
            description: `Gift-card sale held · ${reference}`,
          });

          const [created] = await tx
            .insert(serviceOrders)
            .values({
              reference,
              idempotencyKey: d.idempotencyKey ?? null,
              userId: user.id,
              merchantId: listing.offer.sellerId,
              serviceType: "giftcard",
              title,
              subtitle: `Sold by ${sellerName}`,
              amountCents: listing.offer.priceCents,
              status: "pending",
              details,
            })
            .returning();

          await tx.insert(notifications).values([
            {
              userId: listing.offer.sellerId,
              category: "order",
              title: `New gift-card order · ${reference}`,
              body: `${title} is awaiting code delivery.`,
              url: "/dashboard/seller/gift-cards/orders",
            },
            {
              userId: user.id,
              category: "order",
              title: `Gift-card order placed · ${reference}`,
              body: `${title} is awaiting seller delivery. Your payment is held until you confirm the code.`,
              url: "/dashboard/gift-cards",
            },
          ]);

          return created;
        });

        return NextResponse.json({ order }, { status: 201 });
      } catch (error) {
        if (error instanceof GiftCardOrderError) {
          return NextResponse.json({ error: error.message }, { status: error.status });
        }
        if (hasPostgresCode(error, "23505")) {
          const [retryOrder] = await db
            .select()
            .from(serviceOrders)
            .where(and(
              eq(serviceOrders.idempotencyKey, d.idempotencyKey),
              eq(serviceOrders.userId, user.id),
              eq(serviceOrders.serviceType, "giftcard"),
            ))
            .limit(1);
          if (retryOrder) return NextResponse.json({ order: retryOrder }, { status: 200 });
        }
        throw error;
      }
    }

    const charge = d.skipCharge ? 0 : d.amountCents;

    if (charge > 0) {
      const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, user.id)).limit(1);
      if (!wallet || wallet.balanceCents < charge) {
        return NextResponse.json(
          { error: "Insufficient wallet balance. Please deposit funds first." },
          { status: 400 }
        );
      }
    }

    const reference = generateReference(PREFIX[d.serviceType] ?? "SVC");
    const expiresAt = d.expiresInMinutes ? new Date(Date.now() + d.expiresInMinutes * 60 * 1000) : null;

    const created = await db.transaction(async (tx) => {
      if (charge > 0) {
        await tx
          .update(wallets)
          .set({ balanceCents: sql`${wallets.balanceCents} - ${charge}`, updatedAt: new Date() })
          .where(eq(wallets.userId, user.id));

        await tx.insert(walletTransactions).values({
          userId: user.id,
          type: "purchase",
          amountCents: -charge,
          status: "completed",
          reference,
          description: `${d.title}`,
        });
      }

      if (d.giftCardOfferId) {
        await tx
          .update(giftCardOffers)
          .set({ stock: sql`GREATEST(0, ${giftCardOffers.stock} - 1)` })
          .where(eq(giftCardOffers.id, d.giftCardOfferId));
      }

      const [order] = await tx
        .insert(serviceOrders)
        .values({
          reference,
          userId: user.id,
          merchantId: d.merchantId ?? null,
          serviceType: d.serviceType,
          title: d.title,
          subtitle: d.subtitle ?? "",
          amountCents: d.amountCents,
          status: d.status ?? "active",
          details: d.details ?? {},
          deliveryPayload: d.deliveryPayload ?? "",
          expiresAt,
        })
        .returning();

      await tx.insert(notifications).values({
        userId: user.id,
        category: "order",
        title: `${d.title} (${reference})`,
        body: d.subtitle || `Your ${d.serviceType.replace("_", " ")} order has been created.`,
        url: `/dashboard/${d.serviceType === "website_project" ? "websites" : d.serviceType === "giftcard" ? "gift-cards" : d.serviceType === "topup" ? "top-ups" : d.serviceType === "bill" ? "bill-payments" : d.serviceType === "number" ? "numbers" : d.serviceType === "proxy" ? "proxies" : d.serviceType === "gift" ? "gifting" : d.serviceType === "domain" ? "domains" : d.serviceType === "package" ? "business-packages" : d.serviceType}`,
      });

      return order;
    });

    return NextResponse.json({ order: created }, { status: 201 });
  } catch (err) {
    console.error("service-orders POST error:", err);
    return NextResponse.json({ error: "Could not create order." }, { status: 500 });
  }
}
