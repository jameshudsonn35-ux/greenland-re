import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { giftCardBrands, giftCardOffers } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/format";

const createSchema = z.object({
  brandSlug: z.string().trim().min(2).max(80),
  region: z.string().trim().min(2).max(20),
  faceValueCents: z.number().int().min(100).max(500000),
  priceCents: z.number().int().min(100).max(500000),
  stock: z.number().int().min(1).max(10000),
  isInstant: z.boolean().default(true),
});

const editSchema = createSchema.extend({
  stock: z.number().int().min(0).max(10000),
  id: z.string().uuid(),
  expectedStock: z.number().int().min(0).max(10000),
});

const statusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["active", "paused"]),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await db
    .select({ offer: giftCardOffers, brandSlug: giftCardBrands.slug, imageUrl: giftCardBrands.imageUrl })
    .from(giftCardOffers)
    .innerJoin(giftCardBrands, eq(giftCardOffers.brandId, giftCardBrands.id))
    .where(eq(giftCardOffers.sellerId, user.id))
    .orderBy(desc(giftCardOffers.createdAt));
  return NextResponse.json({
    offers: rows.map(({ offer, brandSlug, imageUrl }) => ({ ...offer, brandSlug, imageUrl })),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin" && user.sellerPlan === "none") {
    return NextResponse.json({ error: "An active seller plan is required to publish offers." }, { status: 403 });
  }
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid offer" }, { status: 400 });
  if (parsed.data.priceCents > parsed.data.faceValueCents) {
    return NextResponse.json({ error: "The selling price cannot exceed the card's face value." }, { status: 400 });
  }
  const [brand] = await db
    .select()
    .from(giftCardBrands)
    .where(and(eq(giftCardBrands.slug, parsed.data.brandSlug), eq(giftCardBrands.isActive, true)))
    .limit(1);
  if (!brand) return NextResponse.json({ error: "Choose an active gift-card brand." }, { status: 400 });
  const [created] = await db
    .insert(giftCardOffers)
    .values({
      sellerId: user.id,
      brandId: brand.id,
      brand: brand.name,
      category: brand.category,
      region: parsed.data.region.toUpperCase(),
      faceValueCents: parsed.data.faceValueCents,
      priceCents: parsed.data.priceCents,
      stock: parsed.data.stock,
      color: brand.color,
      isInstant: parsed.data.isInstant,
    })
    .returning();
  return NextResponse.json({ offer: { ...created, brandSlug: brand.slug, imageUrl: brand.imageUrl } }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const statusParsed = statusSchema.safeParse(body);
  if (statusParsed.success && isUuid(statusParsed.data.id)) {
    const { id, status } = statusParsed.data;
    if (status === "active" && user.role !== "admin" && user.sellerPlan === "none") {
      return NextResponse.json({ error: "An active seller plan is required to activate offers." }, { status: 403 });
    }
    const [updated] = await db
      .update(giftCardOffers)
      .set({ status })
      .where(and(eq(giftCardOffers.id, id), eq(giftCardOffers.sellerId, user.id)))
      .returning();
    if (!updated) return NextResponse.json({ error: "Offer not found." }, { status: 404 });
    return NextResponse.json({ offer: updated });
  }

  const parsed = editSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid offer update." }, { status: 400 });
  if (parsed.data.priceCents > parsed.data.faceValueCents) {
    return NextResponse.json({ error: "The selling price cannot exceed the card's face value." }, { status: 400 });
  }
  const [brand] = await db
    .select()
    .from(giftCardBrands)
    .where(and(eq(giftCardBrands.slug, parsed.data.brandSlug), eq(giftCardBrands.isActive, true)))
    .limit(1);
  if (!brand) return NextResponse.json({ error: "Choose an active gift-card brand." }, { status: 400 });

  const [updated] = await db
    .update(giftCardOffers)
    .set({
      brandId: brand.id,
      brand: brand.name,
      category: brand.category,
      region: parsed.data.region.toUpperCase(),
      faceValueCents: parsed.data.faceValueCents,
      priceCents: parsed.data.priceCents,
      stock: parsed.data.stock,
      color: brand.color,
      isInstant: parsed.data.isInstant,
    })
    .where(and(
      eq(giftCardOffers.id, parsed.data.id),
      eq(giftCardOffers.sellerId, user.id),
      eq(giftCardOffers.stock, parsed.data.expectedStock),
    ))
    .returning();
  if (!updated) return NextResponse.json({ error: "Offer inventory changed after you opened the editor. Reload the page and try again." }, { status: 409 });
  return NextResponse.json({ offer: { ...updated, brandSlug: brand.slug, imageUrl: brand.imageUrl } });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !isUuid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await db.delete(giftCardOffers).where(and(eq(giftCardOffers.id, id), eq(giftCardOffers.sellerId, user.id)));
  return NextResponse.json({ ok: true });
}
