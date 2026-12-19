"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  CodeXml,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import clsx from "clsx";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHero } from "@/components/dashboard/page-hero";
import type { ListingCardData } from "@/components/marketplace/listing-card";
import { formatMoney } from "@/lib/format";
import { useWebsiteActivities } from "./use-website-activities";
import { WebsiteActivityList } from "./website-activity-list";

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Most popular" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

export default function WebsitesHubPage() {
  const [tab, setTab] = useState<"packages" | "projects">("packages");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("featured");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [instantOnly, setInstantOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [listings, setListings] = useState<ListingCardData[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [listingError, setListingError] = useState<string | null>(null);
  const { activities, activitiesLoading, activityError, isAdmin } = useWebsiteActivities();
  const activeFilters = [
    instantOnly ? { label: "Instant delivery", clear: () => setInstantOnly(false) } : null,
    inStockOnly ? { label: "In stock", clear: () => setInStockOnly(false) } : null,
    minPrice || maxPrice
      ? {
          label: `Price: ${minPrice || "0"} – ${maxPrice || "∞"}`,
          clear: () => {
            setMinPrice("");
            setMaxPrice("");
          },
        }
      : null,
  ].filter((filter): filter is { label: string; clear: () => void } => filter !== null);
  const activeFilterCount = activeFilters.length;
  const hasActiveFilters = Boolean(query.trim()) || activeFilterCount > 0;
  const clearFilters = () => {
    setQuery("");
    setInstantOnly(false);
    setInStockOnly(false);
    setMinPrice("");
    setMaxPrice("");
    setSort("featured");
  };

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setListingsLoading(true);
      try {
        const params = new URLSearchParams({ category: "website-templates", sort });
        if (query.trim()) params.set("q", query.trim());
        if (instantOnly) params.set("instant", "true");
        if (inStockOnly) params.set("inStock", "true");
        if (minPrice.trim()) params.set("minPrice", minPrice.trim());
        if (maxPrice.trim()) params.set("maxPrice", maxPrice.trim());
        const response = await fetch(`/api/listings?${params}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Could not load website templates.");
        setListings(data.listings);
        setListingError(null);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setListingError(error instanceof Error ? error.message : "Could not load website templates.");
      } finally {
        if (!controller.signal.aborted) setListingsLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, sort, instantOnly, inStockOnly, minPrice, maxPrice]);

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Greenland Studio"
        icon="panels-top-left"
        title="Websites & projects"
        description="Browse ready-made website templates and place a protected marketplace order. Need a custom build? Request one separately."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/websites/request"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-xs font-extrabold text-primary-deep hover:bg-white/90"
            >
              <CodeXml className="size-4" /> Request custom build
            </Link>
          </div>
        }
      />

      <nav className="flex gap-1 border-b border-line">
        {(["packages", "projects"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={clsx(
              "-mb-px inline-flex min-h-11 items-center border-b-2 px-4 text-xs font-extrabold cursor-pointer",
              tab === item ? "border-primary text-primary" : "border-transparent text-muted hover:text-txt"
            )}
          >
            {item === "packages"
              ? "Ready-made templates"
              : `My projects${activitiesLoading ? "" : ` (${activities.length})`}`}
          </button>
        ))}
      </nav>

      {tab === "packages" ? (
        <section className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-soft sm:flex-row sm:items-center">
            <label className="relative block w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                maxLength={120}
                placeholder="Search website templates..."
                aria-label="Search website templates"
                className="h-11 w-full rounded-xl border border-line bg-surface-2 pl-10 pr-4 text-base text-txt outline-none focus:border-primary sm:text-sm"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <button
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="website-template-filters"
                onClick={() => setFiltersOpen((open) => !open)}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3.5 text-xs font-bold text-txt transition hover:border-primary"
              >
                <SlidersHorizontal className="size-3.5" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-extrabold text-primary-foreground">
                    {activeFilterCount}
                  </span>
                )}
              </button>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                aria-label="Order website templates"
                className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-3 text-base font-bold text-txt outline-none focus:border-primary sm:min-w-48 sm:flex-none sm:text-sm"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          </div>

          {filtersOpen && (
            <div
              id="website-template-filters"
              className="grid gap-4 rounded-2xl border border-line bg-surface p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-3"
            >
              <fieldset className="space-y-3">
                <legend className="mb-2 text-xs font-extrabold uppercase tracking-wider text-muted">
                  Availability
                </legend>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold text-txt">
                  <input
                    type="checkbox"
                    checked={instantOnly}
                    onChange={(event) => setInstantOnly(event.target.checked)}
                    className="size-4 accent-primary"
                  />
                  Instant delivery only
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold text-txt">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(event) => setInStockOnly(event.target.checked)}
                    className="size-4 accent-primary"
                  />
                  In stock only
                </label>
              </fieldset>
              <fieldset>
                <legend className="mb-2 text-xs font-extrabold uppercase tracking-wider text-muted">
                  Price range
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={minPrice}
                    onChange={(event) => setMinPrice(event.target.value)}
                    placeholder="Min"
                    aria-label="Minimum website template price"
                    className="h-10 min-w-0 rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={maxPrice}
                    onChange={(event) => setMaxPrice(event.target.value)}
                    placeholder="Max"
                    aria-label="Maximum website template price"
                    className="h-10 min-w-0 rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold outline-none focus:border-primary"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-muted">Prices are in USD.</p>
              </fieldset>
            </div>
          )}

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2" aria-label="Active website template filters">
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary-ink hover:bg-surface-2"
                >
                  “{query.trim()}” <X className="size-3.5" />
                  <span className="sr-only">Clear search</span>
                </button>
              )}
              {activeFilters.map((filter) => (
                <button
                  key={filter.label}
                  type="button"
                  onClick={filter.clear}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary-ink hover:bg-surface-2"
                >
                  {filter.label} <X className="size-3.5" />
                  <span className="sr-only">Remove filter</span>
                </button>
              ))}
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-extrabold text-muted underline underline-offset-4 hover:text-txt"
              >
                Clear all
              </button>
            </div>
          )}

          {listingError && (
            <p role="alert" className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger-ink">
              {listingError}
            </p>
          )}

          {listingsLoading && listings.length === 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-96 animate-pulse rounded-3xl bg-surface-2" />
              ))}
            </div>
          ) : listings.length === 0 && !listingError ? (
            <EmptyState
              variant="inline"
              icon={CodeXml}
              title="No website templates found"
              description={hasActiveFilters ? "Try a different search or clear some filters." : "New ready-made templates will appear here."}
            />
          ) : (
            <div className={clsx("grid gap-5 sm:grid-cols-2 lg:grid-cols-3", listingsLoading && "opacity-60")}>
              {listings.map((listing) => (
                <article key={listing.id} className="flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-soft transition duration-300 hover:-translate-y-1 hover:border-primary/60 hover:shadow-lift">
                  <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
                    <Image
                      src={listing.imageUrl}
                      alt={listing.title}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="size-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-primary px-2.5 py-1 text-[0.65rem] font-extrabold text-primary-foreground shadow-sm">
                      {listing.isFeatured ? "Featured" : listing.badge ?? "Ready-made"}
                    </span>
                    {listing.stock !== null && listing.stock <= 0 && (
                      <div className="absolute inset-0 grid place-items-center bg-background/70 backdrop-blur-sm">
                        <span className="rounded-full bg-surface px-4 py-1.5 text-xs font-extrabold text-txt">Sold out</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[0.68rem] font-bold text-muted">{listing.categoryLabel}</span>
                      <span className="inline-flex items-center gap-1 text-[0.7rem] text-muted">
                        <Clock3 className="size-3.5" /> {listing.deliveryEstimate}
                      </span>
                    </div>
                    <h2 className="mt-3 text-lg font-extrabold leading-snug text-txt">{listing.title}</h2>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">{listing.summary}</p>

                    {listing.highlights && listing.highlights.length > 0 && (
                      <ul className="mt-4 space-y-2 text-xs text-txt">
                        {listing.highlights.slice(0, 3).map((highlight) => (
                          <li key={highlight} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                            <span>{highlight}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
                      <div className="min-w-0">
                        <p className="text-xl font-extrabold text-txt tabular-nums">{formatMoney(listing.priceCents)}</p>
                      </div>
                      <Link
                        href={`/dashboard/websites/templates/${listing.slug}`}
                        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover"
                      >
                        View details & buy <ArrowUpRight className="size-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <WebsiteActivityList
          activities={activities}
          loading={activitiesLoading}
          error={activityError}
        />
      )}

    </div>
  );
}
