import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { boostProviders, boostServiceMappings, socialPlatforms } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { calculateBoostPriceCents } from "@/lib/boost/pricing";
import { getBoostPriceMarginPercent, getBoostProviderReadiness } from "@/lib/boost/provider";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const readiness = getBoostProviderReadiness();
  const marginPercent = readiness.catalogReady ? getBoostPriceMarginPercent() : null;
  const providerRows = await db
    .select({ enabled: boostProviders.isEnabled })
    .from(boostProviders)
    .where(eq(boostProviders.slug, "justanotherpanel"))
    .limit(1);
  const providerEnabled = providerRows[0]?.enabled === true;
  const catalogRows = await db
    .select({
      id: boostServiceMappings.id,
      providerServiceName: boostServiceMappings.providerServiceName,
      displayName: boostServiceMappings.displayName,
      platformCode: socialPlatforms.code,
      serviceType: boostServiceMappings.serviceType,
      providerRate: boostServiceMappings.providerRate,
      currencyCode: boostServiceMappings.currencyCode,
      minQuantity: boostServiceMappings.minQuantity,
      maxQuantity: boostServiceMappings.maxQuantity,
      refillSupported: boostServiceMappings.refillSupported,
      cancelSupported: boostServiceMappings.cancelSupported,
      platformName: socialPlatforms.name,
      platformColor: socialPlatforms.color,
      platformImage: socialPlatforms.imagePath,
      platformPlaceholder: socialPlatforms.placeholder,
    })
    .from(boostServiceMappings)
    .innerJoin(boostProviders, eq(boostProviders.id, boostServiceMappings.providerId))
    .innerJoin(socialPlatforms, eq(socialPlatforms.code, boostServiceMappings.platformCode))
    .where(and(
      eq(boostProviders.slug, "justanotherpanel"),
      eq(boostProviders.isEnabled, true),
      eq(boostServiceMappings.isActive, true),
      eq(boostServiceMappings.policyStatus, "approved"),
      eq(boostServiceMappings.testStatus, "passed"),
      eq(socialPlatforms.isActive, true),
    ))
    .orderBy(asc(socialPlatforms.sortOrder), asc(boostServiceMappings.serviceType), asc(boostServiceMappings.displayName));

  try {
    const services = catalogRows
      .filter((row) => row.currencyCode === "USD")
      .map((row) => ({
        id: row.id,
        name: row.displayName || row.providerServiceName,
        platformCode: row.platformCode,
        platformName: row.platformName,
        platformColor: row.platformColor,
        platformImage: row.platformImage,
        platformPlaceholder: row.platformPlaceholder,
        serviceType: row.serviceType,
        pricePerThousandCents: calculateBoostPriceCents(row.providerRate, 1000, marginPercent ?? "25"),
        currencyCode: row.currencyCode,
        minQuantity: row.minQuantity,
        maxQuantity: row.maxQuantity,
        refillSupported: row.refillSupported,
        cancelSupported: row.cancelSupported,
      }));
    const platformMap = new Map(services.map((service) => [service.platformCode, {
      code: service.platformCode,
      name: service.platformName,
      color: service.platformColor,
      image: service.platformImage,
      placeholder: service.platformPlaceholder,
    }]));

    return NextResponse.json({
      services,
      platforms: [...platformMap.values()],
      catalogReady: readiness.catalogReady,
      ordersEnabled: providerEnabled && readiness.ordersReady,
      currency: "USD",
    });
  } catch (error) {
    console.error("Boost catalog pricing configuration is invalid:", error);
    return NextResponse.json({ error: "Boost pricing is not configured correctly." }, { status: 503 });
  }
}
