import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, favorites, listings, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select({
      listing: listings,
      categorySlug: categories.slug,
      categoryLabel: categories.name,
      sellerName: users.storeName,
      sellerUserName: users.name,
      sellerSlug: users.storeSlug,
      sellerVerified: users.isVerified,
    })
    .from(favorites)
    .innerJoin(listings, eq(favorites.listingId, listings.id))
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(eq(favorites.userId, user.id));

  return NextResponse.json({
    listings: rows.map((r) => ({
      ...r.listing,
      category: r.categorySlug,
      categoryLabel: r.categoryLabel,
      sellerName: r.sellerName ?? r.sellerUserName,
      sellerSlug: r.sellerSlug,
      sellerVerified: r.sellerVerified,
      isFavorited: true,
    })),
  });
}

const toggleSchema = z.object({
  listingId: z.string().uuid(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid listingId" }, { status: 400 });
  }

  const existing = await db
    .select({ id: favorites.id })
    .from(favorites)
    .where(and(eq(favorites.userId, user.id), eq(favorites.listingId, parsed.data.listingId)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(favorites).where(eq(favorites.id, existing[0].id));
    return NextResponse.json({ favorited: false });
  }

  await db.insert(favorites).values({
    userId: user.id,
    listingId: parsed.data.listingId,
  });
  return NextResponse.json({ favorited: true });
}
