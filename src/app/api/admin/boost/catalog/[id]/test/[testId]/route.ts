import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { boostServiceMappings, boostServiceTests } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { BoostProviderError, fetchProviderOrderStatus } from "@/lib/boost/provider";

export const dynamic = "force-dynamic";

const FINAL_STATUSES = ["completed", "partial", "failed", "cancelled"];

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string; testId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id, testId } = await context.params;
  const [test] = await db
    .select()
    .from(boostServiceTests)
    .where(and(eq(boostServiceTests.id, testId), eq(boostServiceTests.serviceMappingId, id)))
    .limit(1);
  if (!test) return NextResponse.json({ error: "Test order not found." }, { status: 404 });
  if (FINAL_STATUSES.includes(test.status)) return NextResponse.json({ test });
  if (!test.providerOrderId) {
    return NextResponse.json({
      test,
      message: "The provider did not confirm an order ID. Do not retry; contact support to reconcile.",
    }, { status: 202 });
  }

  let providerStatus;
  try {
    providerStatus = await fetchProviderOrderStatus(test.providerOrderId);
  } catch (error) {
    if (error instanceof BoostProviderError) {
      return NextResponse.json({ error: "Could not refresh the provider test status." }, { status: 502 });
    }
    console.error("Boost provider test refresh failed:", error);
    return NextResponse.json({ error: "Could not refresh the provider test." }, { status: 500 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [locked] = await tx.select().from(boostServiceTests)
        .where(eq(boostServiceTests.id, testId)).for("update");
      if (!locked || FINAL_STATUSES.includes(locked.status)) return locked;
      const checkedAt = new Date();
      const remaining = providerStatus.remaining;
      if (providerStatus.status === "unknown" || (remaining !== null && remaining > locked.quantity)) {
        const [updated] = await tx.update(boostServiceTests).set({
          status: "needs_review",
          providerStatus: providerStatus.rawStatus || "Unknown",
          lastCheckedAt: checkedAt,
          updatedAt: checkedAt,
        }).where(eq(boostServiceTests.id, testId)).returning();
        return updated;
      }

      if (providerStatus.status === "pending" || providerStatus.status === "processing") {
        const [updated] = await tx.update(boostServiceTests).set({
          status: providerStatus.status,
          providerStatus: providerStatus.rawStatus,
          deliveredQuantity: remaining === null ? locked.deliveredQuantity : Math.max(0, locked.quantity - remaining),
          remainingQuantity: remaining,
          lastCheckedAt: checkedAt,
          updatedAt: checkedAt,
        }).where(eq(boostServiceTests.id, testId)).returning();
        return updated;
      }

      const delivered = providerStatus.status === "completed" && remaining === null
        ? locked.quantity
        : remaining === null ? 0 : Math.max(0, locked.quantity - remaining);
      const passed = providerStatus.status === "completed" && delivered === locked.quantity;
      const status = passed ? "completed" : providerStatus.status === "cancelled" ? "cancelled" : "failed";
      const [updated] = await tx.update(boostServiceTests).set({
        status,
        providerStatus: providerStatus.rawStatus,
        deliveredQuantity: delivered,
        remainingQuantity: remaining,
        lastCheckedAt: checkedAt,
        updatedAt: checkedAt,
      }).where(eq(boostServiceTests.id, testId)).returning();
      await tx.update(boostServiceMappings).set({
        testStatus: passed ? "passed" : "failed",
        testReviewedBy: user.id,
        testReviewedAt: checkedAt,
        isActive: false,
        updatedAt: checkedAt,
      }).where(eq(boostServiceMappings.id, id));
      return updated;
    });
    return NextResponse.json({ test: result });
  } catch (error) {
    console.error("Boost provider test reconciliation failed:", error);
    return NextResponse.json({ error: "Test status was received but could not be saved." }, { status: 500 });
  }
}
