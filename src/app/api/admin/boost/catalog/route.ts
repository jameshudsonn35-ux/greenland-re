import { asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { boostProviders, boostServiceMappings, boostServiceTests, socialPlatforms } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { syncBoostCatalog } from "@/lib/boost/catalog-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [provider] = await db
    .select()
    .from(boostProviders)
    .where(eq(boostProviders.slug, "justanotherpanel"))
    .limit(1);
  const mappings = await db
    .select({
      id: boostServiceMappings.id,
      providerProductCode: boostServiceMappings.providerProductCode,
      providerServiceName: boostServiceMappings.providerServiceName,
      displayName: boostServiceMappings.displayName,
      providerCategory: boostServiceMappings.providerCategory,
      platformCode: boostServiceMappings.platformCode,
      serviceType: boostServiceMappings.serviceType,
      providerRate: boostServiceMappings.providerRate,
      currencyCode: boostServiceMappings.currencyCode,
      minQuantity: boostServiceMappings.minQuantity,
      maxQuantity: boostServiceMappings.maxQuantity,
      refillSupported: boostServiceMappings.refillSupported,
      cancelSupported: boostServiceMappings.cancelSupported,
      policyStatus: boostServiceMappings.policyStatus,
      policyReviewedAt: boostServiceMappings.policyReviewedAt,
      testStatus: boostServiceMappings.testStatus,
      testReviewedAt: boostServiceMappings.testReviewedAt,
      isActive: boostServiceMappings.isActive,
      lastSyncedAt: boostServiceMappings.lastSyncedAt,
      platformName: socialPlatforms.name,
    })
    .from(boostServiceMappings)
    .leftJoin(socialPlatforms, eq(socialPlatforms.code, boostServiceMappings.platformCode))
    .orderBy(asc(boostServiceMappings.providerServiceName));
  const platforms = await db
    .select({ code: socialPlatforms.code, name: socialPlatforms.name })
    .from(socialPlatforms)
    .where(eq(socialPlatforms.isActive, true))
    .orderBy(asc(socialPlatforms.sortOrder));
  const tests = await db
    .select({
      id: boostServiceTests.id,
      serviceMappingId: boostServiceTests.serviceMappingId,
      providerOrderId: boostServiceTests.providerOrderId,
      quantity: boostServiceTests.quantity,
      deliveredQuantity: boostServiceTests.deliveredQuantity,
      remainingQuantity: boostServiceTests.remainingQuantity,
      status: boostServiceTests.status,
      providerStatus: boostServiceTests.providerStatus,
      lastCheckedAt: boostServiceTests.lastCheckedAt,
      createdAt: boostServiceTests.createdAt,
    })
    .from(boostServiceTests)
    .orderBy(desc(boostServiceTests.createdAt))
    .limit(500);
  const latestTests = new Map<string, (typeof tests)[number]>();
  for (const test of tests) {
    if (!latestTests.has(test.serviceMappingId)) latestTests.set(test.serviceMappingId, test);
  }

  return NextResponse.json({
    provider: provider ? { name: provider.name, slug: provider.slug, isEnabled: provider.isEnabled } : null,
    mappings: mappings.map((mapping) => ({ ...mapping, testAttempt: latestTests.get(mapping.id) ?? null })),
    platforms,
    serviceTypes: ["followers", "likes", "views", "comments", "subscribers", "shares", "other"],
    reviewInstructions: "Keep each service inactive until its platform, target rules and resale authorization are verified, then complete a provider-confirmed live test order.",
  });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const result = await syncBoostCatalog();
    return NextResponse.json({ result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Boost catalogue sync failed.";
    console.error("Boost catalogue sync failed:", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
