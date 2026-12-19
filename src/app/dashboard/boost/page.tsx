"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Check,
  Clock3,
  HelpCircle,
  Loader2,
  RefreshCw,
  Rocket,
  Search,
  X,
} from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Modal } from "@/components/ui/modal";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface BoostPlatform {
  code: string;
  name: string;
  color: string;
  image: string;
  placeholder: string;
}

interface BoostService {
  id: string;
  name: string;
  platformCode: string;
  platformName: string;
  platformColor: string;
  platformImage: string;
  platformPlaceholder: string;
  serviceType: string;
  pricePerThousandCents: number;
  currencyCode: string;
  minQuantity: number;
  maxQuantity: number;
  refillSupported: boolean;
  cancelSupported: boolean;
}

interface BoostOrder {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  amountCents: number;
  status: string;
  details: Record<string, unknown>;
  createdAt: string;
  boost: {
    status: string;
    providerStatus: string | null;
    quantity: number;
    deliveredQuantity: number;
    remainingQuantity: number | null;
    lastCheckedAt: string | null;
    providerConfirmed: boolean;
  };
}

type QuoteState = { serviceId: string; quantity: number; amountCents: number; currency: string };

const SERVICE_LABELS: Record<string, string> = {
  followers: "Followers",
  likes: "Likes",
  views: "Views",
  comments: "Comments",
  subscribers: "Subscribers",
  shares: "Shares",
  other: "Other",
};

const FINAL_STATUSES = new Set(["completed", "partial", "failed", "cancelled", "refunded"]);

function serviceTypeLabel(value: string) {
  return SERVICE_LABELS[value] ?? value.replaceAll("_", " ");
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ");
}

