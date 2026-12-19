import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, favorites, listings, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { SavedClient } from "@/components/dashboard/saved-client";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const user = (await getCurrentUser())!;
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
    .from(favorites)
    .innerJoin(listings, eq(favorites.listingId, listings.id))
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(eq(favorites.userId, user.id));

  const items = rows.map((r) => ({
    id: r.listing.id,
    slug: r.listing.slug,
    title: r.listing.title,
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
    sellerName: r.sellerName ?? r.sellerUserName,
    sellerAvatarPicture: r.sellerAvatarPicture,
    sellerAvatarColor: r.sellerAvatarColor,
    sellerSlug: r.sellerSlug,
    sellerVerified: r.sellerVerified,
    isFavorited: true,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">Saved listings</h1>
        <p className="mt-1 text-sm text-muted">Revisit digital services and products you bookmarked.</p>
      </div>
      <SavedClient initialItems={items} currency={user.preferredCurrency} />
    </div>
  );
}
