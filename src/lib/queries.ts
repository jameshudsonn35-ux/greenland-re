import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, lte, notInArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, favorites, listings, orders, users } from "@/db/schema";
import type { ListingCardData } from "@/components/marketplace/listing-card";

export interface ListingFilter {
  category?: string;
  q?: string;
  instant?: boolean;
  inStock?: boolean;
  platform?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  sort?: string;
  featuredOnly?: boolean;
  sellerId?: string;
  limit?: number;
}

export async function queryListings(
  filter: ListingFilter = {},
  userId?: string | null
): Promise<ListingCardData[]> {
  try {
    const conditions = [
      eq(listings.status, "active"),
      eq(categories.isActive, true),
      isNull(categories.deletedAt),
    ];

    if (filter.category && filter.category !== "all") {
      const [selectedCategory] = await db
        .select({ id: categories.id, parentId: categories.parentId })
        .from(categories)
        .where(and(
          eq(categories.slug, filter.category),
          eq(categories.isActive, true),
          isNull(categories.deletedAt)
        ))
        .limit(1);
      if (!selectedCategory) return [];
      const descendants = selectedCategory.parentId === null
        ? await db
            .select({ id: categories.id })
            .from(categories)
            .where(and(
              eq(categories.parentId, selectedCategory.id),
              eq(categories.isActive, true),
              isNull(categories.deletedAt)
            ))
        : [];
      conditions.push(inArray(listings.categoryId, [selectedCategory.id, ...descendants.map((item) => item.id)]));
    }
    if (filter.instant) {
      conditions.push(eq(listings.isInstant, true));
    }
    if (filter.inStock) {
      conditions.push(or(isNull(listings.stock), gt(listings.stock, 0))!);
    }
    if (filter.platform) {
      conditions.push(eq(listings.platform, filter.platform));
    }
    if (filter.minPriceCents !== undefined) {
      conditions.push(gte(listings.priceCents, filter.minPriceCents));
    }
    if (filter.maxPriceCents !== undefined) {
      conditions.push(lte(listings.priceCents, filter.maxPriceCents));
    }
    if (filter.featuredOnly) {
      conditions.push(eq(listings.isFeatured, true));
    }
    if (filter.sellerId) {
      conditions.push(eq(listings.sellerId, filter.sellerId));
    }
    if (filter.q && filter.q.trim()) {
      const pattern = `%${filter.q.trim()}%`;
      conditions.push(
        or(
          ilike(listings.title, pattern),
          ilike(listings.summary, pattern),
          ilike(categories.name, pattern)
        )!
      );
    }

    let orderBy: SQL<unknown>[];
    switch (filter.sort) {
      case "featured":
        orderBy = [desc(listings.isFeatured), desc(listings.salesCount)];
        break;
      case "price-asc":
      case "low":
        orderBy = [asc(listings.priceCents)];
        break;
      case "price-desc":
      case "high":
        orderBy = [desc(listings.priceCents)];
        break;
      case "rating":
        orderBy = [desc(listings.rating)];
        break;
      case "newest":
      case "new":
        orderBy = [desc(listings.createdAt)];
        break;
      default:
        orderBy = [desc(listings.salesCount)];
    }

    const rows = await db
      .select({
        listing: listings,
        category: categories.slug,
        categoryLabel: categories.name,
        sellerName: users.storeName,
        sellerUserName: users.name,
        sellerAvatarPicture: users.avatarPicture,
        sellerAvatarColor: users.avatarColor,
        sellerSlug: users.storeSlug,
        sellerVerified: users.isVerified,
      })
      .from(listings)
      .innerJoin(categories, eq(listings.categoryId, categories.id))
      .innerJoin(users, eq(listings.sellerId, users.id))
      .where(and(...conditions))
      .orderBy(...orderBy)
      .limit(filter.limit ?? 60);

    let favSet = new Set<string>();
    if (userId) {
      const favRows = await db
        .select({ listingId: favorites.listingId })
        .from(favorites)
        .where(eq(favorites.userId, userId));
      favSet = new Set(favRows.map((f) => f.listingId));
    }

    return rows.map((r) => ({
      id: r.listing.id,
      slug: r.listing.slug,
      title: r.listing.title,
      summary: r.listing.summary,
      category: r.category,
      categoryLabel: r.categoryLabel,
      priceCents: r.listing.priceCents,
      compareAtCents: r.listing.compareAtCents,
      unitLabel: r.listing.unitLabel,
      imageUrl: r.listing.imageUrl,
      badge: r.listing.badge,
      isInstant: r.listing.isInstant,
      deliveryEstimate: r.listing.deliveryEstimate,
      stock: r.listing.stock,
      salesCount: r.listing.salesCount,
      rating: r.listing.rating,
      reviewCount: r.listing.reviewCount,
      highlights: r.listing.highlights,
      isFeatured: r.listing.isFeatured,
      sellerName: r.sellerName ?? r.sellerUserName,
      sellerAvatarPicture: r.sellerAvatarPicture,
      sellerAvatarColor: r.sellerAvatarColor,
      sellerSlug: r.sellerSlug,
      sellerVerified: r.sellerVerified,
      isFavorited: favSet.has(r.listing.id),
    }));
  } catch {
    return [];
  }
}

