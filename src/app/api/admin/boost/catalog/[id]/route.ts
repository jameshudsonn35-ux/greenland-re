import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { boostServiceMappings, socialPlatforms } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const reviewSchema = z.object({
  platformCode: z.string().min(1).max(40).optional(),
  serviceType: z.enum(["followers", "likes", "views", "comments", "subscribers", "shares", "other"]).optional(),
  displayName: z.string().trim().max(160).optional(),
  policyStatus: z.enum(["pending_review", "approved", "rejected"]).optional(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, "Make at least one catalogue change.");

export async function PATCH(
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
    return NextResponse.json({ error: "Invalid catalogue review." }, { status: 400 });
  }
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid catalogue review." }, { status: 400 });
  }
  const changes = parsed.data;

  const [mapping] = await db
    .select()
    .from(boostServiceMappings)
    .where(eq(boostServiceMappings.id, id))
    .limit(1);
  if (!mapping) return NextResponse.json({ error: "Boost service mapping not found." }, { status: 404 });

  const platformCode = changes.platformCode ?? mapping.platformCode;
  const [platform] = await db
    .select({ code: socialPlatforms.code })
    .from(socialPlatforms)
    .where(and(eq(socialPlatforms.code, platformCode), eq(socialPlatforms.isActive, true)))
    .limit(1);
  if (!platform) return NextResponse.json({ error: "Choose an active social platform." }, { status: 400 });

  const policyStatus = changes.policyStatus ?? mapping.policyStatus;
  const testStatus = mapping.testStatus;
  const isActive = changes.isActive ?? mapping.isActive;
  if (isActive && (policyStatus !== "approved" || testStatus !== "passed" || platformCode === "unclassified")) {
    return NextResponse.json({
      error: "A service can only be published after platform mapping, policy approval and a successful test order.",
    }, { status: 409 });
  }

  const now = new Date();
  const [updated] = await db
    .update(boostServiceMappings)
    .set({
      ...(changes.platformCode ? { platformCode: changes.platformCode } : {}),
      ...(changes.serviceType ? { serviceType: changes.serviceType } : {}),
      ...(changes.displayName !== undefined ? { displayName: changes.displayName } : {}),
      ...(changes.policyStatus ? {
        policyStatus: changes.policyStatus,
        policyReviewedBy: user.id,
        policyReviewedAt: now,
      } : {}),
      ...(changes.isActive !== undefined ? { isActive: changes.isActive } : {}),
      updatedAt: now,
    })
    .where(eq(boostServiceMappings.id, id))
    .returning();

  return NextResponse.json({ mapping: updated });
}
