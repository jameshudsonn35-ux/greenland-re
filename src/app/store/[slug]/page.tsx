import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { BadgeCheck, MapPin, ShieldCheck, Star } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { queryListings } from "@/lib/queries";
import { PublicShell } from "@/components/layout/public-shell";
import { ListingCard } from "@/components/marketplace/listing-card";
import { Avatar } from "@/components/ui/avatar";

export const dynamic = "force-dynamic";

export default async function SellerStorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const viewer = await getCurrentUser();

  const [seller] = await db.select().from(users).where(eq(users.storeSlug, slug)).limit(1);
  if (!seller) notFound();

  const items = await queryListings({ sellerId: seller.id }, viewer?.id);
  const displayName = seller.storeName ?? seller.name;

  return (
    <PublicShell>
      <div className="mx-auto max-w-[1280px] space-y-8">
        <section className="relative isolate overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-10">
          <div className="bg-glow pointer-events-none absolute inset-0" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
            <Avatar name={displayName} avatarPicture={seller.avatarPicture} avatarColor={seller.avatarColor} size="xl" className="rounded-3xl shadow-lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">
                  {displayName}
                </h1>
                {seller.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-extrabold text-primary-ink">
                    <BadgeCheck className="size-3.5" /> Verified seller
                  </span>
                )}
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                {seller.bio || "Verified Greenland merchant."}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-semibold text-muted">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" /> {seller.country}
                </span>
                <span className="inline-flex items-center gap-1 text-txt">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" />
                  {seller.sellerRating.toFixed(1)} rating
                </span>
                <span>{seller.sellerSalesCount.toLocaleString("en-US")} sales</span>
                <span className="inline-flex items-center gap-1 text-primary">
                  <ShieldCheck className="size-3.5" /> Escrow protected
                </span>
              </div>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-extrabold tracking-tight text-txt">
            Active listings ({items.length})
          </h2>
          {items.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-line bg-surface p-10 text-center text-sm text-muted">
              No active listings yet.
            </p>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((item) => (
                <ListingCard
                  key={item.id}
                  listing={item}
                  currency={viewer?.preferredCurrency ?? "USD"}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </PublicShell>
  );
}
