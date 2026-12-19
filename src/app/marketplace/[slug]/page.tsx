import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ArrowUpRight, BadgeCheck, CheckCircle2, Clock, Star, Store, Zap } from "lucide-react";
import { db } from "@/db";
import { categories, categoryAttributes, listings, listingAttributeValues, reviews, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { PublicShell } from "@/components/layout/public-shell";
import { DashboardShellLayout } from "@/components/dashboard/dashboard-shell-layout";
import { PurchasePanel } from "@/components/marketplace/purchase-panel";
import { ListingCard } from "@/components/marketplace/listing-card";
import { Avatar } from "@/components/ui/avatar";
import { queryListings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();

  const rows = await db
    .select({
      listing: listings,
      seller: users,
      categorySlug: categories.slug,
      categoryLabel: categories.name,
    })
    .from(listings)
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .innerJoin(users, eq(listings.sellerId, users.id))
    .where(eq(listings.slug, slug))
    .limit(1);

  if (rows.length === 0) notFound();
  const { listing, seller, categorySlug, categoryLabel } = rows[0];
  const previewUrl = (() => {
    if (!listing.previewUrl) return null;
    try {
      const url = new URL(listing.previewUrl);
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
    } catch {
      return null;
    }
  })();
  const purchaseDisabledReason =
    listing.category === "social-media-accounts"
      ? "Social media account transfers aren’t supported. Choose a social media service listing instead."
      : undefined;

  const [listingReviews, listingAttributes] = await Promise.all([
    db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      createdAt: reviews.createdAt,
      authorName: users.name,
      authorColor: users.avatarColor,
      authorPicture: users.avatarPicture,
    })
    .from(reviews)
    .innerJoin(users, eq(reviews.authorId, users.id))
    .where(eq(reviews.listingId, listing.id))
    .orderBy(desc(reviews.createdAt))
    .limit(10),
    db
      .select({
        label: categoryAttributes.label,
        value: listingAttributeValues.value,
        isVisibleToBuyer: categoryAttributes.isVisibleToBuyer,
        sortOrder: categoryAttributes.sortOrder,
      })
      .from(listingAttributeValues)
      .innerJoin(categoryAttributes, eq(listingAttributeValues.categoryAttributeId, categoryAttributes.id))
      .where(eq(listingAttributeValues.listingId, listing.id))
      .orderBy(categoryAttributes.sortOrder),
  ]);
  const buyerAttributes = listingAttributes.filter(
    (attribute) => attribute.isVisibleToBuyer && attribute.value !== null
  );

  const related = (await queryListings({ category: categorySlug, limit: 5 }, user?.id))
    .filter((r) => r.id !== listing.id)
    .slice(0, 4);

  const sellerDisplay = seller.storeName ?? seller.name;

  const content = (
    <div className="mx-auto max-w-[1280px] space-y-8">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
            <li>
              <Link href="/" className="hover:text-primary">Home</Link>
            </li>
            <li>/</li>
            <li>
              <Link href="/marketplace" className="hover:text-primary">Marketplace</Link>
            </li>
            <li>/</li>
            <li>
              <Link href={`/marketplace?category=${categorySlug}`} className="hover:text-primary">
                {categoryLabel}
              </Link>
            </li>
            <li>/</li>
            <li className="truncate text-txt">{listing.title}</li>
          </ol>
        </nav>

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
          <div className="min-w-0 space-y-6">
            {/* Hero image */}
            <div className="relative aspect-[16/9] overflow-hidden rounded-3xl border border-line bg-surface-2 shadow-soft">
              <img
                src={listing.imageUrl}
                alt={listing.title}
                className="size-full object-cover"
              />
              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                {listing.badge && (
                  <span className="rounded-full bg-primary px-3 py-1 text-xs font-extrabold text-primary-foreground">
                    {listing.badge}
                  </span>
                )}
                {listing.isInstant && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface/90 px-3 py-1 text-xs font-extrabold text-success-ink backdrop-blur">
                    <Zap className="size-3.5 fill-current" /> Instant delivery
                  </span>
                )}
              </div>
            </div>

            {/* Title & meta */}
            <div className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
              <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold text-muted">
                {categoryLabel}
              </span>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">
                {listing.title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
                {listing.summary}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-5 text-xs font-semibold text-muted">
                <span className="inline-flex items-center gap-1.5 text-txt">
                  <Star className="size-4 fill-amber-400 text-amber-400" />
                  <b>{listing.rating.toFixed(1)}</b> ({listing.reviewCount} reviews)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4 text-primary" />
                  {listing.deliveryEstimate}
                </span>
                <span>{listing.salesCount.toLocaleString("en-US")} sold</span>
              </div>

              <div className="mt-6">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-txt">
                  About this listing
                </h2>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-muted">
                  {listing.description}
                </p>
                {previewUrl && (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-primary/25 bg-primary-soft/50 px-4 py-2 text-xs font-extrabold text-primary transition hover:border-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    Live preview <ArrowUpRight className="size-4" />
                  </a>
                )}
                {buyerAttributes.length > 0 && (
                  <dl className="mt-5 grid gap-3 border-t border-line pt-5 sm:grid-cols-2">
                    {buyerAttributes.map((attribute) => (
                      <div key={attribute.label}>
                        <dt className="text-[11px] font-bold text-muted">{attribute.label}</dt>
                        <dd className="mt-0.5 text-sm font-semibold text-txt">{attribute.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>

              {listing.highlights.length > 0 && (
                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {listing.highlights.map((h) => (
                    <div
                      key={h}
                      className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-xs font-bold text-txt"
                    >
                      <CheckCircle2 className="size-4 shrink-0 text-primary" />
                      {h}
                    </div>
                  ))}
                </div>
              )}
              {listing.terms && (
                <section className="mt-6 rounded-2xl border border-primary/20 bg-primary-soft/40 p-4">
                  <h2 className="text-sm font-extrabold text-txt">Before you buy</h2>
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-muted">
                    {listing.terms}
                  </p>
                </section>
              )}
            </div>

            {/* Seller card */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
              <div className="flex items-center gap-3.5">
                <Avatar name={sellerDisplay} avatarPicture={seller.avatarPicture} avatarColor={seller.avatarColor} size="lg" className="rounded-2xl" />
                <div>
                  <div className="flex items-center gap-1.5 text-base font-extrabold text-txt">
                    {sellerDisplay}
                    {seller.isVerified && <BadgeCheck className="size-4 text-primary" />}
                  </div>
                  <p className="text-xs text-muted">
                    {seller.country} · {seller.sellerSalesCount.toLocaleString("en-US")} completed sales ·{" "}
                    {seller.sellerRating.toFixed(1)} ★
                  </p>
                </div>
              </div>
              {seller.storeSlug && (
                <Link
                  href={`/store/${seller.storeSlug}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 py-2 text-xs font-bold text-txt transition hover:border-primary hover:text-primary"
                >
                  <Store className="size-3.5" />
                  Visit storefront
                </Link>
              )}
            </div>

            {/* Reviews */}
            <div className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
              <h2 className="text-lg font-extrabold text-txt">
                Verified buyer reviews ({listingReviews.length})
              </h2>
              {listingReviews.length === 0 ? (
                <p className="mt-3 text-sm text-muted">
                  No written reviews yet. Complete an order to leave the first verified review.
                </p>
              ) : (
                <ul className="mt-5 divide-y divide-line">
                  {listingReviews.map((rev) => (
                    <li key={rev.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={rev.authorName} avatarPicture={rev.authorPicture} avatarColor={rev.authorColor} size="sm" />
                          <div>
                            <p className="text-xs font-extrabold text-txt">{rev.authorName}</p>
                            <p className="text-[11px] text-muted">{formatDate(rev.createdAt)}</p>
                          </div>
                        </div>
                        <div className="flex gap-0.5 text-amber-400">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={i < rev.rating ? "size-3.5 fill-current" : "size-3.5 text-line"}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-muted">{rev.comment}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <PurchasePanel
            listingId={listing.id}
            listingSlug={listing.slug}
            priceCents={listing.priceCents}
            compareAtCents={listing.compareAtCents}
            unitLabel={listing.unitLabel}
            stock={listing.stock}
            minQuantity={listing.minQuantity}
            maxQuantity={listing.maxQuantity}
            deliveryEstimate={listing.deliveryEstimate}
            isOwner={user?.id === listing.sellerId}
            purchaseDisabledReason={purchaseDisabledReason}
            user={
              user
                ? {
                    balanceCents: user.wallet.balanceCents,
                    currency: user.preferredCurrency,
                  }
                : null
            }
          />
        </div>

        {related.length > 0 && (
          <section className="pt-4">
            <h2 className="text-xl font-extrabold tracking-tight text-txt">
              More in {categoryLabel}
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => (
                <ListingCard
                  key={item.id}
                  listing={item}
                  currency={user?.preferredCurrency ?? "USD"}
                />
              ))}
            </div>
          </section>
        )}
    </div>
  );

  return user
    ? <DashboardShellLayout user={user}>{content}</DashboardShellLayout>
    : <PublicShell>{content}</PublicShell>;
}
