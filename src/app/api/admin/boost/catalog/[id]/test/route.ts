import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { boostProviders, boostServiceMappings, boostServiceTests, socialPlatforms } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { assertBoostOrdersEnabled, placeProviderOrder } from "@/lib/boost/provider";
import { isAllowedBoostTarget } from "@/lib/boost/pricing";

export const dynamic = "force-dynamic";

const testSchema = z.object({
  targetUrl: z.string().trim().min(8).max(2048),
  idempotencyKey: z.string().uuid(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid test-order request." }, { status: 400 });
  }
  const parsed = testSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid public platform link." }, { status: 400 });

  const [existing] = await db
    .select()
    .from(boostServiceTests)
    .where(and(
      eq(boostServiceTests.idempotencyKey, parsed.data.idempotencyKey),
      eq(boostServiceTests.createdBy, user.id),
    ))
    .limit(1);
  if (existing) return NextResponse.json({ test: existing }, { status: 200 });

  try {
    assertBoostOrdersEnabled();
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Live test ordering is not configured.",
    }, { status: 503 });
  }

  const [service] = await db
    .select({ mapping: boostServiceMappings, provider: boostProviders, platform: socialPlatforms })
    .from(boostServiceMappings)
    .innerJoin(boostProviders, eq(boostProviders.id, boostServiceMappings.providerId))
    .innerJoin(socialPlatforms, eq(socialPlatforms.code, boostServiceMappings.platformCode))
    .where(and(
      eq(boostServiceMappings.id, id),
      eq(boostServiceMappings.policyStatus, "approved"),
      eq(boostProviders.slug, "justanotherpanel"),
      eq(boostProviders.isEnabled, true),
      eq(socialPlatforms.isActive, true),
    ))
    .limit(1);
  if (!service) return NextResponse.json({ error: "Review this service and platform before placing a test order." }, { status: 409 });
  if (service.mapping.currencyCode !== "USD") {
    return NextResponse.json({ error: "Test orders currently require a USD provider account." }, { status: 409 });
  }
  if (!isAllowedBoostTarget(parsed.data.targetUrl, service.platform.allowedHosts)) {
    return NextResponse.json({ error: "Use an HTTPS public link on the selected platform." }, { status: 400 });
  }

  let test: typeof boostServiceTests.$inferSelect;
  try {
    const [created] = await db.transaction(async (tx) => {
      const [test] = await tx.insert(boostServiceTests)
        .values({
          serviceMappingId: service.mapping.id,
          providerId: service.provider.id,
          createdBy: user.id,
          idempotencyKey: parsed.data.idempotencyKey,
          targetUrl: parsed.data.targetUrl,
          quantity: service.mapping.minQuantity,
          status: "submitting",
        })
        .returning();
      await tx.update(boostServiceMappings).set({
        testStatus: "untested",
        testReviewedBy: user.id,
        testReviewedAt: new Date(),
        isActive: false,
        updatedAt: new Date(),
      }).where(eq(boostServiceMappings.id, service.mapping.id));
      return [test];
    });
    test = created;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      const [retry] = await db
        .select()
        .from(boostServiceTests)
        .where(eq(boostServiceTests.idempotencyKey, parsed.data.idempotencyKey))
        .limit(1);
      if (retry) return NextResponse.json({ test: retry }, { status: 200 });
    }
    console.error("Boost test-order reservation failed:", error);
    return NextResponse.json({ error: "Could not reserve the test order." }, { status: 500 });
  }

  const submission = await placeProviderOrder({
    serviceId: service.mapping.providerProductCode,
    link: parsed.data.targetUrl,
    quantity: service.mapping.minQuantity,
  });
  if (submission.kind === "accepted") {
    const [updated] = await db.update(boostServiceTests).set({
      providerOrderId: submission.providerOrderId,
      providerStatus: "Pending",
      status: "pending",
      updatedAt: new Date(),
    }).where(eq(boostServiceTests.id, test.id)).returning();
    return NextResponse.json({ test: updated }, { status: 201 });
  }

  if (submission.kind === "rejected") {
    const [updated] = await db.update(boostServiceTests).set({
      status: "failed",
      providerStatus: "Provider rejected the test request",
      updatedAt: new Date(),
    }).where(eq(boostServiceTests.id, test.id)).returning();
    await db.update(boostServiceMappings).set({
      testStatus: "failed",
      testReviewedBy: user.id,
      testReviewedAt: new Date(),
      isActive: false,
      updatedAt: new Date(),
    }).where(eq(boostServiceMappings.id, service.mapping.id));
    return NextResponse.json({
      error: "The provider rejected the test request. No customer wallet was charged.",
      test: updated,
    }, { status: 502 });
  }

  const [updated] = await db.update(boostServiceTests).set({
    status: "needs_review",
    providerStatus: "Submission unconfirmed",
    updatedAt: new Date(),
  }).where(eq(boostServiceTests.id, test.id)).returning();
  return NextResponse.json({
    message: "Provider response was inconclusive; do not place another test order for this service.",
    test: updated,
  }, { status: 202 });
}
