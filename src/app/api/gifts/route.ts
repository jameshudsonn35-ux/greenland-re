import { createHash } from "crypto";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  giftCatalogItems,
  giftCategories,
  giftDeliveryEvents,
  giftOrders,
  notifications,
  serviceOrders,
  users,
  wallets,
  walletTransactions,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference } from "@/lib/format";
import { getCountries, isValidGeoLocation } from "@/lib/geo-data";
import {
  encryptGiftRecipient,
  giftRecipientDetailsSchema,
  GiftRecipientEncryptionConfigError,
} from "@/lib/gift-recipient-crypto";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  giftId: z.string().trim().min(1).max(80),
  idempotencyKey: z.uuid(),
  recipient: giftRecipientDetailsSchema,
});

class GiftCheckoutError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function requestHash(giftId: string, recipient: z.infer<typeof giftRecipientDetailsSchema>): string {
  return createHash("sha256")
    .update(JSON.stringify({ giftId, recipient }))
    .digest("hex");
}

function validateDeliveryDate(value: string | null, minimumDays: number): void {
  if (!value) return;

  const requested = new Date(`${value}T00:00:00.000Z`);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const minimum = new Date(today.getTime() + minimumDays * 24 * 60 * 60 * 1000);
  const maximum = new Date(today.getTime() + 120 * 24 * 60 * 60 * 1000);

  if (Number.isNaN(requested.getTime()) || requested < minimum || requested > maximum) {
    throw new GiftCheckoutError("Choose a delivery date within the next 120 days.", 400);
  }
}

