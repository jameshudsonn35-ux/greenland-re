import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, listings, listingAttributeValues } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import { validateCategoryAttributeValues } from "@/lib/category-attributes";

const updateSchema = z.object({
  title: z.string().trim().min(4).max(120).optional(),
  summary: z.string().trim().min(10).max(220).optional(),
  description: z.string().trim().min(20).max(3000).optional(),
  previewUrl: z.string().trim().max(2048).url().refine(
    (value) => /^https?:\/\//i.test(value),
    "Enter a valid HTTP or HTTPS preview URL.",
  ).nullable().optional(),
  priceCents: z.number().int().min(10).max(5000000).optional(),
  deliveryEstimate: z.string().trim().min(2).max(60).optional(),
  isInstant: z.boolean().optional(),
  stock: z.number().int().min(0).max(100000).nullable().optional(),
  attributes: z.record(z.string(), z.string()).optional(),
  status: z.enum(["active", "paused", "draft"]).optional(),
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  const rows = await db.select().from(listings).where(eq(listings.id, id)).limit(1);
  if (rows.length === 0) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }
  return NextResponse.json({ listing: rows[0] });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  const rows = await db.select().from(listings).where(eq(listings.id, id)).limit(1);
  if (rows.length === 0) return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  if (rows[0].sellerId !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid data" }, { status: 400 });
  }

  const { attributes, ...listingChanges } = parsed.data;
  const attributeResult = attributes === undefined
    ? null
    : await validateCategoryAttributeValues(rows[0].categoryId, attributes);
  if (attributeResult?.error) {
    return NextResponse.json({ error: attributeResult.error }, { status: 400 });
  }

  const updated = await db.transaction(async (tx) => {
    const [listing] = await tx
      .update(listings)
      .set({
        ...listingChanges,
        ...(attributes === undefined ? {} : { platform: attributes.platform?.trim() || null }),
        updatedAt: new Date(),
      })
      .where(eq(listings.id, id))
      .returning();

    if (attributeResult) {
      await tx.delete(listingAttributeValues).where(eq(listingAttributeValues.listingId, id));
      if (attributeResult.values.length > 0) {
        await tx.insert(listingAttributeValues).values(
          attributeResult.values.map((attribute) => ({
            ...attribute,
            listingId: id,
          }))
        );
      }
    }

    return listing;
  });

  return NextResponse.json({ listing: updated });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  const rows = await db.select().from(listings).where(eq(listings.id, id)).limit(1);
  if (rows.length === 0) return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  if (rows[0].sellerId !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db.transaction(async (tx) => {
    const [deletedListing] = await tx
      .delete(listings)
      .where(eq(listings.id, id))
      .returning({ categoryId: listings.categoryId });
    if (!deletedListing) return;
    await tx
      .update(categories)
      .set({
        productsCount: sql`greatest(${categories.productsCount} - 1, 0)`,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, deletedListing.categoryId));
  });
  return NextResponse.json({ ok: true });
}
