import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, listings, listingAttributeValues } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { queryListings } from "@/lib/queries";
import { slugify } from "@/lib/format";
import { validateCategoryAttributeValues } from "@/lib/category-attributes";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().trim().min(4).max(120),
  category: z.string().trim().min(1).max(80),
  attributes: z.record(z.string(), z.string()).optional(),
  summary: z.string().trim().min(10).max(220),
  description: z.string().trim().min(20).max(3000),
  previewUrl: z.string().trim().max(2048).url().refine(
    (value) => /^https?:\/\//i.test(value),
    "Enter a valid HTTP or HTTPS preview URL.",
  ).nullable().optional(),
  priceCents: z.number().int().min(10).max(5000000),
  compareAtCents: z.number().int().min(10).max(5000000).nullable().optional(),
  unitLabel: z.string().trim().max(20).optional(),
  deliveryEstimate: z.string().trim().min(2).max(60),
  isInstant: z.boolean().optional(),
  stock: z.number().int().min(0).max(100000).nullable().optional(),
  badge: z.string().trim().max(30).nullable().optional(),
  highlights: z.array(z.string().trim().min(2).max(80)).max(6).optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsePrice = (key: string) => {
    const raw = searchParams.get(key);
    if (raw === null || raw.trim() === "") return { value: undefined, valid: true };
    const parsed = z.string().trim().regex(/^\d{1,5}(?:\.\d{1,2})?$/).safeParse(raw);
    if (!parsed.success) return { value: undefined, valid: false };
    const price = Number(parsed.data);
    if (price > 50000) return { value: undefined, valid: false };
    return { value: Math.round(price * 100), valid: true };
  };
  const minPrice = parsePrice("minPrice");
  const maxPrice = parsePrice("maxPrice");
  if (!minPrice.valid || !maxPrice.valid) {
    return NextResponse.json({ error: "Enter a valid minimum and maximum price." }, { status: 400 });
  }
  if (minPrice.value !== undefined && maxPrice.value !== undefined && minPrice.value > maxPrice.value) {
    return NextResponse.json({ error: "Minimum price cannot exceed maximum price." }, { status: 400 });
  }
  const platform = searchParams.get("platform")?.trim();
  if (platform && platform.length > 60) {
    return NextResponse.json({ error: "Platform filter is too long." }, { status: 400 });
  }
  const user = await getCurrentUser();
  const items = await queryListings(
    {
      category: searchParams.get("category") ?? undefined,
      q: searchParams.get("q") ?? undefined,
      instant: searchParams.get("instant") === "true",
      inStock: searchParams.get("inStock") === "true",
      platform: platform || undefined,
      minPriceCents: minPrice.value,
      maxPriceCents: maxPrice.value,
      sort: searchParams.get("sort") ?? undefined,
    },
    user?.id
  );
  return NextResponse.json({ listings: items });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "seller" && user.role !== "admin" && user.sellerPlan === "none") {
    return NextResponse.json({ error: "Activate a seller plan first to publish listings." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid listing" }, { status: 400 });
    }

    const [category] = await db
      .select()
      .from(categories)
      .where(and(
        eq(categories.slug, parsed.data.category),
        eq(categories.isActive, true),
        isNull(categories.deletedAt)
      ))
      .limit(1);
    if (!category) {
      return NextResponse.json({ error: "Choose an active marketplace category." }, { status: 400 });
    }
    if (category.slug === "social-media-accounts") {
      return NextResponse.json(
        { error: "Social media account transfers are not supported. Publish a social media service listing instead." },
        { status: 400 },
      );
    }

    const attributeResult = await validateCategoryAttributeValues(
      category.id,
      parsed.data.attributes ?? {}
    );
    if (attributeResult.error) {
      return NextResponse.json({ error: attributeResult.error }, { status: 400 });
    }

    const baseSlug = slugify(parsed.data.title) || "listing";
    const existing = await db.select({ id: listings.id }).from(listings).where(eq(listings.slug, baseSlug)).limit(1);
    const slug = existing.length > 0 ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}` : baseSlug;

    const created = await db.transaction(async (tx) => {
      const [listing] = await tx
        .insert(listings)
        .values({
          slug,
          sellerId: user.id,
          createdByAdminId: user.role === "admin" ? user.id : null,
          categoryId: category.id,
          category: category.slug,
          categoryLabel: category.name,
          title: parsed.data.title,
          summary: parsed.data.summary,
          description: parsed.data.description,
          previewUrl: parsed.data.previewUrl ?? null,
          priceCents: parsed.data.priceCents,
          compareAtCents: parsed.data.compareAtCents ?? null,
          unitLabel: parsed.data.unitLabel ?? "",
          platform: parsed.data.attributes?.platform?.trim() || null,
          imageUrl: category.imageUrl ?? "/images/hero-social.jpg",
          badge: parsed.data.badge || null,
          isInstant: Boolean(parsed.data.isInstant),
          fulfillmentMode: parsed.data.isInstant ? "instant_stock" : "manual",
          isFeatured: user.sellerPlan === "business",
          deliveryEstimate: parsed.data.deliveryEstimate,
          stock: parsed.data.stock ?? null,
          highlights: parsed.data.highlights ?? ["Verified Greenland seller", "Escrow order protection"],
          status: "active",
          publishedAt: new Date(),
        })
        .returning();

      if (attributeResult.values.length > 0) {
        await tx.insert(listingAttributeValues).values(
          attributeResult.values.map((attribute) => ({
            ...attribute,
            listingId: listing.id,
          }))
        );
      }
      await tx
        .update(categories)
        .set({ productsCount: sql`${categories.productsCount} + 1`, updatedAt: new Date() })
        .where(eq(categories.id, category.id));

      return listing;
    });

    return NextResponse.json({ listing: created }, { status: 201 });
  } catch (err) {
    console.error("Create listing error:", err);
    return NextResponse.json({ error: "Could not create listing." }, { status: 500 });
  }
}
