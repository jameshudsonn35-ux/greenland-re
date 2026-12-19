import { desc, eq } from "drizzle-orm";
import { Star } from "lucide-react";
import { db } from "@/db";
import { listings, reviews, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { EmptyState } from "@/components/dashboard/empty-state";

export const dynamic = "force-dynamic";

export default async function SellerReviewsPage() {
  const user = (await getCurrentUser())!;
  const rows = await db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      createdAt: reviews.createdAt,
      listingTitle: listings.title,
      authorName: users.name,
    })
    .from(reviews)
    .innerJoin(listings, eq(reviews.listingId, listings.id))
    .innerJoin(users, eq(reviews.authorId, users.id))
    .where(eq(listings.sellerId, user.id))
    .orderBy(desc(reviews.createdAt));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">Customer reviews</h1>
          <p className="mt-1 text-sm text-muted">Average rating {user.sellerRating.toFixed(1)} ★ across your storefront.</p>
        </div>
      </div>
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        {rows.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Star}
            title="No reviews yet"
            description="Verified buyer feedback will appear here after completed orders."
          />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="px-6 py-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-txt">{r.authorName}</p>
                    <p className="text-xs text-muted">{r.listingTitle} · {formatDate(r.createdAt)}</p>
                  </div>
                  <div className="flex gap-0.5 text-amber-400">
                    {Array.from({ length: 5 }).map((_, i) => <Star key={i} className={i < r.rating ? "size-4 fill-current" : "size-4 text-line"} />)}
                  </div>
                </div>
                <p className="mt-2 text-sm text-muted">{r.comment}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
