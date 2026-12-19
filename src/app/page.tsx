import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { PulseStrip } from "@/components/home/pulse-strip";
import { FeaturesSection } from "@/components/home/features-section";
import { ServicesBento } from "@/components/home/services-bento";
import { ActionsStage } from "@/components/home/actions-stage";
import { HowItWorks } from "@/components/home/how-it-works";
import { ListingCard } from "@/components/marketplace/listing-card";
import { getCurrentUser } from "@/lib/auth";
import { getPlatformStats, queryListings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  const [stats, featured] = await Promise.all([
    getPlatformStats(),
    queryListings({ featuredOnly: true, limit: 4 }, user?.id),
  ]);

  return (
    <PublicShell>
      <HeroCarousel />
      <PulseStrip
        listingCount={stats.listingCount}
        sellerCount={stats.sellerCount}
        totalSales={stats.totalSales}
      />
      <FeaturesSection />
      <ServicesBento />
      <ActionsStage />

      {/* Unique addition: Live Featured Marketplace showcase backed by PostgreSQL */}
      {featured.length > 0 && (
        <section
          aria-labelledby="featured-listings-title"
          className="mt-10 rounded-3xl border border-line bg-surface px-5 py-10 shadow-soft sm:px-10 sm:py-14 lg:px-14"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.16em] text-primary">
                Trending now
              </p>
              <h2
                id="featured-listings-title"
                className="text-2xl font-extrabold leading-tight tracking-tight text-txt sm:text-3xl lg:text-4xl"
              >
                Featured from verified sellers
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
                Live offers with instant delivery, transparent ratings and escrow order protection.
              </p>
            </div>
            <Link
              href="/marketplace"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-sm font-bold text-txt transition hover:border-primary hover:text-primary"
            >
              Browse marketplace
              <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {featured.map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                currency={user?.preferredCurrency ?? "USD"}
              />
            ))}
          </div>
        </section>
      )}

      <HowItWorks />
    </PublicShell>
  );
}
