import { and, desc, eq, gt, gte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  boostOrders,
  boostProviders,
  boostServiceMappings,
  notifications,
  serviceOrders,
  socialPlatforms,
  walletTransactions,
  wallets,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { assertBoostOrdersEnabled, placeProviderOrder } from "@/lib/boost/provider";
import { calculateBoostPriceCents, isAllowedBoostTarget } from "@/lib/boost/pricing";
import { generateReference } from "@/lib/format";

export const dynamic = "force-dynamic";

const orderSchema = z.object({
  serviceId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10_000_000),
  targetUrl: z.string().trim().min(8).max(2048),
  idempotencyKey: z.string().uuid(),
});

class OrderRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function isPostgresCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

async function findOrderByKey(userId: string, key: string) {
  const [row] = await db
    .select({ order: serviceOrders, boost: boostOrders, platform: socialPlatforms.name })
    .from(serviceOrders)
    .innerJoin(boostOrders, eq(boostOrders.serviceOrderId, serviceOrders.id))
    .innerJoin(boostServiceMappings, eq(boostServiceMappings.id, boostOrders.serviceMappingId))
    .innerJoin(socialPlatforms, eq(socialPlatforms.code, boostServiceMappings.platformCode))
    .where(and(
      eq(serviceOrders.userId, userId),
      eq(serviceOrders.serviceType, "boost"),
      eq(serviceOrders.idempotencyKey, key),
    ))
    .limit(1);
  return row ? presentOrder(row.order, row.boost, row.platform) : null;
}

function presentOrder(order: typeof serviceOrders.$inferSelect, boost: typeof boostOrders.$inferSelect, platform: string) {
  return {
    ...order,
    details: {
      quantity: boost.quantity,
      delivered: boost.deliveredQuantity,
      remaining: boost.remainingQuantity,
      targetUrl: boost.targetUrl,
      platform,
    },
    boost: {
      status: boost.status,
      providerStatus: boost.providerStatus,
      quantity: boost.quantity,
      deliveredQuantity: boost.deliveredQuantity,
      remainingQuantity: boost.remainingQuantity,
      lastCheckedAt: boost.lastCheckedAt,
      cancellationRequestedAt: boost.cancellationRequestedAt,
      providerConfirmed: Boolean(boost.providerOrderId),
    },
  };
}

