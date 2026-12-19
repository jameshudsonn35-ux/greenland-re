import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  notifications,
  premiumCategories,
  premiumOrderEvents,
  premiumOrders,
  premiumPlans,
  premiumServices,
  serviceOrders,
  walletTransactions,
  wallets,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { encryptGiftSecret } from "@/lib/gift-recipient-crypto";
import { generateReference } from "@/lib/format";
import { normalizePremiumRecipient, PremiumCheckoutError } from "@/lib/premium-checkout";
import type { PremiumCatalogResponse } from "@/lib/premium-types";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  planId: z.uuid(),
  idempotencyKey: z.uuid(),
  recipient: z.record(z.string(), z.string().max(255)),
  region: z.string().max(2).optional(),
}).strict();

function hasPostgresCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

function premiumOrderResponse(
  order: typeof serviceOrders.$inferSelect,
  premiumOrder: typeof premiumOrders.$inferSelect,
): Record<string, unknown> {
  return {
    id: premiumOrder.id,
    serviceOrderId: order.id,
    reference: order.reference,
    title: order.title,
    primaryIdentifierMasked: premiumOrder.primaryIdentifierMasked,
    amountCents: order.amountCents,
    status: premiumOrder.status,
    createdAt: order.createdAt.toISOString(),
  };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select({
      category: premiumCategories,
      service: premiumServices,
      plan: premiumPlans,
    })
    .from(premiumCategories)
    .innerJoin(premiumServices, eq(premiumServices.categoryId, premiumCategories.id))
    .innerJoin(premiumPlans, eq(premiumPlans.serviceId, premiumServices.id))
    .where(and(
      eq(premiumCategories.isActive, true),
      eq(premiumServices.isActive, true),
      eq(premiumServices.fulfillmentMethod, "manual_fulfillment"),
      eq(premiumPlans.isActive, true),
    ))
    .orderBy(
      asc(premiumCategories.sortOrder),
      asc(premiumServices.sortOrder),
      asc(premiumPlans.sortOrder),
    );

  const categories = new Map<string, PremiumCatalogResponse["categories"][number]>();
  const services = new Map<string, PremiumCatalogResponse["categories"][number]["services"][number]>();

  for (const row of rows) {
    let category = categories.get(row.category.id);
    if (!category) {
      category = {
        id: row.category.id,
        slug: row.category.slug,
        name: row.category.name,
        description: row.category.description,
        icon: row.category.icon,
        sortOrder: row.category.sortOrder,
        services: [],
      };
      categories.set(category.id, category);
    }

    let service = services.get(row.service.id);
    if (!service) {
      service = {
        id: row.service.id,
        code: row.service.code,
        slug: row.service.slug,
        name: row.service.name,
        shortDescription: row.service.shortDescription,
        description: row.service.description,
        imageUrl: row.service.imageUrl,
        icon: row.service.icon,
        color: row.service.color,
        recipientTypes: row.service.recipientTypes,
        eligibilityRules: row.service.eligibilityRules,
        restrictions: row.service.restrictions,
        activationGuide: row.service.activationGuide,
        featured: row.service.isFeatured,
        plans: [],
      };
      services.set(service.id, service);
      category.services.push(service);
    }

    const durationUnit = z.enum(["month", "year"]).parse(row.plan.durationUnit);
    service.plans.push({
      id: row.plan.id,
      code: row.plan.code,
      name: row.plan.name,
      durationValue: row.plan.durationValue,
      durationUnit,
      durationLabel: row.plan.durationLabel,
      currencyCode: row.plan.currencyCode,
      priceCents: row.plan.priceCents,
      compareAtCents: row.plan.compareAtCents ?? undefined,
      serviceFeeCents: row.plan.serviceFeeCents,
      recipientFields: row.plan.recipientFields,
      supportedRegions: row.plan.supportedRegions,
      instructions: row.plan.instructions,
      estimatedFulfillmentMinutes: row.plan.estimatedFulfillmentMinutes ?? 0,
      maxQuantity: row.plan.maxQuantity,
      featured: row.plan.isFeatured,
      sortOrder: row.plan.sortOrder,
    });
  }

  return NextResponse.json({
    categories: [...categories.values()],
    checkoutAvailable: /^[a-fA-F0-9]{64}$/.test(process.env.GIFT_RECIPIENT_ENCRYPTION_KEY ?? ""),
  } satisfies PremiumCatalogResponse & { checkoutAvailable: boolean });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!/^[a-fA-F0-9]{64}$/.test(process.env.GIFT_RECIPIENT_ENCRYPTION_KEY ?? "")) {
    return NextResponse.json({ error: "Premium checkout is temporarily unavailable. Please contact support." }, { status: 503 });
  }

  try {
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid checkout details." }, { status: 400 });
    }
    const { planId, idempotencyKey, recipient, region } = parsed.data;

    const [selected] = await db
      .select({
        plan: premiumPlans,
        service: premiumServices,
        category: premiumCategories,
      })
      .from(premiumPlans)
      .innerJoin(premiumServices, eq(premiumPlans.serviceId, premiumServices.id))
      .innerJoin(premiumCategories, eq(premiumServices.categoryId, premiumCategories.id))
      .where(and(
        eq(premiumPlans.id, planId),
        eq(premiumPlans.isActive, true),
        eq(premiumServices.isActive, true),
        eq(premiumServices.fulfillmentMethod, "manual_fulfillment"),
        eq(premiumCategories.isActive, true),
      ))
      .limit(1);
    if (!selected) throw new PremiumCheckoutError("This subscription is no longer available.", 409);

    const recipientDetails = normalizePremiumRecipient(
      selected.plan.recipientFields,
      recipient,
      selected.plan.supportedRegions,
      region,
    );
    const requestHash = createHash("sha256")
      .update(JSON.stringify({ planId, recipient: recipientDetails.values, region: recipientDetails.regionCode }))
      .digest("hex");

    const existing = await db
      .select({ order: serviceOrders, premium: premiumOrders })
      .from(serviceOrders)
      .innerJoin(premiumOrders, eq(premiumOrders.serviceOrderId, serviceOrders.id))
      .where(and(
        eq(serviceOrders.idempotencyKey, idempotencyKey),
        eq(serviceOrders.userId, user.id),
        eq(serviceOrders.serviceType, "premium"),
      ))
      .limit(1);
    if (existing[0]) {
      if (existing[0].premium.requestHash !== requestHash) {
        throw new PremiumCheckoutError("This checkout key was already used. Refresh the page and try again.", 409);
      }
      return NextResponse.json({ order: premiumOrderResponse(existing[0].order, existing[0].premium) });
    }

    const amountCents = selected.plan.priceCents + selected.plan.serviceFeeCents;
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      throw new PremiumCheckoutError("This subscription has an invalid price. Please contact support.", 409);
    }
    const recipientCiphertext = encryptGiftSecret(JSON.stringify(recipientDetails.values));
    const reference = generateReference("PRM");
    const title = `${selected.service.name} · ${selected.plan.durationLabel}`;

    const result = await db.transaction(async (tx) => {
      const [retry] = await tx
        .select({ order: serviceOrders, premium: premiumOrders })
        .from(serviceOrders)
        .innerJoin(premiumOrders, eq(premiumOrders.serviceOrderId, serviceOrders.id))
        .where(and(
          eq(serviceOrders.idempotencyKey, idempotencyKey),
          eq(serviceOrders.userId, user.id),
          eq(serviceOrders.serviceType, "premium"),
        ))
        .limit(1);
      if (retry) {
        if (retry.premium.requestHash !== requestHash) {
          throw new PremiumCheckoutError("This checkout key was already used. Refresh the page and try again.", 409);
        }
        return { order: retry.order, premium: retry.premium };
      }

      const [wallet] = await tx.select().from(wallets).where(eq(wallets.userId, user.id)).for("update").limit(1);
      if (!wallet || wallet.currency.toUpperCase() !== selected.plan.currencyCode.toUpperCase()) {
        throw new PremiumCheckoutError("Your wallet currency does not match this subscription.", 409);
      }
      if (wallet.balanceCents < amountCents) {
        throw new PremiumCheckoutError("Insufficient wallet balance. Add funds before purchasing.", 400);
      }
      const [charged] = await tx
        .update(wallets)
        .set({ balanceCents: sql`${wallets.balanceCents} - ${amountCents}`, updatedAt: new Date() })
        .where(and(eq(wallets.userId, user.id), gte(wallets.balanceCents, amountCents)))
        .returning({ id: wallets.id });
      if (!charged) throw new PremiumCheckoutError("Insufficient wallet balance. Add funds before purchasing.", 400);

      const [order] = await tx
        .insert(serviceOrders)
        .values({
          reference,
          idempotencyKey,
          userId: user.id,
          serviceType: "premium",
          title,
          subtitle: `Account: ${recipientDetails.maskedPrimary}`,
          amountCents,
          status: "processing",
          details: {
            premiumServiceId: selected.service.id,
            premiumPlanId: selected.plan.id,
            planName: selected.plan.name,
            durationLabel: selected.plan.durationLabel,
          },
        })
        .returning();

      const [premium] = await tx
        .insert(premiumOrders)
        .values({
          serviceOrderId: order.id,
          planId: selected.plan.id,
          status: "queued",
          fulfillmentMethod: selected.service.fulfillmentMethod,
          recipientCiphertext,
          requestHash,
          primaryIdentifierType: recipientDetails.primaryType,
          primaryIdentifierMasked: recipientDetails.maskedPrimary,
          regionCode: recipientDetails.regionCode,
          activationGuideSnapshot: selected.service.activationGuide,
          instructionsSnapshot: selected.plan.instructions,
          estimatedFulfillmentMinutes: selected.plan.estimatedFulfillmentMinutes,
        })
        .returning();

      await tx.insert(walletTransactions).values({
        userId: user.id,
        type: "purchase",
        amountCents: -amountCents,
        status: "completed",
        reference,
        description: title,
      });
      await tx.insert(premiumOrderEvents).values({
        premiumOrderId: premium.id,
        eventType: "order_placed",
        newStatus: "queued",
        actorUserId: user.id,
        message: "Order placed and paid from wallet.",
        isCustomerVisible: true,
      });
      await tx.insert(notifications).values({
        userId: user.id,
        category: "order",
        title: `Subscription order placed · ${reference}`,
        body: `${title} is queued for fulfilment. View My orders for updates.`,
        url: "/dashboard/premium",
      });

      return { order, premium };
    });

    return NextResponse.json({ order: premiumOrderResponse(result.order, result.premium) }, { status: 201 });
  } catch (error) {
    if (error instanceof PremiumCheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (hasPostgresCode(error, "23505")) {
      return NextResponse.json({ error: "This checkout is already being processed. Refresh your orders and try again." }, { status: 409 });
    }
    console.error("premium checkout error:", error);
    return NextResponse.json({ error: "Could not place the subscription order." }, { status: 500 });
  }
}
