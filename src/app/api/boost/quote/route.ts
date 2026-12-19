import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { boostProviders, boostServiceMappings, socialPlatforms } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { calculateBoostPriceCents } from "@/lib/boost/pricing";
import { getBoostPriceMarginPercent } from "@/lib/boost/provider";

export const dynamic = "force-dynamic";

const quoteSchema = z.object({
  serviceId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10_000_000),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid quote request." }, { status: 400 });
  }
  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose an available service and valid quantity." }, { status: 400 });

  const [service] = await db
    .select({
      id: boostServiceMappings.id,
      providerRate: boostServiceMappings.providerRate,
      currencyCode: boostServiceMappings.currencyCode,
      minQuantity: boostServiceMappings.minQuantity,
      maxQuantity: boostServiceMappings.maxQuantity,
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
  if (service.currencyCode !== "USD" || user.wallet.currency !== service.currencyCode) {
    return NextResponse.json({ error: "Boost orders currently require a USD wallet." }, { status: 409 });
  }
  if (parsed.data.quantity < service.minQuantity || parsed.data.quantity > service.maxQuantity) {
    return NextResponse.json({
      error: `Quantity must be between ${service.minQuantity.toLocaleString()} and ${service.maxQuantity.toLocaleString()}.`,
    }, { status: 400 });
  }

  try {
    const totalCents = calculateBoostPriceCents(
      service.providerRate,
      parsed.data.quantity,
      getBoostPriceMarginPercent(),
    );
    return NextResponse.json({ totalCents, currency: service.currencyCode });
  } catch (error) {
    console.error("Boost quote calculation failed:", error);
    return NextResponse.json({ error: "Could not calculate this order quote." }, { status: 503 });
  }
}