function publicOrder(order: {
  id: string;
  reference: string;
  title: string;
  amountCents: number;
  status: string;
  createdAt: Date;
  imageUrl: string;
}) {
  return { ...order, createdAt: order.createdAt.toISOString() };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const [products, wallet, activeCountries] = await Promise.all([
      db
        .select({
          id: giftCatalogItems.id,
          category: giftCategories.name,
          name: giftCatalogItems.name,
          description: giftCatalogItems.description,
          imageUrl: giftCatalogItems.imageUrl,
          fulfillmentMode: giftCatalogItems.fulfillmentMode,
          currencyCode: giftCatalogItems.currencyCode,
          priceCents: giftCatalogItems.priceCents,
          stockQuantity: giftCatalogItems.stockQuantity,
          deliveryMinDays: giftCatalogItems.deliveryMinDays,
          deliveryCountries: giftCatalogItems.deliveryCountries,
        })
        .from(giftCatalogItems)
        .innerJoin(giftCategories, eq(giftCatalogItems.categoryId, giftCategories.id))
        .where(and(eq(giftCatalogItems.isActive, true), eq(giftCategories.isActive, true)))
        .orderBy(asc(giftCatalogItems.sortOrder)),
      db
        .select({ balanceCents: wallets.balanceCents, currencyCode: wallets.currency })
        .from(wallets)
        .where(eq(wallets.userId, user.id))
        .limit(1),
      getCountries(),
    ]);
    const deliveryCountries = activeCountries.map((country) => country.iso2);

    return NextResponse.json({
      gifts: products
        .filter((product) => product.stockQuantity === null || product.stockQuantity > 0)
        .map((product) => ({ ...product, deliveryCountries })),
      walletBalanceCents: wallet[0]?.balanceCents ?? 0,
      walletCurrencyCode: wallet[0]?.currencyCode ?? user.wallet.currency,
      senderName: user.name,
      isAdmin: user.role === "admin",
      checkoutAvailable: /^[a-fA-F0-9]{64}$/.test(process.env.GIFT_RECIPIENT_ENCRYPTION_KEY ?? ""),
    });
  } catch (error) {
    console.error("gifts catalog GET error:", error);
    return NextResponse.json({ error: "Could not load the gift catalogue." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid gift order." }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid gift order." }, { status: 400 });
  }

  const { giftId, idempotencyKey, recipient } = parsed.data;
  const cleanRecipient = {
    ...recipient,
    countryCode: recipient.countryCode.toUpperCase(),
  };
  const hash = requestHash(giftId, cleanRecipient);

  try {
    if (!(await isValidGeoLocation(cleanRecipient.countryCode, cleanRecipient.state, cleanRecipient.city))) {
      throw new GiftCheckoutError("Choose a valid state and city for the selected country.", 400);
    }

    const [existing] = await db
      .select({
        giftOrder: giftOrders,
        order: serviceOrders,
      })
      .from(giftOrders)
      .innerJoin(serviceOrders, eq(giftOrders.serviceOrderId, serviceOrders.id))
      .where(and(
        eq(giftOrders.buyerId, user.id),
        eq(giftOrders.idempotencyKey, idempotencyKey),
      ))
      .limit(1);

    if (existing) {
      if (existing.giftOrder.requestHash !== hash) {
        throw new GiftCheckoutError("This checkout key was already used for a different gift order.", 409);
      }
      return NextResponse.json({
        order: publicOrder({
          id: existing.order.id,
          reference: existing.order.reference,
          title: existing.order.title,
          amountCents: existing.order.amountCents,
          status: existing.giftOrder.status,
          createdAt: existing.order.createdAt,
          imageUrl: existing.giftOrder.imageUrlSnapshot,
        }),
        walletBalanceCents: user.wallet.balanceCents,
      });
    }

    const [catalogItem] = await db
      .select()
      .from(giftCatalogItems)
      .innerJoin(giftCategories, eq(giftCatalogItems.categoryId, giftCategories.id))
      .where(and(
        eq(giftCatalogItems.id, giftId),
        eq(giftCatalogItems.isActive, true),
        eq(giftCategories.isActive, true),
      ))
      .limit(1);
    if (!catalogItem) throw new GiftCheckoutError("This gift is no longer available.", 404);

    const item = catalogItem.gift_catalog_items;
    if (item.fulfillmentMode === "physical" && !cleanRecipient.addressLine) {
      throw new GiftCheckoutError("A delivery address is required for this gift.", 400);
    }
    validateDeliveryDate(cleanRecipient.deliveryDate, item.deliveryMinDays);
    const recipientCiphertext = encryptGiftRecipient(cleanRecipient);

    const created = await db.transaction(async (tx) => {
      const [replay] = await tx
        .select({
          giftOrder: giftOrders,
          order: serviceOrders,
        })
        .from(giftOrders)
        .innerJoin(serviceOrders, eq(giftOrders.serviceOrderId, serviceOrders.id))
        .where(and(
          eq(giftOrders.buyerId, user.id),
          eq(giftOrders.idempotencyKey, idempotencyKey),
        ))
        .limit(1);

      if (replay) {
        if (replay.giftOrder.requestHash !== hash) {
          throw new GiftCheckoutError("This checkout key was already used for a different gift order.", 409);
        }
        return {
          order: publicOrder({
            id: replay.order.id,
            reference: replay.order.reference,
            title: replay.order.title,
            amountCents: replay.order.amountCents,
            status: replay.giftOrder.status,
            createdAt: replay.order.createdAt,
            imageUrl: replay.giftOrder.imageUrlSnapshot,
          }),
          walletBalanceCents: user.wallet.balanceCents,
        };
      }

      const [lockedItem] = await tx
        .select({
          item: giftCatalogItems,
          categoryActive: giftCategories.isActive,
        })
        .from(giftCatalogItems)
        .innerJoin(giftCategories, eq(giftCatalogItems.categoryId, giftCategories.id))
        .where(eq(giftCatalogItems.id, giftId))
        .for("update")
        .limit(1);
      if (!lockedItem || !lockedItem.item.isActive || !lockedItem.categoryActive) {
        throw new GiftCheckoutError("This gift is no longer available.", 404);
      }
      const product = lockedItem.item;
      if (product.fulfillmentMode === "physical" && !cleanRecipient.addressLine) {
        throw new GiftCheckoutError("A delivery address is required for this gift.", 400);
      }
      validateDeliveryDate(cleanRecipient.deliveryDate, product.deliveryMinDays);
      if (product.currencyCode !== "USD") {
        throw new GiftCheckoutError("Gift checkout is temporarily unavailable for this currency.", 409);
      }
      if (product.stockQuantity !== null && product.stockQuantity < 1) {
        throw new GiftCheckoutError("This gift has just sold out.", 409);
      }

      const [admins] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.role, "admin"));
      if (admins.count < 1) {
        throw new GiftCheckoutError("Gifting is temporarily unavailable. Please try again later.", 503);
      }

      const [debited] = await tx
        .update(wallets)
        .set({
          balanceCents: sql`${wallets.balanceCents} - ${product.priceCents}`,
          updatedAt: new Date(),
        })
        .where(and(
          eq(wallets.userId, user.id),
          eq(wallets.currency, product.currencyCode),
          gte(wallets.balanceCents, product.priceCents),
        ))
        .returning({ balanceCents: wallets.balanceCents });
      if (!debited) {
        throw new GiftCheckoutError(
          product.currencyCode !== user.wallet.currency
            ? "Your wallet currency does not match this gift."
            : "Insufficient wallet balance. Add funds before placing this gift order.",
          400,
        );
      }

      const now = new Date();
      const reference = generateReference("GFT");
      const [order] = await tx
        .insert(serviceOrders)
        .values({
          reference,
          idempotencyKey,
          userId: user.id,
          serviceType: "gift",
          title: product.name,
          subtitle: "Gift order awaiting fulfillment.",
          amountCents: product.priceCents,
          status: "pending",
          details: { giftId: product.id, fulfillmentMode: product.fulfillmentMode },
        })
        .returning();

      const [giftOrder] = await tx
        .insert(giftOrders)
        .values({
          serviceOrderId: order.id,
          buyerId: user.id,
          giftId: product.id,
          idempotencyKey,
          requestHash: hash,
          productNameSnapshot: product.name,
          imageUrlSnapshot: product.imageUrl,
          fulfillmentModeSnapshot: product.fulfillmentMode,
          recipientCiphertext,
          stockReserved: product.stockQuantity !== null,
          requestedDeliveryDate: cleanRecipient.deliveryDate,
          status: "pending",
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (product.stockQuantity !== null) {
        await tx
          .update(giftCatalogItems)
          .set({
            stockQuantity: sql`${giftCatalogItems.stockQuantity} - 1`,
            soldCount: sql`${giftCatalogItems.soldCount} + 1`,
            updatedAt: now,
          })
          .where(eq(giftCatalogItems.id, product.id));
      } else {
        await tx
          .update(giftCatalogItems)
          .set({ soldCount: sql`${giftCatalogItems.soldCount} + 1`, updatedAt: now })
          .where(eq(giftCatalogItems.id, product.id));
      }

      await tx.insert(walletTransactions).values({
        userId: user.id,
        type: "purchase",
        amountCents: -product.priceCents,
        status: "completed",
        reference,
        description: `Gift order · ${product.name}`,
      });
      await tx.insert(giftDeliveryEvents).values({
        giftOrderId: giftOrder.id,
        previousStatus: null,
        status: "pending",
        actorId: user.id,
        note: "Gift order placed and payment received.",
        createdAt: now,
      });

      const adminUsers = await tx.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
      await tx.insert(notifications).values([
        {
          userId: user.id,
          category: "order",
          title: `Gift order placed · ${reference}`,
          body: `${product.name} is awaiting fulfillment. We will update you as it progresses.`,
          url: "/dashboard/gifting",
        },
        ...adminUsers.map((admin) => ({
          userId: admin.id,
          category: "order",
          title: `Gift order needs fulfillment · ${reference}`,
          body: `${product.name} is awaiting fulfillment.`,
          url: "/dashboard/gifting",
        })),
      ]);

      return {
        order: publicOrder({
          id: order.id,
          reference: order.reference,
          title: order.title,
          amountCents: order.amountCents,
          status: giftOrder.status,
          createdAt: order.createdAt,
          imageUrl: giftOrder.imageUrlSnapshot,
        }),
        walletBalanceCents: debited.balanceCents,
      };
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof GiftCheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof GiftRecipientEncryptionConfigError) {
      return NextResponse.json({ error: "Secure gift checkout is not configured. Please contact support." }, { status: 503 });
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      const [retry] = await db
        .select({
          giftOrder: giftOrders,
          order: serviceOrders,
        })
        .from(giftOrders)
        .innerJoin(serviceOrders, eq(giftOrders.serviceOrderId, serviceOrders.id))
        .where(and(
          eq(giftOrders.buyerId, user.id),
          eq(giftOrders.idempotencyKey, idempotencyKey),
        ))
        .limit(1);
      if (retry && retry.giftOrder.requestHash === hash) {
        return NextResponse.json({
          order: publicOrder({
            id: retry.order.id,
            reference: retry.order.reference,
            title: retry.order.title,
            amountCents: retry.order.amountCents,
            status: retry.giftOrder.status,
            createdAt: retry.order.createdAt,
            imageUrl: retry.giftOrder.imageUrlSnapshot,
          }),
          walletBalanceCents: user.wallet.balanceCents,
        });
      }
      if (retry) {
        return NextResponse.json({ error: "This checkout key was already used for a different gift order." }, { status: 409 });
      }
    }
    console.error("gift checkout POST error:", error);
    return NextResponse.json({ error: "Could not place the gift order." }, { status: 500 });
  }
}
