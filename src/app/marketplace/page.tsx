import { Suspense } from "react";
import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { DashboardShellLayout } from "@/components/dashboard/dashboard-shell-layout";
import { MarketplaceBrowser } from "@/components/marketplace/marketplace-browser";
import { getCurrentUser } from "@/lib/auth";
import { queryListings } from "@/lib/queries";
import { getActiveMarketplaceCategories, getActiveMarketplacePlatforms } from "@/lib/categories";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace",
  description: "Browse verified digital accounts, subscriptions, gaming, software, downloads and services on Greenland.",
};

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    q?: string;
    instant?: string;
    inStock?: string;
    platform?: string;
    minPrice?: string;
    maxPrice?: string;
    sort?: string;
  }>;
}) {
  const sp = await searchParams;
  const [user, categories, platforms] = await Promise.all([
    getCurrentUser(),
    getActiveMarketplaceCategories(),
    getActiveMarketplacePlatforms(),
  ]);
  const activeCategory = categories.find((category) => category.slug === sp.category);
  const priceInCents = (value?: string) => {
    if (!value || !/^\d{1,5}(?:\.\d{1,2})?$/.test(value)) return undefined;
    return Math.round(Number(value) * 100);
  };
  const initialListings = await queryListings(
    {
      category: activeCategory?.slug,
      q: sp.q,
      instant: sp.instant === "true",
      inStock: sp.inStock === "true",
      platform: sp.platform,
      minPriceCents: priceInCents(sp.minPrice),
      maxPriceCents: priceInCents(sp.maxPrice),
      sort: sp.sort,
    },
    user?.id
  );

  const content = (
    <div className="space-y-7">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface-2" />}>
        <MarketplaceBrowser
          key={JSON.stringify(sp)}
          initialListings={initialListings}
          categories={categories.map(({ id, parentId, slug, name, description, icon, imageUrl, bannerImage, listingCount }) => ({
            id,
            parentId,
            slug,
            name,
            description,
            icon,
            imageUrl,
            bannerImage,
            listingCount,
          }))}
          platforms={platforms}
          currency={user?.preferredCurrency ?? "USD"}
        />
      </Suspense>
    </div>
  );

  if (user) {
    return <DashboardShellLayout user={user}>{content}</DashboardShellLayout>;
  }

  return <PublicShell>{content}</PublicShell>;
}
