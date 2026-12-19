"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Search, ShieldCheck, SlidersHorizontal, Store, X } from "lucide-react";
import clsx from "clsx";
import { ListingCard, type ListingCardData } from "./listing-card";
import type { MarketplaceCategory } from "@/lib/categories";

type CategoryFilterItem = Pick<
  MarketplaceCategory,
  "id" | "parentId" | "slug" | "name" | "description" | "icon" | "imageUrl" | "bannerImage" | "listingCount"
>;

type FilterFieldsProps = {
  idPrefix: string;
  categories: CategoryFilterItem[];
  platforms: string[];
  category: string;
  onCategoryChange: (value: string) => void;
  instantOnly: boolean;
  onInstantChange: (value: boolean) => void;
  inStockOnly: boolean;
  onInStockChange: (value: boolean) => void;
  platform: string;
  onPlatformChange: (value: string) => void;
  minPrice: string;
  onMinPriceChange: (value: string) => void;
  maxPrice: string;
  onMaxPriceChange: (value: string) => void;
};

function MarketplaceFilterFields({
  idPrefix,
  categories,
  platforms,
  category,
  onCategoryChange,
  instantOnly,
  onInstantChange,
  inStockOnly,
  onInStockChange,
  platform,
  onPlatformChange,
  minPrice,
  onMinPriceChange,
  maxPrice,
  onMaxPriceChange,
}: FilterFieldsProps) {
  const selected = categories.find((item) => item.slug === category);
  const selectedRoot = selected?.parentId === null
    ? selected
    : categories.find((item) => item.id === selected?.parentId);
  const children = selectedRoot
    ? categories.filter((item) => item.parentId === selectedRoot.id)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-muted">Category</h3>
        <ul className="space-y-0.5">
          <li>
            <button
              type="button"
              onClick={() => onCategoryChange("all")}
              className={clsx(
                "flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-bold",
                category === "all" ? "bg-primary-soft text-primary-ink" : "hover:bg-surface-2"
              )}
            >
              <span>All categories</span>
            </button>
          </li>
          {categories.filter((item) => item.parentId === null).map((root) => (
            <li key={root.id}>
              <button
                type="button"
                onClick={() => onCategoryChange(root.slug)}
                className={clsx(
                  "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-bold",
                  selectedRoot?.id === root.id ? "bg-primary-soft text-primary-ink" : "hover:bg-surface-2"
                )}
              >
                <span className="truncate">{root.name}</span>
                <span className="ml-2 shrink-0 text-xs text-muted">{root.listingCount}</span>
              </button>
              {selectedRoot?.id === root.id && children.length > 0 && (
                <ul className="mb-1 ml-3 space-y-0.5 border-l border-line pl-2">
                  {children.map((child) => (
                    <li key={child.id}>
                      <button
                        type="button"
                        onClick={() => onCategoryChange(child.slug)}
                        className={clsx(
                          "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold",
                          category === child.slug ? "bg-primary-soft text-primary-ink" : "hover:bg-surface-2"
                        )}
                      >
                        <span className="truncate">{child.name}</span>
                        <span className="ml-2 shrink-0 text-muted">{child.listingCount}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted">Availability</h3>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold">
          <input type="checkbox" checked={instantOnly} onChange={(event) => onInstantChange(event.target.checked)} className="size-4 accent-primary" />
          Instant delivery only
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold">
          <input type="checkbox" checked={inStockOnly} onChange={(event) => onInStockChange(event.target.checked)} className="size-4 accent-primary" />
          In stock only
        </label>
      </div>

      {platforms.length > 0 && (
        <div>
          <label htmlFor={`${idPrefix}-platform`} className="mb-3 block text-xs font-extrabold uppercase tracking-wider text-muted">
            Platform
          </label>
          <select
            id={`${idPrefix}-platform`}
            value={platform}
            onChange={(event) => onPlatformChange(event.target.value)}
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm font-bold outline-none focus:border-primary"
          >
            <option value="">Any platform</option>
            {platforms.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
      )}

      <div>
        <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-muted">Price</h3>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={minPrice}
            onChange={(event) => onMinPriceChange(event.target.value)}
            placeholder="Min"
            aria-label="Minimum price"
            className="h-11 min-w-0 rounded-xl border border-line bg-surface px-3 text-sm font-bold outline-none focus:border-primary"
          />
          <input
            type="text"
            inputMode="decimal"
            value={maxPrice}
            onChange={(event) => onMaxPriceChange(event.target.value)}
            placeholder="Max"
            aria-label="Maximum price"
            className="h-11 min-w-0 rounded-xl border border-line bg-surface px-3 text-sm font-bold outline-none focus:border-primary"
          />
        </div>
        <p className="mt-1.5 text-[11px] text-muted">Prices are in USD.</p>
      </div>
    </div>
  );
}

export function MarketplaceBrowser({
  initialListings,
  categories,
  platforms,
  currency,
}: {
  initialListings: ListingCardData[];
  categories: CategoryFilterItem[];
  platforms: string[];
  currency: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filterDialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<ListingCardData[]>(initialListings);
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [instantOnly, setInstantOnly] = useState(searchParams.get("instant") === "true");
  const [inStockOnly, setInStockOnly] = useState(searchParams.get("inStock") === "true");
  const [platform, setPlatform] = useState(searchParams.get("platform") || "");
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [sort, setSort] = useState(searchParams.get("sort") || "popular");
  const [loading, setLoading] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (category !== "all") params.set("category", category);
        if (query.trim()) params.set("q", query.trim());
        if (instantOnly) params.set("instant", "true");
        if (inStockOnly) params.set("inStock", "true");
        if (platform) params.set("platform", platform);
        if (minPrice.trim()) params.set("minPrice", minPrice.trim());
        if (maxPrice.trim()) params.set("maxPrice", maxPrice.trim());
        if (sort !== "popular") params.set("sort", sort);
        const qs = params.toString();
        router.replace(qs ? `/marketplace?${qs}` : "/marketplace", { scroll: false });

        const res = await fetch(`/api/listings${qs ? `?${qs}` : ""}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          setFilterError(data.error ?? "Could not apply these filters.");
          return;
        }
        setFilterError(null);
        if (res.ok) {
          setItems(data.listings);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setFilterError("Could not load listings. Please try again.");
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [category, query, instantOnly, inStockOnly, platform, minPrice, maxPrice, sort, router]);

  const selectedCategory = categories.find((item) => item.slug === category);
  const selectedRoot = selectedCategory?.parentId === null
    ? selectedCategory
    : categories.find((item) => item.id === selectedCategory?.parentId);
  const rootCategories = categories.filter((item) => item.parentId === null);
  const activeFilters = [
    query.trim() ? { label: `“${query.trim()}”`, clear: () => setQuery("") } : null,
    category !== "all" && selectedCategory ? { label: selectedCategory.name, clear: () => setCategory("all") } : null,
    platform ? { label: platform, clear: () => setPlatform("") } : null,
    instantOnly ? { label: "Instant delivery", clear: () => setInstantOnly(false) } : null,
    inStockOnly ? { label: "In stock", clear: () => setInStockOnly(false) } : null,
    minPrice || maxPrice
      ? { label: `Price: ${minPrice || "0"} – ${maxPrice || "∞"}`, clear: () => { setMinPrice(""); setMaxPrice(""); } }
      : null,
  ].filter((filter): filter is { label: string; clear: () => void } => filter !== null);
  const filterProps: FilterFieldsProps = {
    idPrefix: "desktop",
    categories,
    platforms,
    category,
    onCategoryChange: setCategory,
    instantOnly,
    onInstantChange: setInstantOnly,
    inStockOnly,
    onInStockChange: setInStockOnly,
    platform,
    onPlatformChange: setPlatform,
    minPrice,
    onMinPriceChange: setMinPrice,
    maxPrice,
    onMaxPriceChange: setMaxPrice,
  };
  const clearFilters = () => {
    setCategory("all");
    setQuery("");
    setInstantOnly(false);
    setInStockOnly(false);
    setPlatform("");
    setMinPrice("");
    setMaxPrice("");
    setSort("popular");
  };

  return (
    <div className="space-y-6">
      {selectedCategory ? (
        <section className="relative isolate overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          {(selectedCategory.bannerImage || selectedCategory.imageUrl) ? (
            <span
              className="absolute inset-0 -z-10 bg-cover bg-center"
              style={{ backgroundImage: `url("${selectedCategory.bannerImage ?? selectedCategory.imageUrl}")` }}
              aria-hidden="true"
            />
          ) : (
            <span className="absolute inset-0 -z-10 bg-brand-dark" aria-hidden="true" />
          )}
          <span className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/55 to-black/20" aria-hidden="true" />
          <div className="relative space-y-3 p-6 text-white sm:p-10">
            <button
              type="button"
              onClick={() => setCategory("all")}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-white/80 transition hover:text-white"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All categories
            </button>
            <h1 className="text-balance text-2xl font-extrabold tracking-tight sm:text-4xl">
              {selectedCategory.name}
            </h1>
            {selectedCategory.description && (
              <p className="max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
                {selectedCategory.description}
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="relative isolate overflow-hidden rounded-3xl border border-line bg-surface px-6 py-9 shadow-soft sm:px-10 sm:py-12">
          <div className="bg-glow pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-primary-ink">
                <Store className="size-3.5" aria-hidden="true" />
                Greenland Marketplace
              </span>
              <h1 className="mt-3 text-balance text-3xl font-extrabold tracking-tight text-txt sm:text-4xl lg:text-5xl">
                Find your next digital essential.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                Explore reviewed accounts, subscriptions, gaming, software, downloadable products and services from verified sellers.
              </p>
            </div>
            <div className="inline-flex w-fit items-center gap-2 rounded-2xl border border-line bg-surface/90 px-4 py-2.5 text-xs font-bold text-txt backdrop-blur">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              Protected checkout with order support
            </div>
          </div>
        </section>
      )}

      <section aria-label="Marketplace categories">
        <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
          {rootCategories.map((item) => {
            const active = selectedRoot?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategory(item.slug)}
                aria-pressed={active}
                className={clsx(
                  "relative isolate flex h-28 w-44 shrink-0 flex-col justify-end overflow-hidden rounded-2xl border p-3 text-left transition",
                  active ? "border-primary ring-2 ring-primary/40" : "border-line hover:border-primary"
                )}
              >
                {item.imageUrl ? (
                  <span
                    className="absolute inset-0 -z-10 bg-cover bg-center"
                    style={{ backgroundImage: `url("${item.imageUrl}")` }}
                    aria-hidden="true"
                  />
                ) : (
                  <span className="absolute inset-0 -z-10 bg-brand-dark" aria-hidden="true" />
                )}
                <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/30 to-transparent" aria-hidden="true" />
                <span className="line-clamp-2 text-sm font-extrabold leading-tight text-white">{item.name}</span>
                <span className="text-[0.7rem] font-semibold text-white/80">
                  {item.listingCount} {item.listingCount === 1 ? "listing" : "listings"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-soft sm:flex-row sm:items-center">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={120}
            placeholder="Search listings, platforms or categories"
            aria-label="Search listings"
            className="h-10 w-full rounded-xl border border-line bg-surface-2 pl-10 pr-9 text-sm font-medium text-txt outline-none placeholder:text-muted focus:border-primary focus:bg-surface"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-txt"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => filterDialog.current?.showModal()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3.5 text-xs font-bold hover:border-primary lg:hidden"
          >
            <SlidersHorizontal className="size-3.5" />
            Filters
          </button>
          <div className="relative inline-flex items-center">
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="Sort listings"
              className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs font-bold text-txt outline-none focus:border-primary"
            >
              <option value="popular">Most popular</option>
              <option value="rating">Highest rated</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="newest">Newest first</option>
            </select>
          </div>
        </div>
      </div>

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {activeFilters.map((filter) => (
            <button
              key={filter.label}
              type="button"
              onClick={filter.clear}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary-ink hover:bg-surface-2"
            >
              {filter.label}
              <X className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Remove filter</span>
            </button>
          ))}
          <button type="button" onClick={clearFilters} className="text-xs font-extrabold text-muted underline underline-offset-4 hover:text-txt">
            Clear all
          </button>
        </div>
      )}
      {filterError && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger-ink">
          {filterError}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-3xl border border-line bg-surface p-5 shadow-soft">
            <MarketplaceFilterFields {...filterProps} />
          </div>
        </aside>

        <section className={clsx("min-w-0 space-y-6 transition-opacity", loading && "pointer-events-none opacity-60")} aria-live="polite">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-lg font-extrabold tracking-tight">{activeFilters.length === 0 ? "All listings" : "Results"}</h2>
            <p className="text-xs font-semibold text-muted">
              Showing {items.length} {items.length === 1 ? "listing" : "listings"}
            </p>
          </div>

          {items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line bg-surface p-10 text-center">
              <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-surface-2 text-muted">
                <Search className="size-6" />
              </div>
              <h3 className="text-base font-extrabold">No listings found</h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                Try a different search or remove some filters.
              </p>
              {activeFilters.length > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-extrabold text-primary-foreground hover:bg-primary-hover"
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {items.map((item) => <ListingCard key={item.id} listing={item} currency={currency} />)}
            </div>
          )}
        </section>
      </div>

      <dialog
        ref={filterDialog}
        onClick={(event) => {
          if (event.target === filterDialog.current) filterDialog.current?.close();
        }}
        aria-label="Marketplace filters"
        className="fixed inset-y-0 left-0 m-0 mr-auto h-dvh max-h-none w-[min(92vw,22rem)] max-w-none overflow-hidden border-r border-line bg-surface p-0 text-txt backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-base font-extrabold">Filters</h2>
            <button
              type="button"
              onClick={() => filterDialog.current?.close()}
              aria-label="Close filters"
              className="grid size-10 place-items-center rounded-xl text-muted hover:bg-surface-2"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain p-5">
            <MarketplaceFilterFields {...filterProps} idPrefix="mobile" />
          </div>
          <div className="border-t border-line p-4">
            <button
              type="button"
              onClick={() => filterDialog.current?.close()}
              className="h-12 w-full rounded-2xl bg-primary text-sm font-extrabold text-primary-foreground hover:bg-primary-hover"
            >
              Show {items.length} {items.length === 1 ? "result" : "results"}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
