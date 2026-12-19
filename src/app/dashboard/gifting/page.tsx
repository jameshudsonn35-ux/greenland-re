"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  Gift,
  Loader2,
  MapPin,
  PackageCheck,
  Search,
  SlidersHorizontal,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { CountryFlag } from "@/components/ui/country-flag";
import { ConfirmationModal } from "@/components/ui/confirmation-modal";
import { Modal } from "@/components/ui/modal";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { CountryOption, GeoState } from "@/lib/geo-data";
import { useToast } from "@/components/ui/toast";

interface GiftProduct {
  id: string;
  category: string;
  name: string;
  description: string;
  imageUrl: string;
  fulfillmentMode: "physical" | "digital";
  currencyCode: string;
  priceCents: number;
  stockQuantity: number | null;
  deliveryMinDays: number;
  deliveryCountries: string[];
}

interface RecipientDetails {
  recipientName: string;
  recipientEmail: string;
  recipientPhone: string;
  countryCode: string;
  state: string;
  city: string;
  postalCode: string;
  addressLine: string;
  deliveryDate: string | null;
  fromName: string;
  cardMessage: string;
  instructions: string;
}

interface GiftEvent {
  id: string;
  previousStatus: string | null;
  status: string;
  note: string;
  createdAt: string;
}

interface GiftOrder {
  id: string;
  serviceOrderId: string;
  reference: string;
  title: string;
  imageUrl: string;
  amountCents: number;
  status: string;
  fulfillmentMode: "physical" | "digital";
  createdAt: string;
  trackingNumber: string | null;
  trackingUrl: string | null;
  deliveryPayload: string | null;
  recipient: Partial<RecipientDetails>;
  buyerName?: string;
  buyerEmail?: string;
  events: GiftEvent[];
}

interface GiftCatalogResponse {
  gifts: GiftProduct[];
  walletBalanceCents: number;
  walletCurrencyCode: string;
  senderName: string;
  isAdmin: boolean;
  checkoutAvailable: boolean;
}

interface GiftOrdersResponse {
  isAdmin: boolean;
  orders: GiftOrder[];
}

interface GeoCountriesResponse {
  countries: CountryOption[];
}

interface GeoStatesResponse {
  states: GeoState[];
}

interface GeoCitiesResponse {
  cities: string[];
}

const EMPTY_RECIPIENT: RecipientDetails = {
  recipientName: "",
  recipientEmail: "",
  recipientPhone: "",
  countryCode: "",
  state: "",
  city: "",
  postalCode: "",
  addressLine: "",
  deliveryDate: null,
  fromName: "",
  cardMessage: "",
  instructions: "",
};

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-warning-soft text-warning-ink",
  processing: "bg-info-soft text-info-ink",
  shipped: "bg-info-soft text-info-ink",
  delivered: "bg-success-soft text-success-ink",
  cancelled: "bg-surface-2 text-muted",
};

function dateInDays(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function readJson<T>(response: Response): Promise<T> {
  const data: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
        ? data.error
        : "The request could not be completed.";
    throw new Error(message);
  }
  return data as T;
}