export async function queryRecommendations(userId: string, limit = 3): Promise<ListingCardData[]> {
  const [savedActivity, orderActivity] = await Promise.all([
    db
      .select({
        listingId: listings.id,
        category: categories.slug,
        sellerId: listings.sellerId,
      })
      .from(favorites)
      .innerJoin(listings, eq(favorites.listingId, listings.id))
      .innerJoin(categories, eq(listings.categoryId, categories.id))
      .where(eq(favorites.userId, userId)),
    db
      .select({
        listingId: listings.id,
        category: categories.slug,
        sellerId: listings.sellerId,
      })
      .from(orders)
      .innerJoin(listings, eq(orders.listingId, listings.id))
      .innerJoin(categories, eq(listings.categoryId, categories.id))
      .where(eq(orders.buyerId, userId))
      .orderBy(desc(orders.createdAt))
      .limit(30),
  ]);

  const excludedIds = [...new Set([
    ...savedActivity.map((item) => item.listingId),
    ...orderActivity.map((item) => item.listingId),
  ])];
  const conditions = [
    eq(listings.status, "active"),
    eq(categories.isActive, true),
    isNull(categories.deletedAt),
  ];
  if (excludedIds.length > 0) {
    conditions.push(notInArray(listings.id, excludedIds));
  }

  const candidates = await db
    .select({
      listing: listings,
      category: categories.slug,
      categoryLabel: categories.name,
      sellerName: users.storeName,
      sellerUserName: users.name,
      sellerSlug: users.storeSlug,
      sellerVerified: users.isVerified,
    })
    .from(listings)
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(and(...conditions))
    .orderBy(desc(listings.salesCount), desc(listings.isFeatured), desc(listings.rating))
    .limit(60);

  const categoryScores = new Map<string, number>();
  const sellerScores = new Map<string, number>();
  const addScore = (scores: Map<string, number>, key: string, value: number) => {
    scores.set(key, (scores.get(key) ?? 0) + value);
  };

  for (const item of orderActivity) {
    addScore(categoryScores, item.category, 3);
    addScore(sellerScores, item.sellerId, 1);
  }
  for (const item of savedActivity) {
    addScore(categoryScores, item.category, 5);
    addScore(sellerScores, item.sellerId, 2);
  }

  candidates.sort((a, b) => {
    const score = (item: (typeof candidates)[number]) =>
      (categoryScores.get(item.category) ?? 0) * 4 +
      (sellerScores.get(item.listing.sellerId) ?? 0) * 2;
    return (
      score(b) - score(a) ||
      b.listing.salesCount - a.listing.salesCount ||
      b.listing.rating - a.listing.rating
    );
  });

  return candidates.slice(0, limit).map((row) => ({
    id: row.listing.id,
    slug: row.listing.slug,
    title: row.listing.title,
    category: row.category,
    categoryLabel: row.categoryLabel,
    priceCents: row.listing.priceCents,
    compareAtCents: row.listing.compareAtCents,
    unitLabel: row.listing.unitLabel,
    imageUrl: row.listing.imageUrl,
    badge: row.listing.badge,
    isInstant: row.listing.isInstant,
    deliveryEstimate: row.listing.deliveryEstimate,
    stock: row.listing.stock,
    salesCount: row.listing.salesCount,
    rating: row.listing.rating,
    reviewCount: row.listing.reviewCount,
    sellerName: row.sellerName ?? row.sellerUserName,
    sellerSlug: row.sellerSlug,
    sellerVerified: row.sellerVerified,
    isFavorited: false,
  }));
}

export async function getPlatformStats() {
  try {
    const [listingAgg] = await db
      .select({
        count: sql<number>`count(*)::int`,
        sales: sql<number>`coalesce(sum(${listings.salesCount}), 0)::int`,
      })
      .from(listings)
      .where(eq(listings.status, "active"));

    const [sellerAgg] = await db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(users)
      .where(or(eq(users.role, "seller"), eq(users.role, "admin")));

    return {
      listingCount: listingAgg?.count ?? 18,
      sellerCount: sellerAgg?.count ?? 4,
      totalSales: listingAgg?.sales ?? 7900,
    };
  } catch {
    return { listingCount: 18, sellerCount: 4, totalSales: 7900 };
  }
}
