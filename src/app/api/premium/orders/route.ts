import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { premiumOrders, premiumPlans, premiumServices, serviceOrders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { decryptGiftSecret } from "@/lib/gift-recipient-crypto";
import { parsePremiumRecipient } from "@/lib/premium-checkout";
import type { PremiumOrderSummary } from "@/lib/premium-types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const scope = new URL(request.url).searchParams.get("scope");
  if (scope === "queue" && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await db
    .select({
      premium: premiumOrders,
      order: serviceOrders,
      plan: premiumPlans,
      service: premiumServices,
    })
    .from(premiumOrders)
    .innerJoin(serviceOrders, eq(premiumOrders.serviceOrderId, serviceOrders.id))
    .innerJoin(premiumPlans, eq(premiumOrders.planId, premiumPlans.id))
    .innerJoin(premiumServices, eq(premiumPlans.serviceId, premiumServices.id))
    .where(scope === "queue"
      ? inArray(premiumOrders.status, ["queued", "processing"])
      : eq(serviceOrders.userId, user.id))
    .orderBy(desc(serviceOrders.createdAt))
    .limit(scope === "queue" ? 100 : 60);

  const orders: PremiumOrderSummary[] = rows.map(({ premium, order, plan, service }) => ({
    id: premium.id,
    serviceOrderId: order.id,
    reference: order.reference,
    title: order.title,
    serviceName: service.name,
    imageUrl: service.imageUrl,
    color: service.color,
    planName: plan.name,
    primaryIdentifierMasked: premium.primaryIdentifierMasked,
    amountCents: order.amountCents,
    currencyCode: plan.currencyCode,
    orderStatus: order.status,
    status: z.enum(["queued", "processing", "completed", "cancelled"]).parse(premium.status),
    estimatedFulfillmentMinutes: premium.estimatedFulfillmentMinutes,
    createdAt: order.createdAt.toISOString(),
    ...(scope === "queue" ? {
      recipient: parsePremiumRecipient(decryptGiftSecret(premium.recipientCiphertext)),
    } : {}),
  }));

  return NextResponse.json({ orders, isAdmin: user.role === "admin" });
}