export default function GiftingHubPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<"shop" | "orders">("shop");
  const [howOpen, setHowOpen] = useState(false);
  const [gifts, setGifts] = useState<GiftProduct[]>([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [fulfillmentFilter, setFulfillmentFilter] = useState<"" | "physical" | "digital">("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [orders, setOrders] = useState<GiftOrder[]>([]);
  const [selected, setSelected] = useState<GiftProduct | null>(null);
  const [recipient, setRecipient] = useState<RecipientDetails>(EMPTY_RECIPIENT);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [step, setStep] = useState<"recipient" | "review">("recipient");
  const [busy, setBusy] = useState(false);
  const [orderToCancel, setOrderToCancel] = useState<GiftOrder | null>(null);
  const [updatingReference, setUpdatingReference] = useState<string | null>(null);
  const [deliveryPayloads, setDeliveryPayloads] = useState<Record<string, string>>({});
  const [trackingDetails, setTrackingDetails] = useState<Record<string, { number: string; url: string }>>({});
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [ordersError, setOrdersError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkoutAvailable, setCheckoutAvailable] = useState(false);
  const [walletBalanceCents, setWalletBalanceCents] = useState(0);
  const [walletCurrencyCode, setWalletCurrencyCode] = useState("USD");
  const [senderName, setSenderName] = useState("");
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [countriesLoading, setCountriesLoading] = useState(true);
  const [countriesError, setCountriesError] = useState("");
  const [geoStates, setGeoStates] = useState<GeoState[]>([]);
  const [statesLoading, setStatesLoading] = useState(false);
  const [statesError, setStatesError] = useState("");
  const [selectedStateId, setSelectedStateId] = useState("");
  const [geoCities, setGeoCities] = useState<string[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [citiesError, setCitiesError] = useState("");

  const refreshCatalog = useCallback(async () => {
    try {
      const response = await fetch("/api/gifts");
      const data = await readJson<GiftCatalogResponse>(response);
      setCatalogError("");
      setGifts(data.gifts);
      setWalletBalanceCents(data.walletBalanceCents);
      setWalletCurrencyCode(data.walletCurrencyCode);
      setSenderName(data.senderName);
      setCheckoutAvailable(data.checkoutAvailable);
      setIsAdmin(data.isAdmin);
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : "Could not load the gift catalogue.");
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    try {
      const response = await fetch("/api/gifts/orders");
      const data = await readJson<GiftOrdersResponse>(response);
      setOrdersError("");
      setOrders(data.orders);
      setIsAdmin(data.isAdmin);
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : "Could not load gift orders.");
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/geo/countries")
      .then(readJson<GeoCountriesResponse>)
      .then((data) => {
        if (active) {
          setCountries(data.countries);
          setCountriesError("");
        }
      })
      .catch((error: unknown) => {
        if (active) setCountriesError(error instanceof Error ? error.message : "Could not load countries.");
      })
      .finally(() => {
        if (active) setCountriesLoading(false);
      });
    void fetch("/api/gifts")
      .then(readJson<GiftCatalogResponse>)
      .then((data) => {
        if (!active) return;
        setGifts(data.gifts);
        setWalletBalanceCents(data.walletBalanceCents);
        setWalletCurrencyCode(data.walletCurrencyCode);
        setSenderName(data.senderName);
        setCheckoutAvailable(data.checkoutAvailable);
        setIsAdmin(data.isAdmin);
      })
      .catch((error: unknown) => {
        if (active) setCatalogError(error instanceof Error ? error.message : "Could not load the gift catalogue.");
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    void fetch("/api/gifts/orders")
      .then(readJson<GiftOrdersResponse>)
      .then((data) => {
        if (!active) return;
        setOrders(data.orders);
        setIsAdmin(data.isAdmin);
      })
      .catch((error: unknown) => {
        if (active) setOrdersError(error instanceof Error ? error.message : "Could not load gift orders.");
      })
      .finally(() => {
        if (active) setOrdersLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!recipient.countryCode) return;

    let active = true;
    void fetch(`/api/geo/countries/${encodeURIComponent(recipient.countryCode)}`)
      .then(readJson<GeoStatesResponse>)
      .then((data) => {
        if (active) setGeoStates(data.states);
      })
      .catch((error: unknown) => {
        if (active) setStatesError(error instanceof Error ? error.message : "Could not load states.");
      })
      .finally(() => {
        if (active) setStatesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [recipient.countryCode]);

  useEffect(() => {
    if (!recipient.countryCode || !selectedStateId) return;

    let active = true;
    const query = new URLSearchParams({ stateId: selectedStateId });
    void fetch(`/api/geo/countries/${encodeURIComponent(recipient.countryCode)}?${query}`)
      .then(readJson<GeoCitiesResponse>)
      .then((data) => {
        if (active) setGeoCities(data.cities);
      })
      .catch((error: unknown) => {
        if (active) setCitiesError(error instanceof Error ? error.message : "Could not load cities.");
      })
      .finally(() => {
        if (active) setCitiesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [recipient.countryCode, selectedStateId]);

  const openGift = (gift: GiftProduct) => {
    setSelected(gift);
    setRecipient({ ...EMPTY_RECIPIENT, fromName: senderName });
    setSelectedStateId("");
    setGeoStates([]);
    setGeoCities([]);
    setStatesLoading(false);
    setCitiesLoading(false);
    setStatesError("");
    setCitiesError("");
    setIdempotencyKey(crypto.randomUUID());
    setStep("recipient");
    setBusy(false);
  };

  const closeGift = () => {
    if (busy) return;
    setSelected(null);
    setStep("recipient");
    setRecipient({ ...EMPTY_RECIPIENT });
    setSelectedStateId("");
    setGeoStates([]);
    setGeoCities([]);
    setStatesLoading(false);
    setCitiesLoading(false);
    setStatesError("");
    setCitiesError("");
    setIdempotencyKey("");
  };

  const updateRecipient = <K extends keyof RecipientDetails>(key: K, value: RecipientDetails[K]) => {
    setRecipient((current) => ({ ...current, [key]: value }));
  };

  const sendGift = async () => {
    if (!selected || !idempotencyKey || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/gifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          giftId: selected.id,
          idempotencyKey,
          recipient,
        }),
      });
      const data = await readJson<{
        order: { reference: string };
        walletBalanceCents: number;
      }>(response);
      setWalletBalanceCents(data.walletBalanceCents);
      setSelected(null);
      setRecipient({ ...EMPTY_RECIPIENT });
      setSelectedStateId("");
      setIdempotencyKey("");
      setTab("orders");
      await refreshOrders();
      router.refresh();
      toast(`Gift order placed · ${data.order.reference}. It is awaiting fulfillment.`, "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not place the gift order.";
      toast(message, "error");
    } finally {
      setBusy(false);
    }
  };

  const updateGiftOrder = async (
    order: GiftOrder,
    status: string,
    deliveryPayload?: string,
    tracking?: { number: string; url: string },
  ): Promise<boolean> => {
    if (updatingReference) return false;
    setUpdatingReference(order.reference);
    try {
      const response = await fetch(`/api/gifts/orders/${encodeURIComponent(order.reference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          ...(deliveryPayload ? { deliveryPayload } : {}),
          ...(tracking?.number ? { trackingNumber: tracking.number } : {}),
          ...(tracking?.url ? { trackingUrl: tracking.url } : {}),
        }),
      });
      await readJson<{ order: { status: string } }>(response);
      setDeliveryPayloads((current) => {
        const next = { ...current };
        delete next[order.reference];
        return next;
      });
      await refreshOrders();
      await refreshCatalog();
      toast(
        status === "cancelled"
          ? `Gift order ${order.reference} was cancelled and refunded.`
          : `Gift order marked ${status}.`,
        "success",
      );
      return true;
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not update the gift order.", "error");
      return false;
    } finally {
      setUpdatingReference(null);
    }
  };

  const confirmGiftCancellation = async () => {
    if (!orderToCancel) return;
    const cancelled = await updateGiftOrder(orderToCancel, "cancelled");
    if (cancelled) setOrderToCancel(null);
  };

  const country = countries.find((entry) => entry.iso2 === recipient.countryCode);
  const states = geoStates;
  const cities = geoCities;
  const walletCurrencyMatches = !selected || walletCurrencyCode === selected.currencyCode;
  const giftCategoryOptions = [...new Set(gifts.map((gift) => gift.category))].sort((a, b) => a.localeCompare(b));
  const parsePrice = (value: string): number | null => {
    if (!value.trim()) return null;
    return /^\d{1,6}(?:\.\d{1,2})?$/.test(value.trim())
      ? Math.round(Number(value) * 100)
      : Number.NaN;
  };
  const minPriceCents = parsePrice(minPrice);
  const maxPriceCents = parsePrice(maxPrice);
  const priceFilterError =
    (minPriceCents !== null && Number.isNaN(minPriceCents)) ||
    (maxPriceCents !== null && Number.isNaN(maxPriceCents)) ||
    (minPriceCents !== null && maxPriceCents !== null && minPriceCents > maxPriceCents);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredGifts = gifts
    .filter((gift) => {
      const matchesQuery =
        !normalizedQuery ||
        `${gift.name} ${gift.category} ${gift.description}`.toLocaleLowerCase().includes(normalizedQuery);
      const matchesCategory = !categoryFilter || gift.category === categoryFilter;
      const matchesFulfillment = !fulfillmentFilter || gift.fulfillmentMode === fulfillmentFilter;
      const matchesMinPrice = minPriceCents === null || Number.isNaN(minPriceCents) || gift.priceCents >= minPriceCents;
      const matchesMaxPrice = maxPriceCents === null || Number.isNaN(maxPriceCents) || gift.priceCents <= maxPriceCents;
      return matchesQuery && matchesCategory && matchesFulfillment && matchesMinPrice && matchesMaxPrice;
    })
    .sort((a, b) => {
      if (sort === "price-asc") return a.priceCents - b.priceCents;
      if (sort === "price-desc") return b.priceCents - a.priceCents;
      if (sort === "name") return a.name.localeCompare(b.name);
      return 0;
    });
  const activeFilters = [
    categoryFilter ? { label: categoryFilter, clear: () => setCategoryFilter("") } : null,
    fulfillmentFilter
      ? {
          label: fulfillmentFilter === "physical" ? "Physical delivery" : "Digital gift",
          clear: () => setFulfillmentFilter(""),
        }
      : null,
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
  const hasActiveFilters = Boolean(query.trim()) || activeFilters.length > 0;
  const clearFilters = () => {
    setQuery("");
    setSort("recommended");
    setCategoryFilter("");
    setFulfillmentFilter("");
    setMinPrice("");
    setMaxPrice("");
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Greenland gifting"
        icon="gift"
        title="Send a thoughtful gift"
        description="Choose a curated gift, add the recipient's details and a personal note, then follow its progress from your order list."
        actions={
          <button
            type="button"
            onClick={() => setHowOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <CircleHelp className="size-4" /> How it works
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
        <nav className="flex gap-1" aria-label="Gifting">
          <button
            type="button"
            onClick={() => setTab("shop")}
            className={clsx(
              "-mb-px inline-flex min-h-11 items-center border-b-2 px-4 text-xs font-extrabold",
              tab === "shop" ? "border-primary text-primary" : "border-transparent text-muted hover:text-txt",
            )}
          >
            Browse gifts
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("orders");
              void refreshOrders();
            }}
            className={clsx(
              "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-xs font-extrabold",
              tab === "orders" ? "border-primary text-primary" : "border-transparent text-muted hover:text-txt",
            )}
          >
            {isAdmin ? "Fulfillment queue" : "Sent gifts"}
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] tabular-nums text-muted">{orders.length}</span>
          </button>
        </nav>
      </div>

      {!checkoutAvailable && tab === "shop" && !catalogLoading && (
        <p className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs leading-relaxed text-warning-ink">
          Gift checkout is temporarily unavailable while secure recipient storage is configured.
        </p>
      )}

      {tab === "shop" ? (
        catalogError ? (
          <div className="rounded-2xl border border-line bg-surface px-5 py-8 text-center">
            <p className="text-sm font-bold text-txt">{catalogError}</p>
            <button type="button" onClick={() => void refreshCatalog()} className="mt-3 text-xs font-extrabold text-primary">
              Try again
            </button>
          </div>
        ) : catalogLoading ? (
          <div className="grid min-h-52 place-items-center rounded-2xl border border-line bg-surface text-muted">
            <Loader2 className="size-6 animate-spin" aria-label="Loading gifts" />
          </div>
        ) : (
          <section className="space-y-5">
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-soft sm:flex-row sm:items-center">
              <label className="relative block w-full sm:max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  maxLength={120}
                  placeholder="Search gifts..."
                  aria-label="Search gifts"
                  className="h-11 w-full rounded-xl border border-line bg-surface-2 pl-10 pr-4 text-base text-txt outline-none focus:border-primary sm:text-sm"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <button
                  type="button"
                  aria-expanded={filtersOpen}
                  aria-controls="gift-catalog-filters"
                  onClick={() => setFiltersOpen((open) => !open)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3.5 text-xs font-bold text-txt transition hover:border-primary"
                >
                  <SlidersHorizontal className="size-3.5" />
                  Filters
                  {activeFilters.length > 0 && (
                    <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-extrabold text-primary-foreground">
                      {activeFilters.length}
                    </span>
                  )}
                </button>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                  aria-label="Sort gifts"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-3 text-base font-bold text-txt outline-none focus:border-primary sm:min-w-48 sm:flex-none sm:text-sm"
                >
                  <option value="recommended">Recommended</option>
                  <option value="name">Name: A to Z</option>
                  <option value="price-asc">Price: low to high</option>
                  <option value="price-desc">Price: high to low</option>
                </select>
              </div>
            </div>

            {filtersOpen && (
              <div
                id="gift-catalog-filters"
                className="grid gap-4 rounded-2xl border border-line bg-surface p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-3"
              >
                <div>
                  <label htmlFor="gift-category-filter" className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-muted">
                    Category
                  </label>
                  <select
                    id="gift-category-filter"
                    value={categoryFilter}
                    onChange={(event) => setCategoryFilter(event.target.value)}
                    className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold text-txt outline-none focus:border-primary"
                  >
                    <option value="">All categories</option>
                    {giftCategoryOptions.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="gift-fulfillment-filter" className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-muted">
                    Gift type
                  </label>
                  <select
                    id="gift-fulfillment-filter"
                    value={fulfillmentFilter}
                    onChange={(event) => {
                      const value = event.target.value;
                      setFulfillmentFilter(value === "physical" || value === "digital" ? value : "");
                    }}
                    className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold text-txt outline-none focus:border-primary"
                  >
                    <option value="">All gift types</option>
                    <option value="physical">Physical delivery</option>
                    <option value="digital">Digital gift</option>
                  </select>
                </div>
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
                      aria-label="Minimum gift price"
                      className="h-10 min-w-0 rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold outline-none focus:border-primary"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={maxPrice}
                      onChange={(event) => setMaxPrice(event.target.value)}
                      placeholder="Max"
                      aria-label="Maximum gift price"
                      className="h-10 min-w-0 rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold outline-none focus:border-primary"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted">Prices are in USD.</p>
                </fieldset>
              </div>
            )}

            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2" aria-label="Active gift filters">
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

            {priceFilterError && (
              <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger-ink">
                Enter valid prices and make sure the minimum does not exceed the maximum.
              </p>
            )}

            {gifts.length === 0 ? (
              <EmptyState
                variant="inline"
                icon={Gift}
                title="No gifts are available right now"
                description="Please check back soon for the next collection."
              />
            ) : filteredGifts.length === 0 ? (
              <div className="space-y-3">
                <EmptyState
                  variant="inline"
                  icon={Gift}
                  title="No gifts match your filters"
                  description="Try another search or clear some filters."
                />
                {hasActiveFilters && (
                  <div className="text-center">
                    <button type="button" onClick={clearFilters} className="text-xs font-extrabold text-primary underline underline-offset-4">
                      Clear all filters
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <p className="text-xs font-semibold text-muted">
                  Showing {filteredGifts.length} {filteredGifts.length === 1 ? "gift" : "gifts"}
                </p>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredGifts.map((gift) => (
                    <article
                      key={gift.id}
                      className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
                        <Image
                          src={gift.imageUrl}
                          alt={gift.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="object-cover transition duration-500 group-hover:scale-105"
                        />
                        <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur">
                          {gift.category}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col p-5">
                        <h2 className="text-base font-extrabold text-txt">{gift.name}</h2>
                        <p className="mt-1 text-xs leading-relaxed text-muted">{gift.description}</p>
                        <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                          {gift.fulfillmentMode === "physical" ? <Truck className="size-3.5" /> : <PackageCheck className="size-3.5" />}
                          {gift.fulfillmentMode === "physical" ? "Local delivery" : "Digital fulfillment"}
                          <span aria-hidden="true">·</span> usually {gift.deliveryMinDays}+ days
                        </p>
                        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                          <span className="text-xl font-extrabold tabular-nums text-txt">{formatMoney(gift.priceCents)}</span>
                          <button
                            type="button"
                            onClick={() => openGift(gift)}
                            disabled={!checkoutAvailable}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Gift className="size-3.5" /> Send gift
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        )
      ) : (
        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          {ordersError ? (
            <div className="px-5 py-8 text-center">
              <p className="text-sm font-bold text-txt">{ordersError}</p>
              <button type="button" onClick={() => void refreshOrders()} className="mt-3 text-xs font-extrabold text-primary">
                Try again
              </button>
            </div>
          ) : ordersLoading ? (
            <div className="grid min-h-52 place-items-center text-muted">
              <Loader2 className="size-6 animate-spin" aria-label="Loading gift orders" />
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              variant="inline"
              icon={Gift}
              title={isAdmin ? "No gift orders need attention" : "No gifts sent yet"}
              description={isAdmin ? "New paid gift orders will appear here for fulfillment." : "Choose a gift above and track its progress here."}
            />
          ) : (
            <ul className="divide-y divide-line">
              {orders.map((order) => {
                const nextStatus =
                  order.status === "pending"
                    ? "processing"
                    : order.status === "processing"
                      ? order.fulfillmentMode === "physical" ? "shipped" : "delivered"
                      : order.status === "shipped"
                        ? "delivered"
                        : null;
                const recipientName = order.recipient.recipientName || "Gift recipient";
                return (
                  <li key={order.id} className="px-4 py-5 sm:px-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 gap-4">
                        <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                          <Image src={order.imageUrl} alt="" fill sizes="64px" className="object-cover" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="mono text-[11px] font-extrabold text-primary">{order.reference}</span>
                            <span className={clsx("rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize", STATUS_STYLES[order.status] ?? "bg-surface-2 text-muted")}>
                              {order.status}
                            </span>
                          </div>
                          <h2 className="mt-1 text-sm font-extrabold text-txt">{order.title}</h2>
                          <p className="mt-1 text-xs text-muted">
                            {isAdmin ? `For ${recipientName} · placed by ${order.buyerName ?? "customer"}` : `For ${recipientName}`}
                            {order.recipient.city && ` · ${order.recipient.city}`}
                            {order.recipient.countryCode && `, ${order.recipient.countryCode}`}
                          </p>
                          {isAdmin && order.buyerEmail && <p className="mt-1 text-xs text-muted">{order.buyerEmail}</p>}
                          <p className="mt-1 text-[11px] text-muted">{formatDateTime(order.createdAt)}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                        <span className="text-sm font-extrabold tabular-nums text-txt">{formatMoney(order.amountCents)}</span>
                        {isAdmin && (
                          <div className="flex flex-wrap gap-2">
                        {nextStatus === "shipped" && (
                          <>
                            <label className="w-full space-y-1.5 sm:min-w-48">
                              <span className="text-[11px] font-bold text-txt">Tracking number <span className="font-normal text-muted">(optional)</span></span>
                              <input
                                maxLength={120}
                                value={trackingDetails[order.reference]?.number ?? ""}
                                onChange={(event) => setTrackingDetails((current) => ({
                                  ...current,
                                  [order.reference]: { number: event.target.value, url: current[order.reference]?.url ?? "" },
                                }))}
                                className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-txt outline-none focus:border-primary"
                              />
                            </label>
                            <label className="w-full space-y-1.5 sm:min-w-48">
                              <span className="text-[11px] font-bold text-txt">Tracking link <span className="font-normal text-muted">(optional)</span></span>
                              <input
                                type="url"
                                maxLength={1000}
                                value={trackingDetails[order.reference]?.url ?? ""}
                                onChange={(event) => setTrackingDetails((current) => ({
                                  ...current,
                                  [order.reference]: { number: current[order.reference]?.number ?? "", url: event.target.value },
                                }))}
                                className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-txt outline-none focus:border-primary"
                              />
                            </label>
                          </>
                        )}
                        {nextStatus === "delivered" && order.fulfillmentMode === "digital" && (
                          <label className="w-full space-y-1.5 sm:min-w-64">
                            <span className="text-[11px] font-bold text-txt">Actual gift code or delivery link</span>
                            <textarea
                              rows={2}
                              maxLength={1000}
                              value={deliveryPayloads[order.reference] ?? ""}
                              onChange={(event) => setDeliveryPayloads((current) => ({ ...current, [order.reference]: event.target.value }))}
                              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-txt outline-none focus:border-primary"
                            />
                          </label>
                        )}
                            {nextStatus && (
                              <button
                                type="button"
                            disabled={
                              updatingReference !== null ||
                              (nextStatus === "delivered" &&
                                order.fulfillmentMode === "digital" &&
                                (deliveryPayloads[order.reference] ?? "").trim().length < 4)
                            }
                            onClick={() => void updateGiftOrder(
                              order,
                              nextStatus,
                              nextStatus === "delivered" && order.fulfillmentMode === "digital"
                                ? deliveryPayloads[order.reference]
                                : undefined,
                              nextStatus === "shipped" ? trackingDetails[order.reference] : undefined,
                            )}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-[11px] font-extrabold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
                              >
                                {updatingReference === order.reference ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                                Mark {nextStatus}
                              </button>
                            )}
                            {["pending", "processing"].includes(order.status) && (
                              <button
                                type="button"
                                disabled={updatingReference !== null}
                                onClick={() => void updateGiftOrder(order, "cancelled")}
                                className="min-h-9 rounded-lg border border-line px-3 text-[11px] font-bold text-muted hover:border-danger hover:text-danger disabled:opacity-50"
                              >
                                Cancel & refund
                              </button>
                            )}
                          </div>
                        )}
                        {!isAdmin && order.status === "pending" && (
                          <button
                            type="button"
                            disabled={updatingReference !== null}
                            onClick={() => setOrderToCancel(order)}
                            className="min-h-9 rounded-lg border border-line px-3 text-[11px] font-bold text-muted hover:border-danger hover:text-danger disabled:opacity-50"
                          >
                            Cancel order
                          </button>
                        )}
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="mt-4 grid gap-2 rounded-xl bg-surface-2/60 p-3 text-xs text-muted sm:grid-cols-2">
                        <p><span className="font-bold text-txt">Email:</span> {order.recipient.recipientEmail}</p>
                        <p><span className="font-bold text-txt">Phone:</span> {order.recipient.recipientPhone}</p>
                        <p className="sm:col-span-2">
                          <span className="font-bold text-txt">Delivery:</span>{" "}
                          {[order.recipient.addressLine, order.recipient.city, order.recipient.state, order.recipient.postalCode, order.recipient.countryCode]
                            .filter(Boolean)
                            .join(", ") || "Digital"}
                        </p>
                        <p><span className="font-bold text-txt">From:</span> {order.recipient.fromName}</p>
                        {order.recipient.deliveryDate && <p><span className="font-bold text-txt">Requested date:</span> {order.recipient.deliveryDate}</p>}
                        {order.recipient.cardMessage && <p className="sm:col-span-2"><span className="font-bold text-txt">Gift note:</span> {order.recipient.cardMessage}</p>}
                        {order.recipient.instructions && <p className="sm:col-span-2"><span className="font-bold text-txt">Instructions:</span> {order.recipient.instructions}</p>}
                      </div>
                    )}

                    {order.deliveryPayload && (
                      <div className="mt-4 rounded-xl border border-success/20 bg-success-soft px-4 py-3">
                        <p className="text-[10px] font-extrabold uppercase tracking-wide text-success-ink">Gift delivery details</p>
                        <p className="mt-1 whitespace-pre-wrap break-all text-xs text-success-ink">{order.deliveryPayload}</p>
                      </div>
                    )}
                    {(order.trackingNumber || order.trackingUrl) && (
                      <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line px-4 py-3 text-xs">
                        <span className="font-bold text-txt">Tracking</span>
                        {order.trackingNumber && <span className="mono text-muted">{order.trackingNumber}</span>}
                        {order.trackingUrl && (
                          <a href={order.trackingUrl} target="_blank" rel="noreferrer" className="font-bold text-primary hover:underline">
                            Track shipment
                          </a>
                        )}
                      </p>
                    )}

                    {order.events.length > 0 && (
                      <ol className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3" aria-label="Order progress">
                        {order.events.map((event) => (
                          <li key={event.id} className="flex items-center gap-1.5 text-[10px] text-muted">
                            <span className="size-1.5 rounded-full bg-primary" />
                            <span className="font-bold capitalize text-txt">{event.status}</span>
                            <span>{formatDateTime(event.createdAt)}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-[100] m-0 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={closeGift}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeGift();
          }}
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="send-gift-title"
            className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift sm:rounded-3xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                  <Image src={selected.imageUrl} alt="" fill sizes="56px" className="object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wide text-primary">{selected.category}</p>
                  <h2 id="send-gift-title" className="truncate text-base font-extrabold text-txt">{selected.name}</h2>
                  <p className="text-xs font-bold tabular-nums text-muted">{formatMoney(selected.priceCents)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeGift}
                disabled={busy}
                aria-label="Close gift form"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-muted hover:text-txt disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
            </header>

            <div className="flex items-center gap-3 border-b border-line px-5 py-3 sm:px-6">
              <span className={clsx("flex items-center gap-2 text-[11px] font-extrabold", step === "recipient" ? "text-primary" : "text-muted")}>
                <span className="grid size-6 place-items-center rounded-full bg-primary text-[10px] text-primary-foreground">1</span>
                Recipient
              </span>
              <span className="h-px flex-1 bg-line" />
              <span className={clsx("flex items-center gap-2 text-[11px] font-extrabold", step === "review" ? "text-primary" : "text-muted")}>
                <span className={clsx("grid size-6 place-items-center rounded-full text-[10px]", step === "review" ? "bg-primary text-primary-foreground" : "bg-surface-2")}>2</span>
                Review & pay
              </span>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {step === "recipient" ? (
                <form
                  id="gift-recipient-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setStep("review");
                  }}
                  className="space-y-4"
                >
                  <div>
                    <h3 className="text-sm font-extrabold text-txt">Who is this gift for?</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted">We use these details only to arrange and track this gift.</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold text-txt">Recipient name</span>
                      <input required maxLength={120} value={recipient.recipientName} onChange={(event) => updateRecipient("recipientName", event.target.value)} autoComplete="name" className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold text-txt">Recipient email</span>
                      <input required type="email" maxLength={254} value={recipient.recipientEmail} onChange={(event) => updateRecipient("recipientEmail", event.target.value)} autoComplete="email" className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold text-txt">Phone number</span>
                      <input required type="tel" maxLength={40} value={recipient.recipientPhone} onChange={(event) => updateRecipient("recipientPhone", event.target.value)} autoComplete="tel" className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
                    </label>
                    <label className="space-y-1.5">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-txt">
                        Country
                        {recipient.countryCode && (
                          <CountryFlag
                            iso2={recipient.countryCode}
                            name={country?.name ?? recipient.countryCode}
                            flagImage={country?.flagImage}
                            flagEmoji={country?.flagEmoji}
                          />
                        )}
                      </span>
                      <select
                        required
                        disabled={countriesLoading || Boolean(countriesError)}
                        value={recipient.countryCode}
                        onChange={(event) => {
                          const countryCode = event.target.value;
                          setSelectedStateId("");
                          setGeoStates([]);
                          setGeoCities([]);
                          setStatesLoading(Boolean(countryCode));
                          setCitiesLoading(false);
                          setStatesError("");
                          setCitiesError("");
                          setRecipient((current) => ({ ...current, countryCode, state: "", city: "" }));
                        }}
                        className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-50"
                      >
                        <option value="">{countriesLoading ? "Loading countries..." : "Select a country"}</option>
                        {countries.filter((entry) => selected.deliveryCountries.includes(entry.iso2)).map((entry) => (
                          <option key={entry.iso2} value={entry.iso2}>{entry.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold text-txt">State / province</span>
                      {statesLoading || states.length > 0 ? (
                        <select
                          required
                          disabled={!recipient.countryCode || statesLoading}
                          value={selectedStateId}
                          onChange={(event) => {
                            const stateId = event.target.value;
                            const state = states.find((entry) => String(entry.source_id) === stateId);
                            setSelectedStateId(stateId);
                            setGeoCities([]);
                            setCitiesLoading(Boolean(stateId));
                            setCitiesError("");
                            setRecipient((current) => ({ ...current, state: state?.name ?? "", city: "" }));
                          }}
                          className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-50"
                        >
                          <option value="">{statesLoading ? "Loading states..." : "Select a state"}</option>
                          {states.map((entry) => <option key={entry.source_id} value={entry.source_id}>{entry.name}</option>)}
                        </select>
                      ) : (
                        <input
                          required
                          maxLength={100}
                          disabled={!recipient.countryCode}
                          value={recipient.state}
                          onChange={(event) => updateRecipient("state", event.target.value)}
                          autoComplete="address-level1"
                          placeholder="Enter state or province"
                          className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-50"
                        />
                      )}
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold text-txt">City</span>
                      {citiesLoading || cities.length > 0 ? (
                        <select
                          required
                          disabled={!selectedStateId || citiesLoading}
                          value={recipient.city}
                          onChange={(event) => updateRecipient("city", event.target.value)}
                          className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-50"
                        >
                          <option value="">{citiesLoading ? "Loading cities..." : "Select a city"}</option>
                          {cities.map((cityName) => <option key={cityName} value={cityName}>{cityName}</option>)}
                        </select>
                      ) : (
                        <input
                          required
                          maxLength={120}
                          disabled={!recipient.state}
                          value={recipient.city}
                          onChange={(event) => updateRecipient("city", event.target.value)}
                          autoComplete="address-level2"
                          placeholder="Enter city"
                          className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-50"
                        />
                      )}
                    </label>
                    {(countriesError || statesError || citiesError) && (
                      <p role="alert" className="text-xs font-semibold text-danger sm:col-span-2">
                        {countriesError || statesError || citiesError}
                      </p>
                    )}
                    {selected.fulfillmentMode === "physical" && (
                      <>
                        <label className="space-y-1.5 sm:col-span-2">
                          <span className="text-[11px] font-bold text-txt">Street address</span>
                          <input required maxLength={500} value={recipient.addressLine} onChange={(event) => updateRecipient("addressLine", event.target.value)} autoComplete="street-address" className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
                        </label>
                        <label className="space-y-1.5">
                          <span className="text-[11px] font-bold text-txt">Postal code <span className="font-normal text-muted">(optional)</span></span>
                          <input maxLength={20} value={recipient.postalCode} onChange={(event) => updateRecipient("postalCode", event.target.value)} autoComplete="postal-code" className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
                        </label>
                      </>
                    )}
                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold text-txt">Preferred delivery date <span className="font-normal text-muted">(optional)</span></span>
                      <input
                        type="date"
                        min={dateInDays(selected.deliveryMinDays)}
                        max={dateInDays(120)}
                        value={recipient.deliveryDate ?? ""}
                        onChange={(event) => updateRecipient("deliveryDate", event.target.value || null)}
                        className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-[11px] font-bold text-txt">From</span>
                      <input required maxLength={120} value={recipient.fromName} onChange={(event) => updateRecipient("fromName", event.target.value)} className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
                    </label>
                    <label className="space-y-1.5 sm:col-span-2">
                      <span className="text-[11px] font-bold text-txt">Gift message <span className="font-normal text-muted">(optional)</span></span>
                      <textarea rows={3} maxLength={300} value={recipient.cardMessage} onChange={(event) => updateRecipient("cardMessage", event.target.value)} className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-3 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
                    </label>
                    <label className="space-y-1.5 sm:col-span-2">
                      <span className="text-[11px] font-bold text-txt">Delivery instructions <span className="font-normal text-muted">(optional)</span></span>
                      <textarea rows={2} maxLength={500} value={recipient.instructions} onChange={(event) => updateRecipient("instructions", event.target.value)} className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-3 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
                    </label>
                  </div>
                  <p className="flex items-start gap-2 rounded-xl bg-surface-2 px-3.5 py-3 text-[11px] leading-relaxed text-muted">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                    Location data is used where available. If a country or state has no local list yet, enter it manually.
                  </p>
                </form>
              ) : (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-extrabold text-txt">Review your gift</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted">Check the recipient and amount before paying from your wallet.</p>
                  </div>
                  <div className="rounded-2xl border border-line p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-extrabold text-txt">{recipient.recipientName}</p>
                        <p className="mt-1 text-xs text-muted">{recipient.recipientEmail} · {recipient.recipientPhone}</p>
                        <p className="mt-1 text-xs text-muted">{recipient.city}, {recipient.state}, {country?.name}</p>
                        {selected.fulfillmentMode === "physical" && <p className="mt-1 text-xs text-muted">{recipient.addressLine}{recipient.postalCode ? ` · ${recipient.postalCode}` : ""}</p>}
                      </div>
                      <button type="button" onClick={() => setStep("recipient")} className="shrink-0 text-[11px] font-extrabold text-primary hover:underline">Edit</button>
                    </div>
                    {recipient.cardMessage && (
                      <blockquote className="mt-3 border-l-2 border-primary/40 pl-3 text-xs italic text-muted">
                        &quot;{recipient.cardMessage}&quot; <span className="not-italic">- {recipient.fromName}</span>
                      </blockquote>
                    )}
                  </div>
                  <div className="space-y-2 rounded-2xl bg-surface-2/70 p-4">
                    <div className="flex justify-between gap-3 text-xs text-muted">
                      <span>{selected.name}</span><span className="font-bold tabular-nums text-txt">{formatMoney(selected.priceCents)}</span>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-line pt-2 text-sm font-extrabold text-txt">
                      <span>Total</span><span className="tabular-nums">{formatMoney(selected.priceCents)}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-xs text-muted">
                      <span>Wallet balance</span><span className="tabular-nums">{formatMoney(walletBalanceCents)}</span>
                    </div>
                    {!walletCurrencyMatches && <p className="text-xs font-semibold text-danger">Your wallet currency does not match this gift.</p>}
                    {walletCurrencyMatches && walletBalanceCents < selected.priceCents && (
                      <p className="text-xs font-semibold text-danger">
                        Not enough wallet funds. <Link href="/dashboard/wallet" className="underline">Add funds</Link> before placing this order.
                      </p>
                    )}
                  </div>
                  <div className="flex items-start gap-2 rounded-xl border border-line px-3.5 py-3 text-[11px] leading-relaxed text-muted">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                    Your wallet is charged when you place the order. The order remains pending until the Greenland team arranges delivery; if it cannot be fulfilled, the team can cancel it and return the full amount.
                  </div>
                </div>
              )}
            </div>

            <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface px-5 py-4 sm:px-6">
              {step === "review" ? (
                <button type="button" onClick={() => setStep("recipient")} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line px-3.5 text-xs font-bold text-muted hover:text-txt">
                  <ArrowLeft className="size-3.5" /> Edit recipient
                </button>
              ) : (
                <p className="text-[11px] text-muted">Secure wallet checkout</p>
              )}
              {step === "recipient" ? (
                <button
                  form="gift-recipient-form"
                  type="submit"
                  disabled={countriesLoading || statesLoading || citiesLoading || Boolean(countriesError || statesError || citiesError)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Review order <ArrowRight className="size-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || !walletCurrencyMatches || walletBalanceCents < selected.priceCents}
                  onClick={() => void sendGift()}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  {busy ? "Placing order..." : `Pay ${formatMoney(selected.priceCents)}`}
                </button>
              )}
            </footer>
          </section>
        </div>
      )}

      <Modal
        open={howOpen}
        onClose={() => setHowOpen(false)}
        eyebrow="Gift orders"
        title="How gifting works"
        description="Send a physical or digital gift and keep track of its progress from your order list."
        closeLabel="Close how it works"
        footer={
          <>
            <p>Check the gift details and delivery country before you pay. Pending orders can be cancelled for a wallet refund.</p>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setHowOpen(false)}
                className="min-h-10 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover"
              >
                Got it
              </button>
            </div>
          </>
        }
      >
        <ol className="space-y-4">
          {[
            {
              title: "Choose a gift",
              body: "Browse the available gifts and check the description, price, delivery type, estimated timing, and supported countries.",
            },
            {
              title: "Add recipient details",
              body: "Enter the recipient's contact and delivery information. Add an optional sender name, message, or preferred delivery date.",
            },
            {
              title: "Review and pay",
              body: "Confirm the order details, then pay the listed price from your wallet. We show the wallet balance before you place the order.",
            },
            {
              title: "Follow your order",
              body: "Check Sent gifts for status updates. Physical gifts may include tracking; digital gifts show delivery details when available.",
            },
          ].map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-extrabold text-primary">
                {index + 1}
              </span>
              <div>
                <h3 className="text-xs font-extrabold text-txt">{step.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Modal>

      <ConfirmationModal
        open={orderToCancel !== null}
        title="Cancel this gift order?"
        description={
          orderToCancel
            ? `Cancel "${orderToCancel.title}" and return ${formatMoney(orderToCancel.amountCents)} to your wallet?`
            : ""
        }
        confirmLabel="Cancel gift order"
        cancelLabel="Keep order"
        busyLabel="Cancelling..."
        variant="danger"
        busy={orderToCancel !== null && updatingReference === orderToCancel.reference}
        onConfirm={confirmGiftCancellation}
        onCancel={() => setOrderToCancel(null)}
      />
    </div>
  );
}
