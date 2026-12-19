import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { ArrowLeft, ArrowUpRight, CheckCircle2, Clock3, Zap } from "lucide-react";
import { db } from "@/db";
import {
  categories,
  categoryAttributes,
  listingAttributeValues,
  listings,
} from "@/db/schema";
import { PurchasePanel } from "@/components/marketplace/purchase-panel";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function getSafePreviewUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export default async function WebsiteTemplatePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/dashboard/websites/templates/${slug}`)}`);

  const [row] = await db
    .select({
      listing: listings,
      categoryLabel: categories.name,
    })
    .from(listings)
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .where(and(
      eq(listings.slug, slug),
      eq(listings.category, "website-templates"),
      eq(listings.status, "active"),
      isNull(listings.deletedAt),
      eq(categories.slug, "website-templates"),
      eq(categories.isActive, true),
      isNull(categories.deletedAt),
    ))
    .limit(1);

  if (!row) notFound();

  const { listing, categoryLabel } = row;
  const attributes = await db
    .select({
      label: categoryAttributes.label,
      value: listingAttributeValues.value,
      isVisibleToBuyer: categoryAttributes.isVisibleToBuyer,
    })
    .from(listingAttributeValues)
    .innerJoin(
      categoryAttributes,
      eq(listingAttributeValues.categoryAttributeId, categoryAttributes.id),
    )
    .where(eq(listingAttributeValues.listingId, listing.id))
    .orderBy(categoryAttributes.sortOrder);
  const buyerAttributes = attributes.filter(
    (attribute) => attribute.isVisibleToBuyer && attribute.value !== null,
  );
  const previewUrl = getSafePreviewUrl(listing.previewUrl);

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <Link
        href="/dashboard/websites"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-muted transition hover:text-primary"
      >
        <ArrowLeft className="size-3.5" /> All websites
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-5">
          <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
            <div className="relative aspect-[16/9] overflow-hidden bg-surface-2">
              <img src={listing.imageUrl} alt={listing.title} className="size-full object-cover" />
              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-primary px-3 py-1 text-xs font-extrabold text-primary-foreground">
                  {listing.isFeatured ? "Featured" : listing.badge ?? "Ready-made"}
                </span>
                {listing.isInstant && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface/90 px-3 py-1 text-xs font-extrabold text-success-ink backdrop-blur">
                    <Zap className="size-3.5 fill-current" /> Instant delivery
                  </span>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
            <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold text-muted">
              {categoryLabel}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">
              {listing.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">{listing.summary}</p>

            <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-5 text-xs font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="size-4 text-primary" /> {listing.deliveryEstimate}
              </span>
              {listing.salesCount > 0 && (
                <span>{listing.salesCount.toLocaleString("en-US")} purchased</span>
              )}
            </div>

            <div className="mt-6">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-txt">
                About this website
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
              <section className="mt-6 border-t border-line pt-5">
                <h2 className="mb-3 text-sm font-extrabold text-txt">What is included</h2>
                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {listing.highlights.map((highlight) => (
                    <li
                      key={highlight}
                      className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-xs font-bold text-txt"
                    >
                      <CheckCircle2 className="size-4 shrink-0 text-primary" />
                      {highlight}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {listing.terms && (
              <section className="mt-6 rounded-2xl border border-primary/20 bg-primary-soft/40 p-4">
                <h2 className="text-sm font-extrabold text-txt">Before you buy</h2>
                <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-muted">
                  {listing.terms}
                </p>
              </section>
            )}
          </section>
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
          isOwner={listing.sellerId === user.id}
          user={{
            balanceCents: user.wallet.balanceCents,
            currency: user.preferredCurrency,
          }}
        />
      </div>
    </div>
  );
}
