import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { boostOrders, boostServiceMappings, serviceOrders, socialPlatforms } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { BoostProviderError } from "@/lib/boost/provider";
import { syncBoostProviderOrder } from "@/lib/boost/order-sync";

export const dynamic = "force-dynamic";

const FINAL_STATUSES = ["completed", "partial", "failed", "cancelled", "refunded"];

async function loadOrder(orderId: string, userId: string) {
  const [row] = await db
    .select({ order: serviceOrders, boost: boostOrders, platform: socialPlatforms.name })
    .from(serviceOrders)
    .innerJoin(boostOrders, eq(boostOrders.serviceOrderId, serviceOrders.id))
    .innerJoin(boostServiceMappings, eq(boostServiceMappings.id, boostOrders.serviceMappingId))
    .innerJoin(socialPlatforms, eq(socialPlatforms.code, boostServiceMappings.platformCode))
    .where(and(eq(serviceOrders.id, orderId), eq(serviceOrders.userId, userId), eq(serviceOrders.serviceType, "boost")))
    .limit(1);
  if (!row) return null;
  return {
    ...row.order,
    details: {
      quantity: row.boost.quantity,
      delivered: row.boost.deliveredQuantity,
      remaining: row.boost.remainingQuantity,
      targetUrl: row.boost.targetUrl,
      platform: row.platform,
    },
    boost: {
      status: row.boost.status,
      providerStatus: row.boost.providerStatus,
      quantity: row.boost.quantity,
      deliveredQuantity: row.boost.deliveredQuantity,
      remainingQuantity: row.boost.remainingQuantity,
      lastCheckedAt: row.boost.lastCheckedAt,
      cancellationRequestedAt: row.boost.cancellationRequestedAt,
      providerConfirmed: Boolean(row.boost.providerOrderId),
    },
  };
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const [row] = await db
    .select({ boost: boostOrders })
    .from(serviceOrders)
    .innerJoin(boostOrders, eq(boostOrders.serviceOrderId, serviceOrders.id))
    .where(and(eq(serviceOrders.id, id), eq(serviceOrders.userId, user.id), eq(serviceOrders.serviceType, "boost")))
    .limit(1);
  if (!row) return NextResponse.json({ error: "Boost order not found." }, { status: 404 });
  if (FINAL_STATUSES.includes(row.boost.status)) {
    return NextResponse.json({ order: await loadOrder(id, user.id) });
  }
  if (!row.boost.providerOrderId) {
    return NextResponse.json({
      order: await loadOrder(id, user.id),
      message: "The provider has not confirmed an order ID. Do not submit a duplicate; contact support for a check.",
    }, { status: 202 });
  }

  try {
    await syncBoostProviderOrder(id);
    return NextResponse.json({ order: await loadOrder(id, user.id) });
  } catch (error) {
    if (error instanceof BoostProviderError) {
      return NextResponse.json({ error: "Could not refresh from the provider. Please try again later." }, { status: 502 });
    }
    console.error("Boost status refresh failed:", error);
    return NextResponse.json({ error: "Could not refresh this order." }, { status: 500 });
  }
}
