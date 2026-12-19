"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  Loader2,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import clsx from "clsx";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHero } from "@/components/dashboard/page-hero";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { PremiumCatalogResponse, PremiumOrderSummary } from "@/lib/premium-types";

type PremiumService = PremiumCatalogResponse["categories"][number]["services"][number];
type PremiumPlan = PremiumService["plans"][number];
type PremiumTab = "browse" | "orders" | "queue";
type PremiumSort = "recommended" | "name" | "price-asc" | "price-desc";

function getStartingPriceCents(service: Pick<PremiumService, "plans">): number {
  return Math.min(...service.plans.map((plan) => plan.priceCents + (plan.serviceFeeCents ?? 0)));
}

async function fetchOrders(scope?: "queue"): Promise<{ orders: PremiumOrderSummary[]; isAdmin: boolean }> {
  const response = await fetch(`/api/premium/orders${scope ? "?scope=queue" : ""}`, { cache: "no-store" });
  const data = await response.json() as { error?: string; orders?: PremiumOrderSummary[]; isAdmin?: boolean };
  if (!response.ok) throw new Error(data.error ?? "Could not load subscription orders.");
  return { orders: data.orders ?? [], isAdmin: data.isAdmin ?? false };
}

function estimateLabel(minutes: number | null): string {
  if (!minutes || minutes < 60) return "Usually within an hour";
  const hours = Math.ceil(minutes / 60);
  return `Usually within ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function PremiumHubPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<PremiumCatalogResponse["categories"]>([]);
  const [checkoutAvailable, setCheckoutAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [tab, setTab] = useState<PremiumTab>("browse");
  const [activeCategory, setActiveCategory] = useState("");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState<PremiumSort>("recommended");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [orders, setOrders] = useState<PremiumOrderSummary[]>([]);
  const [queue, setQueue] = useState<PremiumOrderSummary[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [queueLoaded, setQueueLoaded] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState("");
  const [selectedService, setSelectedService] = useState<PremiumService | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [checkoutStep, setCheckoutStep] = useState(1);
  const [recipient, setRecipient] = useState<Record<string, string>>({});
  const [region, setRegion] = useState("");
  const [checks, setChecks] = useState<boolean[]>([]);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [howOpen, setHowOpen] = useState(false);
  const [fulfillmentNotes, setFulfillmentNotes] = useState<Record<string, string>>({});
  const checkoutCloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [catalogResponse, orderData] = await Promise.all([
          fetch("/api/premium", { cache: "no-store" }),
          fetchOrders(),
        ]);
        const catalogData = await catalogResponse.json() as PremiumCatalogResponse & {
          error?: string;
          checkoutAvailable?: boolean;
        };
        if (!catalogResponse.ok) throw new Error(catalogData.error ?? "Could not load subscriptions.");
        if (!active) return;
        setCategories(catalogData.categories ?? []);
        setCheckoutAvailable(catalogData.checkoutAvailable ?? false);
        setOrders(orderData.orders);
        setIsAdmin(orderData.isAdmin);
      } catch (error) {
        if (active) setPageError(errorMessage(error, "Could not load premium subscriptions."));
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedService) return;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedService(null);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    checkoutCloseRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedService]);

  const services = useMemo(
    () => categories.flatMap((category) => category.services.map((service) => ({ ...service, categoryName: category.name, categorySlug: category.slug }))),
    [categories],
  );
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
  const term = search.trim().toLowerCase();
  const visibleServices = services
    .filter((service) => {
      const matchesSearch = !term || `${service.name} ${service.shortDescription} ${service.categoryName}`.toLowerCase().includes(term);
      const matchesCategory = !activeCategory || service.categorySlug === activeCategory;
      const startingPrice = getStartingPriceCents(service);
      const matchesMinPrice = minPriceCents === null || Number.isNaN(minPriceCents) || startingPrice >= minPriceCents;
      const matchesMaxPrice = maxPriceCents === null || Number.isNaN(maxPriceCents) || startingPrice <= maxPriceCents;
      return matchesSearch && matchesCategory && matchesMinPrice && matchesMaxPrice;
    })
    .sort((a, b) => {
      if (sort === "price-asc") return getStartingPriceCents(a) - getStartingPriceCents(b);
      if (sort === "price-desc") return getStartingPriceCents(b) - getStartingPriceCents(a);
      if (sort === "name") return a.name.localeCompare(b.name);
      return 0;
    });
  const activeFilters = [
    activeCategory
      ? {
          label: categories.find((category) => category.slug === activeCategory)?.name ?? activeCategory,
          clear: () => setActiveCategory(""),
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
  const activeFilterCount = activeFilters.length;
  const hasActiveFilters = Boolean(search.trim()) || activeFilterCount > 0;
  const clearFilters = () => {
    setSearch("");
    setSort("recommended");
    setActiveCategory("");
    setMinPrice("");
    setMaxPrice("");
  };
  const selectedPlan = selectedService?.plans.find((plan) => plan.id === selectedPlanId) ?? null;
  const selectedGuide = selectedService?.activationGuide;

  async function loadQueue() {
    try {
      const data = await fetchOrders("queue");
      setQueue(data.orders);
      setQueueLoaded(true);
    } catch (error) {
      toast(errorMessage(error, "Could not load the fulfilment queue."), "error");
    }
  }

  function openPurchase(service: PremiumService) {
    if (!checkoutAvailable) {
      toast("Premium checkout is temporarily unavailable. Please contact support.", "error");
      return;
    }
    setSelectedService(service);
    setSelectedPlanId(service.plans[0]?.id ?? "");
    setCheckoutStep(1);
    setRecipient({});
    setRegion("");
    setChecks([]);
    setCheckoutError("");
    setIdempotencyKey(crypto.randomUUID());
  }

  function closePurchase() {
    if (checkoutBusy) return;
    setSelectedService(null);
    setCheckoutStep(1);
    setCheckoutError("");
  }

  function choosePlan(plan: PremiumPlan) {
    setSelectedPlanId(plan.id);
    setRecipient({});
    setRegion("");
    setChecks([]);
    setCheckoutError("");
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedService || !selectedPlan) return;
    setCheckoutBusy(true);
    setCheckoutError("");
    try {
      const response = await fetch("/api/premium", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlan.id,
          idempotencyKey,
          recipient,
          ...(region ? { region } : {}),
        }),
      });
      const data = await response.json() as {
        error?: string;
        order?: Pick<PremiumOrderSummary, "id" | "serviceOrderId" | "reference" | "title" | "primaryIdentifierMasked" | "amountCents" | "status" | "createdAt">;
      };
      if (!response.ok) throw new Error(data.error ?? "Could not place the subscription order.");
      if (!data.order) throw new Error("The order was accepted, but its confirmation could not be read. Check My orders before retrying.");
      const createdOrder: PremiumOrderSummary = {
        ...data.order,
        serviceName: selectedService.name,
        imageUrl: selectedService.imageUrl,
        color: selectedService.color,
        planName: selectedPlan.name,
        currencyCode: selectedPlan.currencyCode,
        orderStatus: "processing",
        estimatedFulfillmentMinutes: selectedPlan.estimatedFulfillmentMinutes,
      };
      setOrders((current) => [createdOrder, ...current.filter((order) => order.id !== createdOrder.id)]);
      setTab("orders");
      setSelectedService(null);
      toast("Order placed and queued for fulfilment.", "success");
      try {
        const updated = await fetchOrders();
        setOrders(updated.orders);
        setIsAdmin(updated.isAdmin);
      } catch {
        toast(`Order ${data.order?.reference ?? ""} was placed, but the order list could not be refreshed.`, "error");
      }
    } catch (error) {
      setCheckoutError(errorMessage(error, "Could not place the subscription order."));
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function updateOrder(order: PremiumOrderSummary, action: "cancel" | "start" | "complete", scope: "orders" | "queue") {
    if (action === "cancel" && !window.confirm("Cancel this queued order and refund your wallet?")) return;
    setBusyOrderId(order.id);
    try {
      const response = await fetch(`/api/premium/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note: fulfillmentNotes[order.id] ?? "" }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update this order.");
      if (scope === "queue") {
        const updated = await fetchOrders("queue");
        setQueue(updated.orders);
      } else {
        const updated = await fetchOrders();
        setOrders(updated.orders);
      }
      toast(action === "cancel" ? "Order cancelled and refunded." : "Order status updated.", "success");
    } catch (error) {
      toast(errorMessage(error, "Could not update this order."), "error");
    } finally {
      setBusyOrderId("");
    }
  }

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Account upgrades"
        icon="sparkles"
        title="Premium subscriptions"
        description="Choose a plan, submit only the account details required, and track fulfilment from your orders."
        actions={
          <button
            type="button"
            onClick={() => setHowOpen(true)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/35 px-4 text-xs font-extrabold text-white transition hover:bg-white/10"
          >
            <CircleHelp className="size-4" /> How it works
          </button>
        }
      />

      <nav className="flex gap-1 overflow-x-auto border-b border-line" aria-label="Premium subscriptions">
        {([
          ["browse", "Browse subscriptions"],
          ["orders", `My orders (${orders.length})`],
          ...(isAdmin ? [["queue", "Fulfilment queue"] as const] : []),
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setTab(value);
              if (value === "queue" && !queueLoaded) void loadQueue();
            }}
            className={clsx(
              "-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 px-4 text-xs font-extrabold transition",
              tab === value ? "border-primary text-primary" : "border-transparent text-muted hover:text-txt",
            )}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "browse" && (
        <section className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-soft sm:flex-row sm:items-center">
            <div className="relative w-full flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search subscriptions..."
                aria-label="Search subscriptions"
                className="h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-sm text-txt outline-none transition focus:border-primary"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <button
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="premium-subscription-filters"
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
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "recommended" || value === "name" || value === "price-asc" || value === "price-desc") {
                    setSort(value);
                  }
                }}
                aria-label="Sort subscriptions"
                className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold text-txt outline-none focus:border-primary sm:min-w-48 sm:flex-none"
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
              id="premium-subscription-filters"
              className="grid gap-4 rounded-2xl border border-line bg-surface p-4 shadow-soft sm:grid-cols-2"
            >
              <label className="block">
                <span className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-muted">Category</span>
                <select
                  value={activeCategory}
                  onChange={(event) => setActiveCategory(event.target.value)}
                  aria-label="Subscription category"
                  className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold text-txt outline-none focus:border-primary"
                >
                  <option value="">All categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.slug}>{category.name}</option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend className="mb-2 text-xs font-extrabold uppercase tracking-wider text-muted">
                  Starting price range
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={minPrice}
                    onChange={(event) => setMinPrice(event.target.value)}
                    placeholder="Min"
                    aria-label="Minimum subscription price"
                    className="h-10 min-w-0 rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold text-txt outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={maxPrice}
                    onChange={(event) => setMaxPrice(event.target.value)}
                    placeholder="Max"
                    aria-label="Maximum subscription price"
                    className="h-10 min-w-0 rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold text-txt outline-none focus:border-primary"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-muted">Prices are in USD. Filters use the lowest plan price.</p>
              </fieldset>
            </div>
          )}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2" aria-label="Active subscription filters">
              {search.trim() && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary-ink hover:bg-surface-2"
                >
                  “{search.trim()}” <X className="size-3.5" />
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
                className="min-h-8 rounded-full px-3 text-xs font-extrabold text-muted underline underline-offset-4 hover:text-txt"
              >
                Clear all
              </button>
            </div>
          )}
          {priceFilterError && (
            <p role="alert" className="text-xs font-semibold text-danger">
              Enter valid prices and make sure the minimum does not exceed the maximum.
            </p>
          )}
          {!loading && !pageError && (
            <p className="text-xs font-semibold text-muted">
              Showing {visibleServices.length} {visibleServices.length === 1 ? "subscription" : "subscriptions"}
            </p>
          )}

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-64 animate-pulse rounded-3xl border border-line bg-surface" />)}
            </div>
          ) : pageError ? (
            <EmptyState icon={Sparkles} title="Subscriptions are unavailable" description={pageError} />
          ) : visibleServices.length === 0 ? (
            <EmptyState icon={Search} title="No subscriptions match" description="Try another service name, category, or price range." />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleServices.map((service) => {
                const lowestPrice = getStartingPriceCents(service);
                const brandColor = /^#[0-9a-f]{6}$/i.test(service.color) ? service.color : "#16a34a";
                return (
                  <article key={service.id} className="group flex min-h-60 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft transition hover:border-primary/40 hover:shadow-lift">
                    <div
                      className="flex items-center gap-3 px-4 pb-3 pt-4"
                      style={{ background: `linear-gradient(135deg, ${brandColor}24, transparent 75%)` }}
                    >
                      <div className="size-12 shrink-0 overflow-hidden rounded-xl shadow-soft">
                        <Image src={service.imageUrl} alt="" width={48} height={48} className="size-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-sm font-extrabold text-txt">{service.name}</h2>
                        <p className="truncate text-[11px] font-semibold text-muted">{service.categoryName}</p>
                      </div>
                      {service.featured && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-1 text-[10px] font-extrabold text-primary">Popular</span>}
                    </div>

                    <div className="flex flex-1 flex-col gap-3 px-4 pb-4">
                      <p className="line-clamp-2 min-h-8 text-xs leading-relaxed text-muted">{service.shortDescription}</p>
                      <div className="flex flex-wrap gap-1.5" aria-label="Available subscription durations">
                        {service.plans.slice(0, 4).map((plan) => (
                          <span key={plan.id} className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10px] font-bold text-txt">
                            {plan.durationLabel}
                          </span>
                        ))}
                      </div>
                      <div className="mt-auto flex items-end justify-between gap-3 pt-1">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">From</p>
                          <p className="text-lg font-extrabold tabular-nums text-txt">{formatMoney(lowestPrice)}</p>
                        </div>
                        <button
                          type="button"
                          disabled={!checkoutAvailable}
                          onClick={() => openPurchase(service)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-bold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Choose plan <ChevronRight className="size-3.5" />
                        </button>
                      </div> 
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === "orders" && (
        <OrdersList
          orders={orders}
          busyOrderId={busyOrderId}
          onCancel={(order) => updateOrder(order, "cancel", "orders")}
        />
      )}

      {tab === "queue" && isAdmin && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-amber-300/50 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">
            Confirm the subscription has actually been activated before marking an order fulfilled. Never request customer passwords or login codes.
          </div>
          {queue.map((order) => (
            <article key={order.id} className="rounded-3xl border border-line bg-surface p-4 shadow-soft sm:p-5">
              <div className="flex flex-wrap items-start gap-3">
                <Image src={order.imageUrl} alt="" width={48} height={48} className="size-12 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="mono text-[10px] font-extrabold text-primary">{order.reference}</p>
                  <h3 className="mt-0.5 text-sm font-extrabold text-txt">{order.title}</h3>
                  <p className="text-xs text-muted">{order.planName} · {formatDateTime(order.createdAt)}</p>
                </div>
                <StatusBadge status={order.status} />
              </div>
              <div className="mt-4 grid gap-2 rounded-2xl bg-surface-2 p-3 sm:grid-cols-2">
                {Object.entries(order.recipient ?? {}).map(([key, value]) => (
                  <p key={key} className="break-all text-xs text-txt">
                    <span className="font-bold capitalize text-muted">{key.replaceAll("_", " ")}: </span>{value}
                  </p>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-bold text-txt">{formatMoney(order.amountCents)} · {estimateLabel(order.estimatedFulfillmentMinutes)}</p>
                <div className="flex flex-wrap gap-2">
                  {order.status === "queued" && (
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => updateOrder(order, "start", "queue")}
                      className="min-h-10 rounded-xl border border-line px-3.5 text-xs font-extrabold text-txt transition hover:bg-surface-2 disabled:opacity-50"
                    >
                      {busyOrderId === order.id ? <Loader2 className="size-4 animate-spin" /> : "Start fulfilment"}
                    </button>
                  )}
                  {order.status === "processing" && (
                    <>
                      <input
                        value={fulfillmentNotes[order.id] ?? ""}
                        onChange={(event) => setFulfillmentNotes((current) => ({ ...current, [order.id]: event.target.value }))}
                        maxLength={500}
                        placeholder="Optional customer update"
                        aria-label={`Customer update for ${order.reference}`}
                        className="min-h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-xs text-txt outline-none focus:border-primary sm:max-w-xs"
                      />
                      <button
                        type="button"
                        disabled={busyOrderId === order.id}
                        onClick={() => updateOrder(order, "complete", "queue")}
                        className="min-h-10 rounded-xl bg-primary px-3.5 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:opacity-50"
                      >
                        {busyOrderId === order.id ? <Loader2 className="size-4 animate-spin" /> : "Confirm fulfilled"}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
          {queueLoaded && queue.length === 0 && (
            <EmptyState icon={BadgeCheck} title="Queue is clear" description="There are no queued or processing subscription orders." />
          )}
        </section>
      )}

      {selectedService && selectedPlan && selectedGuide && (
        <div
          className="fixed inset-0 z-[70] flex min-h-dvh items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={closePurchase}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="premium-checkout-title"
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift sm:rounded-2xl"
          >
            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary">Secure checkout · Step {checkoutStep} of 3</p>
                <h2 id="premium-checkout-title" className="mt-1 text-xl font-extrabold text-txt">{selectedService.name}</h2>
                <p className="mt-1 text-xs text-muted">{selectedPlan.durationLabel} · {formatMoney(selectedPlan.priceCents + (selectedPlan.serviceFeeCents ?? 0))}</p>
              </div>
              <button
                ref={checkoutCloseRef}
                type="button"
                onClick={closePurchase}
                aria-label="Close checkout"
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-surface-2 hover:text-txt"
              >
                <X className="size-4" />
              </button>
            </header>

            <form onSubmit={placeOrder} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
                {checkoutStep === 1 && (
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-txt">Choose your plan</h3>
                      <p className="mt-1 text-xs text-muted">Prices are shown before payment. Your wallet is charged only when you place the order.</p>
                    </div>
                    {selectedService.plans.map((plan) => (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => choosePlan(plan)}
                        className={clsx("flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition", selectedPlanId === plan.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-line bg-surface hover:border-primary/40")}
                      >
                        <span>
                          <span className="block text-sm font-extrabold text-txt">{plan.durationLabel}</span>
                          <span className="mt-0.5 block text-xs text-muted">{estimateLabel(plan.estimatedFulfillmentMinutes)}</span>
                        </span>
                        <span className="text-sm font-extrabold tabular-nums text-txt">{formatMoney(plan.priceCents + (plan.serviceFeeCents ?? 0))}</span>
                      </button>
                    ))}
                    <div className="rounded-2xl bg-surface-2 p-4 text-xs leading-relaxed text-muted">
                      <p className="font-extrabold text-txt">Before you continue</p>
                      <ul className="mt-2 list-disc space-y-1 pl-4">
                        {selectedService.eligibilityRules.map((rule) => <li key={rule}>{rule}</li>)}
                      </ul>
                    </div>
                  </div>
                )}

                {checkoutStep === 2 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-sm font-extrabold text-txt">Account details</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted">Only provide the public account information requested below. Passwords and login codes are never needed.</p>
                    </div>
                    <div className="space-y-4">
                      {selectedPlan.recipientFields.map((field) => (
                        <label key={field.key} className="grid gap-1.5">
                          <span className="text-xs font-bold text-txt">{field.label}{field.required && <span className="text-danger-ink"> *</span>}</span>
                          <input
                            required={field.required}
                            type={field.type === "email" ? "email" : "text"}
                            inputMode={field.type === "phone" ? "tel" : undefined}
                            value={recipient[field.key] ?? ""}
                            onChange={(event) => setRecipient((current) => ({ ...current, [field.key]: event.target.value }))}
                            placeholder={field.placeholder}
                            maxLength={field.max ?? 255}
                            autoComplete="off"
                            className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt outline-none transition focus:border-primary"
                          />
                          {field.help && <span className="text-[11px] leading-relaxed text-muted">{field.help}</span>}
                        </label>
                      ))}
                    </div>
                    {(selectedPlan.supportedRegions?.length ?? 0) > 0 && (
                      <label className="grid gap-1.5">
                        <span className="text-xs font-bold text-txt">Country or region</span>
                        <select
                          required
                          value={region}
                          onChange={(event) => setRegion(event.target.value)}
                          className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt outline-none focus:border-primary"
                        >
                          <option value="">Choose a region</option>
                          {selectedPlan.supportedRegions?.map((code) => <option key={code} value={code}>{code}</option>)}
                        </select>
                      </label>
                    )}
                    {selectedGuide.checklist.length > 0 && (
                      <fieldset className="space-y-2.5">
                        <legend className="mb-2 text-xs font-extrabold text-txt">Please confirm each item</legend>
                        {selectedGuide.checklist.map((item, index) => (
                          <label key={item} className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted">
                            <input
                              type="checkbox"
                              checked={checks[index] ?? false}
                              onChange={(event) => setChecks((current) => {
                                const next = [...current];
                                next[index] = event.target.checked;
                                return next;
                              })}
                              className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
                            />
                            {item}
                          </label>
                        ))}
                      </fieldset>
                    )}
                    {selectedService.restrictions && (
                      <p className="rounded-xl border border-amber-300/50 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">{selectedService.restrictions}</p>
                    )}
                  </div>
                )}

                {checkoutStep === 3 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-extrabold text-txt">Review your order</h3>
                      <p className="mt-1 text-xs text-muted">Your account details are encrypted and only shared with authorized fulfilment staff.</p>
                    </div>
                    <div className="rounded-2xl border border-line bg-surface-2 p-4">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-muted">Subscription</span>
                        <span className="text-right font-bold text-txt">{selectedService.name} · {selectedPlan.durationLabel}</span>
                      </div>
                      {selectedPlan.recipientFields.map((field) => (
                        <div key={field.key} className="mt-3 flex items-start justify-between gap-3 text-xs">
                          <span className="text-muted">{field.label}</span>
                          <span className="break-all text-right font-bold text-txt">{recipient[field.key] || "Not provided"}</span>
                        </div>
                      ))}
                      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
                        <span className="font-extrabold text-txt">Total</span>
                        <span className="font-extrabold tabular-nums text-txt">{formatMoney(selectedPlan.priceCents + (selectedPlan.serviceFeeCents ?? 0))}</span>
                      </div>
                    </div>
                    <p className="flex items-start gap-2 rounded-xl bg-primary/5 p-3 text-xs leading-relaxed text-muted">
                      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" />
                      The order will be queued for manual fulfilment. We do not generate activation codes or claim completion until the subscription is actually arranged.
                    </p>
                  </div>
                )}

                {checkoutError && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-xs font-bold text-danger-ink">{checkoutError}</p>}
              </div>

              <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-line bg-surface-2/50 px-5 py-4 sm:flex-row sm:justify-between sm:px-6">
                {checkoutStep > 1 ? (
                  <button type="button" onClick={() => { setCheckoutStep((step) => step - 1); setCheckoutError(""); }} className="min-h-11 rounded-xl border border-line px-4 text-xs font-extrabold text-txt transition hover:bg-surface">
                    Back
                  </button>
                ) : <span />}
                {checkoutStep < 3 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (checkoutStep === 2 && checks.some((checked) => !checked)) {
                        setCheckoutError("Please confirm each account-details checklist item.");
                        return;
                      }
                      if (checkoutStep === 2 && selectedPlan.recipientFields.some((field) => field.required && !recipient[field.key]?.trim())) {
                        setCheckoutError("Complete the required account details before continuing.");
                        return;
                      }
                      if (checkoutStep === 2 && selectedPlan.supportedRegions?.length && !region) {
                        setCheckoutError("Choose a supported country or region before continuing.");
                        return;
                      }
                      setCheckoutError("");
                      setCheckoutStep((step) => step + 1);
                    }}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover"
                  >
                    Continue <ChevronRight className="size-4" />
                  </button>
                ) : (
                  <button type="submit" disabled={checkoutBusy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">
                    {checkoutBusy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                    Pay {formatMoney(selectedPlan.priceCents + (selectedPlan.serviceFeeCents ?? 0))} from wallet
                  </button>
                )}
              </footer>
            </form>
          </section>
        </div>
      )}

      <Modal
        open={howOpen}
        onClose={() => setHowOpen(false)}
        eyebrow="Subscription orders"
        title="How it works"
        description="Choose carefully and follow progress from your order list."
        closeLabel="Close how it works"
        footer={
          <>
            <p className="flex items-start gap-2 text-danger-ink">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              <span>Greenland is not affiliated with the subscription brands. Never send passwords, one-time codes, recovery codes, or payment screenshots to anyone.</span>
            </p>
            <p className="mt-3">Need help? <Link href="/dashboard/support" className="font-extrabold text-primary underline underline-offset-2">Contact support</Link>.</p>
          </>
        }
      >
        <ol className="space-y-4">
          {[
            { title: "Choose a service and plan", body: "Review the duration, eligibility, price, and estimated fulfilment time before selecting a subscription." },
            { title: "Enter the account details requested", body: "Provide only the username, linked phone number, or public profile link requested for that service. Never share passwords or login codes." },
            { title: "Pay securely from your wallet", body: "The plan price is looked up on the server and charged from your wallet. Your order is saved in a queued state for fulfilment." },
            { title: "Track fulfilment in My orders", body: "Follow status updates. You may cancel a queued order for a wallet refund; once fulfilment starts, contact support if you need help." },
          ].map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-extrabold text-primary">{index + 1}</span>
              <div>
                <h3 className="text-xs font-extrabold text-txt">{step.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Modal>
    </div>
  );
}

function StatusBadge({ status }: { status: PremiumOrderSummary["status"] }) {
  const label = status === "queued" ? "Queued" : status === "processing" ? "In progress" : status === "completed" ? "Fulfilled" : "Cancelled";
  return (
    <span className={clsx(
      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold",
      status === "completed" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" :
        status === "processing" ? "bg-blue-500/10 text-blue-700 dark:text-blue-300" :
          status === "cancelled" ? "bg-surface-2 text-muted" : "bg-amber-500/10 text-amber-800 dark:text-amber-200",
    )}>
      {status === "completed" ? <BadgeCheck className="size-3" /> : status === "processing" ? <Clock3 className="size-3" /> : null}
      {label}
    </span>
  );
}

function OrdersList({
  orders,
  busyOrderId,
  onCancel,
}: {
  orders: PremiumOrderSummary[];
  busyOrderId: string;
  onCancel: (order: PremiumOrderSummary) => void;
}) {
  if (orders.length === 0) {
    return (
      <div className="rounded-3xl border border-line bg-surface shadow-soft">
        <EmptyState variant="inline" icon={Sparkles} title="No subscription orders yet" description="Choose a plan from Browse subscriptions and your orders will appear here." />
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {orders.map((order) => (
        <li key={order.id} className="rounded-3xl border border-line bg-surface p-4 shadow-soft sm:p-5">
          <div className="flex items-start gap-3">
            <Image src={order.imageUrl} alt="" width={48} height={48} className="size-12 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mono text-[10px] font-extrabold text-primary">{order.reference}</span>
                <StatusBadge status={order.status} />
              </div>
              <h2 className="mt-1 break-words text-sm font-extrabold text-txt">{order.title}</h2>
              <p className="mt-1 text-xs text-muted">{order.planName} · Account {order.primaryIdentifierMasked}</p>
            </div>
            <p className="shrink-0 text-sm font-extrabold tabular-nums text-txt">{formatMoney(order.amountCents)}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <div>
              <p className="text-[11px] text-muted">{formatDateTime(order.createdAt)}</p>
              {order.status === "queued" && <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-muted"><Clock3 className="size-3" /> {estimateLabel(order.estimatedFulfillmentMinutes)}</p>}
            </div>
            {order.status === "queued" && (
              <button
                type="button"
                disabled={busyOrderId === order.id}
                onClick={() => onCancel(order)}
                className="min-h-9 rounded-lg border border-line px-3 text-[11px] font-extrabold text-muted transition hover:border-danger-ink/40 hover:text-danger-ink disabled:opacity-50"
              >
                {busyOrderId === order.id ? <Loader2 className="size-4 animate-spin" /> : "Cancel order"}
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