export default function BoostHubPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<"new" | "orders">("new");
  const [platforms, setPlatforms] = useState<BoostPlatform[]>([]);
  const [services, setServices] = useState<BoostService[]>([]);
  const [orders, setOrders] = useState<BoostOrder[]>([]);
  const [platformCode, setPlatformCode] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [search, setSearch] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [quantity, setQuantity] = useState(1000);
  const [quoteResult, setQuoteResult] = useState<QuoteState | null>(null);
  const [quoteLoadingKey, setQuoteLoadingKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshingId, setRefreshingId] = useState("");
  const [howOpen, setHowOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [catalogReady, setCatalogReady] = useState(false);
  const [ordersEnabled, setOrdersEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");

  const activePlatformCode = platformCode || platforms[0]?.code || "";
  const selectedPlatform = platforms.find((item) => item.code === activePlatformCode);
  const platformServices = useMemo(
    () => services.filter((item) => item.platformCode === activePlatformCode),
    [services, activePlatformCode],
  );
  const serviceTypes = useMemo(
    () => [...new Set(platformServices.map((item) => item.serviceType))],
    [platformServices],
  );
  const activeServiceType = serviceTypes.includes(serviceType) ? serviceType : serviceTypes[0] ?? "";
  const typeServices = useMemo(
    () => platformServices.filter((item) => !activeServiceType || item.serviceType === activeServiceType),
    [platformServices, activeServiceType],
  );
  const visibleServices = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return typeServices.filter((item) => !needle || item.name.toLowerCase().includes(needle));
  }, [typeServices, search]);
  const activeServiceId = typeServices.some((item) => item.id === serviceId) ? serviceId : typeServices[0]?.id ?? "";
  const selectedService = services.find((item) => item.id === activeServiceId) ?? null;
  const effectiveQuantity = selectedService
    ? quantity < selectedService.minQuantity || quantity > selectedService.maxQuantity
      ? selectedService.minQuantity
      : quantity
    : quantity;
  const quoteKey = selectedService ? `${selectedService.id}:${effectiveQuantity}` : "";
  const quote = quoteResult && quoteResult.serviceId === selectedService?.id && quoteResult.quantity === effectiveQuantity
    ? quoteResult
    : null;
  const quoteBusy = Boolean(quoteKey) && quoteLoadingKey === quoteKey;

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [catalogResponse, ordersResponse] = await Promise.all([
          fetch("/api/boost/catalog", { cache: "no-store" }),
          fetch("/api/boost/orders", { cache: "no-store" }),
        ]);
        const [catalog, orderData] = await Promise.all([catalogResponse.json(), ordersResponse.json()]);
        if (!catalogResponse.ok) throw new Error(catalog.error || "Could not load boost services.");
        if (!ordersResponse.ok) throw new Error(orderData.error || "Could not load boost orders.");
        if (!active) return;
        setPlatforms(catalog.platforms ?? []);
        setServices(catalog.services ?? []);
        setOrders(orderData.orders ?? []);
        setCatalogReady(catalog.catalogReady === true);
        setOrdersEnabled(catalog.ordersEnabled === true);
        setCatalogError("");
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : "Could not load the boost catalogue.";
        setCatalogError(message);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedService || effectiveQuantity < selectedService.minQuantity || effectiveQuantity > selectedService.maxQuantity) return;
    const controller = new AbortController();
    const requestKey = `${selectedService.id}:${effectiveQuantity}`;
    const timer = window.setTimeout(async () => {
      setQuoteLoadingKey(requestKey);
      try {
        const response = await fetch("/api/boost/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ serviceId: selectedService.id, quantity: effectiveQuantity }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not calculate the order total.");
        setQuoteResult({
          serviceId: selectedService.id,
          quantity: effectiveQuantity,
          amountCents: data.totalCents,
          currency: data.currency,
        });
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error instanceof Error) setCatalogError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setQuoteLoadingKey((current) => current === requestKey ? "" : current);
        }
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [selectedService, effectiveQuantity]);

  useEffect(() => {
    if (!reviewOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) setReviewOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reviewOpen, busy]);

  const choosePlatform = (code: string) => {
    setPlatformCode(code);
    setServiceType("");
    setServiceId("");
    setSearch("");
  };

  const refreshOrders = async () => {
    const response = await fetch("/api/boost/orders", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not refresh order history.");
    setOrders(data.orders ?? []);
  };

  const refreshOrder = async (order: BoostOrder) => {
    setRefreshingId(order.id);
    try {
      const response = await fetch(`/api/boost/orders/${order.id}/refresh`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not refresh this order.");
      if (data.order) {
        setOrders((current) => current.map((item) => item.id === order.id ? data.order : item));
      }
      toast(data.message || "Order status updated.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not refresh this order.", "error");
    } finally {
      setRefreshingId("");
    }
  };

  const submitOrder = async () => {
    if (!selectedService || !quote || !targetUrl.trim()) return;
    setBusy(true);
    try {
      const response = await fetch("/api/boost/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: selectedService.id,
          quantity: effectiveQuantity,
          targetUrl: targetUrl.trim(),
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const data = await response.json();
      if (data.order) {
        setOrders((current) => [data.order, ...current.filter((item) => item.id !== data.order.id)]);
        setReviewOpen(false);
        setTargetUrl("");
        setAcknowledged(false);
        setTab("orders");
      }
      if (response.status === 202) {
        toast(data.message || "The provider response is being checked. Do not place this order again.", "info");
      } else if (response.status === 502 && data.order) {
        toast(data.error || "Provider rejected the order; your wallet was refunded.", "error");
      } else if (!response.ok) {
        toast(data.error || "Order could not be placed.", "error");
      } else {
        toast(`Order ${data.order.reference} accepted for processing.`, "success");
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not submit the order.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Social promotion"
        icon="rocket"
        title="Social media boosting"
        description="Browse reviewed services, get a server-calculated quote and track provider-confirmed delivery. We never ask for your password."
        actions={
          <>
            <button
              type="button"
              onClick={() => setHowOpen(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20"
            >
              <HelpCircle className="size-4" /> How it works
            </button>
          </>
        }
      />

      {catalogError && (
        <div role="alert" className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {catalogError}
        </div>
      )}

      <nav className="flex gap-1 border-b border-line" aria-label="Boost sections">
        {(["new", "orders"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={clsx(
              "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-xs font-extrabold transition",
              tab === item ? "border-primary text-primary" : "border-transparent text-muted hover:text-txt",
            )}
          >
            {item === "new" ? "New order" : `Order history (${orders.length})`}
          </button>
        ))}
      </nav>

      {tab === "new" ? (
        loading ? (
          <div className="flex min-h-64 items-center justify-center rounded-3xl border border-line bg-surface">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : services.length === 0 ? (
          <div className="space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-soft">
            <EmptyState
              variant="inline"
              icon={Rocket}
              title="No reviewed services available"
              description={
                catalogReady
                  ? "Provider listings appear here only after an administrator reviews the platform, policy and test order."
                  : "This catalogue is not connected yet. Services will appear after the provider credentials are configured, imported and reviewed."
              }
            />
            {ordersEnabled === false && (
              <p className="text-center text-xs text-muted">Checkout remains disabled until provider configuration and resale approval are complete.</p>
            )}
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-5">
              <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6" aria-labelledby="boost-platform-heading">
                <div className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-extrabold text-white">1</span>
                  <div>
                    <h2 id="boost-platform-heading" className="text-sm font-extrabold text-txt">Choose a platform</h2>
                    <p className="mt-0.5 text-xs text-muted">Only platforms with reviewed services are shown.</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {platforms.map((platform) => (
                    <button
                      key={platform.code}
                      type="button"
                      onClick={() => choosePlatform(platform.code)}
                      aria-pressed={activePlatformCode === platform.code}
                      className={clsx(
                        "flex min-h-20 items-center gap-3 rounded-2xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        activePlatformCode === platform.code
                          ? "border-primary bg-primary-soft ring-1 ring-primary/20"
                          : "border-line bg-surface hover:border-primary/40 hover:bg-surface-2",
                      )}
                    >
                      <Image src={platform.image} alt="" width={40} height={40} className="size-10 shrink-0 rounded-xl" />
                      <span className="text-xs font-extrabold text-txt">{platform.name}</span>
                      {activePlatformCode === platform.code && <Check className="ml-auto size-4 shrink-0 text-primary" />}
                    </button>
                  ))}
                </div>
              </section>

              <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6" aria-labelledby="boost-service-heading">
                <div className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-extrabold text-white">2</span>
                  <div>
                    <h2 id="boost-service-heading" className="text-sm font-extrabold text-txt">Choose a service</h2>
                    <p className="mt-0.5 text-xs text-muted">Compare limits, support options and the current quote.</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {serviceTypes.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setServiceType(type)}
                        aria-pressed={activeServiceType === type}
                        className={clsx(
                          "rounded-xl border px-3 py-2 text-xs font-bold transition",
                          activeServiceType === type ? "border-primary bg-primary-soft text-primary" : "border-line bg-surface text-txt hover:border-primary/40",
                        )}
                      >
                        {serviceTypeLabel(type)}
                      </button>
                    ))}
                  </div>
                  <label className="relative block w-full sm:max-w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search services"
                      className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-xs text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </label>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {visibleServices.map((service) => (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => {
                        setServiceId(service.id);
                        setQuantity(service.minQuantity);
                      }}
                      aria-pressed={activeServiceId === service.id}
                      className={clsx(
                        "rounded-2xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        activeServiceId === service.id ? "border-primary bg-primary-soft/60 ring-1 ring-primary/20" : "border-line bg-surface hover:border-primary/40",
                      )}
                    >
                      <span className="flex items-start gap-3">
                        <Image src={service.platformImage} alt="" width={36} height={36} className="size-9 shrink-0 rounded-xl" />
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-sm font-extrabold text-txt">{service.name}</span>
                          <span className="mt-1 block text-xs text-muted">{service.platformName} · {serviceTypeLabel(service.serviceType)}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-sm font-extrabold tabular-nums text-txt">{formatMoney(service.pricePerThousandCents)}</span>
                          <span className="text-[10px] text-muted">per 1,000</span>
                        </span>
                      </span>
                      <span className="mt-4 flex flex-wrap gap-1.5 border-t border-line/70 pt-3">
                        <span className="rounded-lg bg-surface px-2 py-1 text-[10px] font-semibold text-muted">
                          {service.minQuantity.toLocaleString()}–{service.maxQuantity.toLocaleString()}
                        </span>
                        {service.refillSupported && <span className="rounded-lg bg-success-soft px-2 py-1 text-[10px] font-semibold text-success-ink">Refill supported</span>}
                        {service.cancelSupported && <span className="rounded-lg bg-surface px-2 py-1 text-[10px] font-semibold text-muted">Cancellation supported</span>}
                      </span>
                    </button>
                  ))}
                  {visibleServices.length === 0 && (
                    <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted md:col-span-2">
                      No services match this selection.
                    </p>
                  )}
                </div>
              </section>

              <section className={clsx(
                "rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6",
                !selectedService && "opacity-60",
              )} aria-labelledby="boost-target-heading">
                <div className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-extrabold text-white">3</span>
                  <div>
                    <h2 id="boost-target-heading" className="text-sm font-extrabold text-txt">Target and quantity</h2>
                    <p className="mt-0.5 text-xs text-muted">Provide a public URL for the selected platform.</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-xs font-bold text-txt">
                    Public profile or post URL
                    <input
                      type="url"
                      required
                      value={targetUrl}
                      onChange={(event) => setTargetUrl(event.target.value)}
                      placeholder={selectedPlatform?.placeholder ?? "https://"}
                      disabled={!selectedService}
                      className="h-11 rounded-xl border border-line bg-surface px-3.5 text-sm font-normal text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
                    />
                  </label>
                  <label className="grid gap-1.5 text-xs font-bold text-txt">
                    Quantity
                    <input
                      type="number"
                      min={selectedService?.minQuantity ?? 1}
                      max={selectedService?.maxQuantity ?? 1}
                      step={1}
                      value={effectiveQuantity}
                      onChange={(event) => setQuantity(Number(event.target.value) || selectedService?.minQuantity || 1)}
                      disabled={!selectedService}
                      className="h-11 rounded-xl border border-line bg-surface px-3.5 text-sm font-extrabold tabular-nums text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
                    />
                  </label>
                </div>
                {selectedService && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[selectedService.minQuantity, 500, 1000, 2500, 5000]
                      .filter((value, index, list) => value >= selectedService.minQuantity && value <= selectedService.maxQuantity && list.indexOf(value) === index)
                      .map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setQuantity(value)}
                          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[11px] font-bold tabular-nums text-muted transition hover:border-primary hover:text-txt"
                        >
                          {value.toLocaleString()}
                        </button>
                      ))}
                  </div>
                )}
              </section>
            </div>

            <aside className="h-fit space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-soft xl:sticky xl:top-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-extrabold text-txt">Order summary</h2>
                <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[10px] font-bold text-primary">Live quote</span>
              </div>
              {selectedService ? (
                <>
                  <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
                    <Image src={selectedService.platformImage} alt="" width={40} height={40} className="size-10 rounded-xl" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-txt">{selectedService.name}</p>
                      <p className="mt-0.5 text-[11px] text-muted">{selectedService.platformName} · {serviceTypeLabel(selectedService.serviceType)}</p>
                    </div>
                  </div>
                  <dl className="space-y-2.5 text-xs">
                    <div className="flex justify-between gap-3 text-muted"><dt>Quantity</dt><dd className="font-bold tabular-nums text-txt">{effectiveQuantity.toLocaleString()}</dd></div>
                    <div className="flex justify-between gap-3 text-muted"><dt>Rate per 1,000</dt><dd className="font-bold tabular-nums text-txt">{formatMoney(selectedService.pricePerThousandCents)}</dd></div>
                    <div className="flex justify-between gap-3 text-muted"><dt>Minimum / maximum</dt><dd className="font-bold tabular-nums text-txt">{selectedService.minQuantity.toLocaleString()} / {selectedService.maxQuantity.toLocaleString()}</dd></div>
                    <div className="flex justify-between gap-3 border-t border-line pt-3 text-base font-extrabold text-txt">
                      <dt>Total</dt>
                      <dd className="tabular-nums">{quoteBusy ? <Loader2 className="size-4 animate-spin" /> : quote ? formatMoney(quote.amountCents, quote.currency) : "—"}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <p className="rounded-2xl border border-dashed border-line p-5 text-center text-xs text-muted">Choose an available service to see its quote and limits.</p>
              )}
              <div className="rounded-2xl border border-warning/30 bg-warning-soft p-3 text-[11px] leading-relaxed text-warning-ink">
                Wallet funds are charged when the provider accepts the order. The undelivered portion is refunded only after provider status confirms it.
              </div>
              {!ordersEnabled && (
                <p className="text-xs leading-relaxed text-muted">Checkout is temporarily unavailable while provider and resale authorization settings are checked.</p>
              )}
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                disabled={!ordersEnabled || !selectedService || !quote || quoteBusy || effectiveQuantity < (selectedService?.minQuantity ?? 1) || effectiveQuantity > (selectedService?.maxQuantity ?? 0) || !targetUrl.trim()}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                Review order <ArrowRight className="size-4" />
              </button>
            </aside>
          </div>
        )
      ) : (
        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          {orders.length === 0 ? (
            <EmptyState
              variant="inline"
              icon={Rocket}
              title="No boost orders yet"
              description="Provider-confirmed orders and delivery progress will appear here."
            />
          ) : (
            <ul className="divide-y divide-line">
              {orders.map((order) => {
                const quantityValue = order.boost.quantity;
                const delivered = order.boost.deliveredQuantity;
                const progress = Math.min(100, Math.round((delivered / Math.max(quantityValue, 1)) * 100));
                const final = FINAL_STATUSES.has(order.boost.status);
                return (
                  <li key={order.id} className="space-y-3 px-5 py-5 sm:px-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="mono text-[11px] font-extrabold text-primary">{order.reference}</span>
                        <p className="mt-1 break-words text-sm font-extrabold text-txt">{order.title}</p>
                        <p className="mt-1 text-xs text-muted">{order.subtitle} · {formatDateTime(order.createdAt)}</p>
                      </div>
                      <div className="text-right">
                        <span className={clsx(
                          "inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize",
                          order.boost.status === "completed" ? "bg-success-soft text-success-ink"
                            : order.boost.status === "needs_review" || order.boost.status === "failed" ? "bg-warning-soft text-warning-ink"
                              : "bg-info-soft text-info-ink",
                        )}>{statusLabel(order.boost.status)}</span>
                        <p className="mt-1.5 text-sm font-extrabold tabular-nums text-txt">{formatMoney(order.amountCents)}</p>
                      </div>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                      <span>{delivered.toLocaleString()} / {quantityValue.toLocaleString()} confirmed delivered ({progress}%)</span>
                      {order.boost.providerStatus && <span>Provider: {order.boost.providerStatus}</span>}
                    </div>
                    {!final && order.boost.providerConfirmed ? (
                      <button
                        type="button"
                        onClick={() => void refreshOrder(order)}
                        disabled={refreshingId === order.id}
                        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-bold text-txt transition hover:border-primary/40 disabled:opacity-50"
                      >
                        {refreshingId === order.id ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-3.5" />}
                        Refresh provider status
                        {order.boost.lastCheckedAt && <span className="font-normal text-muted">· {formatDateTime(order.boost.lastCheckedAt)}</span>}
                      </button>
                    ) : !final ? (
                      <p className="rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-[11px] leading-relaxed text-warning-ink">
                        Provider confirmation is pending. Do not place this order again; support can verify the submission.
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <Modal
        open={howOpen}
        onClose={() => setHowOpen(false)}
        eyebrow="Before you order"
        title="How social promotion works"
        description="Choose a reviewed service for public content you are authorized to promote. Each order is quoted and fulfilled through the configured provider."
        footer={
          <div className="space-y-3">
            <p className="text-warning-ink">
              Use only in ways permitted by platform rules and applicable law. Social engagement may be artificial, may not be retained, and is not guaranteed to appear organic.
            </p>
            <div className="flex justify-end">
              <button type="button" onClick={() => setHowOpen(false)} className="min-h-11 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover">Got it</button>
            </div>
          </div>
        }
      >
        <ol className="space-y-4">
          {[
            ["Choose a platform and reviewed service", "Check the service type, quantity limits, price and any listed provider capabilities."],
            ["Add a public link and quantity", "Use an HTTPS link to the selected platform. We never need your password or login code."],
            ["Review the exact wallet quote", "The server calculates the total from the current provider rate before charging your USD wallet."],
            ["Track confirmed delivery", "Refresh provider status from order history. Confirmed undelivered quantities are refunded proportionally."],
          ].map(([title, description], index) => (
            <li key={title} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-extrabold text-primary">{index + 1}</span>
              <div>
                <h3 className="text-xs font-extrabold text-txt">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </Modal>

      {reviewOpen && selectedService && quote && (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center bg-black/55 p-0 backdrop-blur-md sm:items-center sm:p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setReviewOpen(false); }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="boost-review-title" className="flex max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl">
            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 id="boost-review-title" className="text-base font-extrabold text-txt">Review your order</h2>
                <p className="mt-1 text-xs text-muted">Confirm the target, quantity and final price before submitting.</p>
              </div>
              <button type="button" disabled={busy} onClick={() => setReviewOpen(false)} aria-label="Close order review" className="grid size-9 place-items-center rounded-full bg-surface-2 text-muted hover:text-txt disabled:opacity-50">
                <X className="size-4" />
              </button>
            </header>
            <div className="space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
              <dl className="divide-y divide-line rounded-2xl border border-line bg-surface-2/50 text-xs">
                {[
                  ["Platform", selectedPlatform?.name ?? selectedService.platformName],
                  ["Service", selectedService.name],
                  ["Target URL", targetUrl],
                  ["Quantity", effectiveQuantity.toLocaleString()],
                  ["Total", formatMoney(quote.amountCents, quote.currency)],
                ].map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 px-3.5 py-3">
                    <dt className="text-muted">{label}</dt>
                    <dd className="break-all text-right font-bold text-txt">{value}</dd>
                  </div>
                ))}
              </dl>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line p-3.5 text-xs leading-relaxed text-muted">
                <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" />
                <span>I am authorized to promote this public content, and this order will follow the platform’s rules and will not be used to mislead others.</span>
              </label>
              <p className="text-[11px] leading-relaxed text-muted">If provider submission is unclear, the order is held for review and is not automatically sent again.</p>
            </div>
            <footer className="flex shrink-0 gap-2 border-t border-line px-5 py-4 sm:px-6">
              <button type="button" disabled={busy} onClick={() => setReviewOpen(false)} className="min-h-11 flex-1 rounded-xl border border-line bg-surface px-4 text-xs font-extrabold text-txt transition hover:bg-surface-2 disabled:opacity-50">Go back</button>
              <button
                type="button"
                disabled={!acknowledged || busy || !ordersEnabled}
                onClick={() => void submitOrder()}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />}
                {busy ? "Submitting…" : `Place order · ${formatMoney(quote.amountCents, quote.currency)}`}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