async function refundRejectedSubmission(orderId: string, buyerId: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ order: serviceOrders, boost: boostOrders })
      .from(serviceOrders)
      .innerJoin(boostOrders, eq(boostOrders.serviceOrderId, serviceOrders.id))
      .where(eq(serviceOrders.id, orderId))
      .for("update");
    if (!row || row.boost.status !== "submitting") return;

    await tx
      .update(wallets)
      .set({ balanceCents: sql`${wallets.balanceCents} + ${row.order.amountCents}`, updatedAt: new Date() })
      .where(eq(wallets.userId, buyerId));
    await tx.insert(walletTransactions).values({
      userId: buyerId,
      type: "refund",
      amountCents: row.order.amountCents,
      status: "completed",
      reference: row.order.reference,
      relatedReference: row.order.reference,
      description: `Boost provider rejected order · ${row.order.reference}`,
    });
    await tx.update(boostOrders).set({
      status: "failed",
      refundedCents: row.order.amountCents,
      updatedAt: new Date(),
    }).where(eq(boostOrders.id, row.boost.id));
    await tx.update(serviceOrders).set({
      status: "refunded",
      updatedAt: new Date(),
    }).where(eq(serviceOrders.id, orderId));
  });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select({ order: serviceOrders, boost: boostOrders, platform: socialPlatforms.name })
    .from(serviceOrders)
    .innerJoin(boostOrders, eq(boostOrders.serviceOrderId, serviceOrders.id))
    .innerJoin(boostServiceMappings, eq(boostServiceMappings.id, boostOrders.serviceMappingId))
    .innerJoin(socialPlatforms, eq(socialPlatforms.code, boostServiceMappings.platformCode))
    .where(and(eq(serviceOrders.userId, user.id), eq(serviceOrders.serviceType, "boost")))
    .orderBy(desc(serviceOrders.createdAt))
    .limit(60);

  return NextResponse.json({ orders: rows.map((row) => presentOrder(row.order, row.boost, row.platform)) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid order request." }, { status: 400 });
  }
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid order request." }, { status: 400 });
  }

  const existing = await findOrderByKey(user.id, parsed.data.idempotencyKey);
  if (existing) return NextResponse.json({ order: existing }, { status: 200 });

  try {
    assertBoostOrdersEnabled();
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Boost ordering is not configured.",
    }, { status: 503 });
  }

  const [service] = await db
    .select({
      mapping: boostServiceMappings,
      provider: boostProviders,
      platform: socialPlatforms,
    })
    .from(boostServiceMappings)
    .innerJoin(boostProviders, eq(boostProviders.id, boostServiceMappings.providerId))
    .innerJoin(socialPlatforms, eq(socialPlatforms.code, boostServiceMappings.platformCode))
    .where(and(
      eq(boostServiceMappings.id, parsed.data.serviceId),
      eq(boostServiceMappings.isActive, true),
      eq(boostServiceMappings.policyStatus, "approved"),
      eq(boostServiceMappings.testStatus, "passed"),
      eq(boostProviders.slug, "justanotherpanel"),
      eq(boostProviders.isEnabled, true),
      eq(socialPlatforms.isActive, true),
    ))
    .limit(1);

  if (!service) return NextResponse.json({ error: "That service is no longer available." }, { status: 404 });
  if (service.mapping.currencyCode !== "USD" || user.wallet.currency !== service.mapping.currencyCode) {
    return NextResponse.json({ error: "Boost orders currently require a USD wallet." }, { status: 409 });
  }
  if (parsed.data.quantity < service.mapping.minQuantity || parsed.data.quantity > service.mapping.maxQuantity) {
    return NextResponse.json({
      error: `Quantity must be between ${service.mapping.minQuantity.toLocaleString()} and ${service.mapping.maxQuantity.toLocaleString()}.`,
    }, { status: 400 });
  }
  if (!isAllowedBoostTarget(parsed.data.targetUrl, service.platform.allowedHosts)) {
    return NextResponse.json({ error: "Enter a secure public link that belongs to the selected platform." }, { status: 400 });
  }

  const recentOrders = await db
    .select({ id: serviceOrders.id })
    .from(serviceOrders)
    .where(and(
      eq(serviceOrders.userId, user.id),
      eq(serviceOrders.serviceType, "boost"),
      gt(serviceOrders.createdAt, new Date(Date.now() - 60_000)),
    ));
  if (recentOrders.length >= 5) {
    return NextResponse.json({ error: "You have reached the boost order limit. Please wait a minute." }, { status: 429 });
  }

  let amountCents: number;
  try {
    amountCents = calculateBoostPriceCents(
      service.mapping.providerRate,
      parsed.data.quantity,
      process.env.BOOST_PRICE_MARGIN_PERCENT ?? "25",
    );
  } catch (error) {
    console.error("Boost order quote failed:", error);
    return NextResponse.json({ error: "Could not calculate this order quote." }, { status: 503 });
  }

  const reference = generateReference("BST");
  let created: { id: string; reference: string; amountCents: number };
  try {
    created = await db.transaction(async (tx) => {
      const [debitedWallet] = await tx
        .update(wallets)
        .set({ balanceCents: sql`${wallets.balanceCents} - ${amountCents}`, updatedAt: new Date() })
        .where(and(
          eq(wallets.userId, user.id),
          eq(wallets.currency, "USD"),
          gte(wallets.balanceCents, amountCents),
        ))
        .returning({ id: wallets.id });
      if (!debitedWallet) throw new OrderRequestError("Insufficient USD wallet balance.", 400);

      await tx.insert(walletTransactions).values({
        userId: user.id,
        type: "purchase",
        amountCents: -amountCents,
        status: "completed",
        reference,
        description: `Boost order · ${service.mapping.displayName || service.mapping.providerServiceName}`,
      });

      const [order] = await tx
        .insert(serviceOrders)
        .values({
          reference,
          idempotencyKey: parsed.data.idempotencyKey,
          userId: user.id,
          serviceType: "boost",
          title: service.mapping.displayName || service.mapping.providerServiceName,
          subtitle: `${parsed.data.quantity.toLocaleString()} ${service.platform.name} ${service.mapping.serviceType}`,
          amountCents,
          status: "submitting",
          details: {
            platformCode: service.platform.code,
            serviceType: service.mapping.serviceType,
            quantity: parsed.data.quantity,
          },
        })
        .returning({ id: serviceOrders.id, reference: serviceOrders.reference, amountCents: serviceOrders.amountCents });

      await tx.insert(boostOrders).values({
        serviceOrderId: order.id,
        serviceMappingId: service.mapping.id,
        providerId: service.provider.id,
        targetUrl: parsed.data.targetUrl,
        quantity: parsed.data.quantity,
        status: "submitting",
      });
      await tx.insert(notifications).values({
        userId: user.id,
        category: "order",
        title: `Boost order ${reference} submitted`,
        body: "Your order is being sent to the provider. Check order history for updates.",
        url: "/dashboard/boost",
      });

      return order;
    });
  } catch (error) {
    if (error instanceof OrderRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (isPostgresCode(error, "23505")) {
      const retryOrder = await findOrderByKey(user.id, parsed.data.idempotencyKey);
      if (retryOrder) return NextResponse.json({ order: retryOrder }, { status: 200 });
    }
    console.error("Boost order reservation failed:", error);
    return NextResponse.json({ error: "Could not reserve funds for this order." }, { status: 500 });
  }

  const submitted = await placeProviderOrder({
    serviceId: service.mapping.providerProductCode,
    link: parsed.data.targetUrl,
    quantity: parsed.data.quantity,
  });

  if (submitted.kind === "accepted") {
    await db.transaction(async (tx) => {
      await tx.update(boostOrders).set({
        providerOrderId: submitted.providerOrderId,
        status: "pending",
        providerStatus: "Pending",
        updatedAt: new Date(),
      }).where(eq(boostOrders.serviceOrderId, created.id));
      await tx.update(serviceOrders).set({ status: "processing", updatedAt: new Date() })
        .where(eq(serviceOrders.id, created.id));
    });
    const order = await findOrderByKey(user.id, parsed.data.idempotencyKey);
    return NextResponse.json({ order }, { status: 201 });
  }

  if (submitted.kind === "rejected") {
    try {
      await refundRejectedSubmission(created.id, user.id);
    } catch (error) {
      console.error("Boost rejection refund requires reconciliation:", { reference, error });
      return NextResponse.json({
        error: "The provider rejected the request, but the wallet refund needs support review.",
        order: await findOrderByKey(user.id, parsed.data.idempotencyKey),
      }, { status: 202 });
    }
    return NextResponse.json({
      error: "The provider rejected the order. The wallet charge has been refunded.",
      order: await findOrderByKey(user.id, parsed.data.idempotencyKey),
    }, { status: 502 });
  }

  await db.transaction(async (tx) => {
    await tx.update(boostOrders).set({
      status: "needs_review",
      providerStatus: "Submission unconfirmed",
      updatedAt: new Date(),
    }).where(eq(boostOrders.serviceOrderId, created.id));
    await tx.update(serviceOrders).set({ status: "needs_review", updatedAt: new Date() })
      .where(eq(serviceOrders.id, created.id));
  });
  return NextResponse.json({
    message: submitted.message,
    order: await findOrderByKey(user.id, parsed.data.idempotencyKey),
  }, { status: 202 });
}
