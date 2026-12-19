"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  Database,
  Globe2,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Zap,
} from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { CountryFlag } from "@/components/ui/country-flag";
import { ConfirmationModal } from "@/components/ui/confirmation-modal";
import { Modal } from "@/components/ui/modal";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface TopupCountry {
  iso2: string;
  name: string;
  phoneCode: string;
  currencyCode: string;
  flagImage: string | null;
  flagEmoji: string | null;
}

interface TopupProduct {
  id: string;
  operatorId: string;
  operatorName: string;
  type: "airtime" | "data";
  label: string;
  providerAmount: string;
  providerCurrencyCode: string;
  destinationAmount: string | null;
  destinationCurrencyCode: string;
  priceCents: number;
}

interface TopupOperator {
  id: string;
  name: string;
  type: "airtime" | "data";
  products: TopupProduct[];
}

interface TopupOrder {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  amountCents: number;
  status: string;
  createdAt: string;
  details: Record<string, unknown>;
  topup: {
    status: string;
    providerStatus: string | null;
    providerConfirmed: boolean;
    recipientMasked: string;
    lastCheckedAt: string | null;
  };
}

interface CountryCatalogResponse {
  catalogReady: boolean;
  ordersEnabled?: boolean;
  countries?: TopupCountry[];
  error?: string;
}

interface OperatorCatalogResponse {
  catalogReady: boolean;
  ordersEnabled?: boolean;
  country?: TopupCountry;
  operators?: TopupOperator[];
  error?: string;
}

interface OrdersResponse {
  orders?: TopupOrder[];
  error?: string;
}

function statusStyle(status: string): string {
  if (status === "completed") return "border-success/30 bg-success-soft text-success-ink";
  if (status === "failed" || status === "refunded") return "border-danger/30 bg-danger-soft text-danger-ink";
  if (status === "needs_review") return "border-warning/30 bg-warning-soft text-warning-ink";
  return "border-info/30 bg-info-soft text-info-ink";
}

function formatDestinationAmount(product: TopupProduct): string {
  const formatDecimal = (value: string) => {
    const [whole, fraction = ""] = value.split(".");
    const decimals = fraction.replace(/0+$/, "");
    const localizedWhole = Number(whole).toLocaleString("en-US");
    return decimals ? `${localizedWhole}.${decimals}` : localizedWhole;
  };
  if (!product.destinationAmount) {
    return `Provider amount · ${formatDecimal(product.providerAmount)} ${product.providerCurrencyCode}`;
  }
  return `${formatDecimal(product.destinationAmount)} ${product.destinationCurrencyCode}`;
}

function formatCallingCode(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

export default function TopupsHubPage() {
  const { toast } = useToast();
  const [countries, setCountries] = useState<TopupCountry[]>([]);
  const [country, setCountry] = useState<TopupCountry | null>(null);
  const [operators, setOperators] = useState<TopupOperator[]>([]);
  const [operatorId, setOperatorId] = useState("");
  const [productId, setProductId] = useState("");
  const [serviceType, setServiceType] = useState<"airtime" | "data">("airtime");
  const [phone, setPhone] = useState("");
  const [orders, setOrders] = useState<TopupOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutEnabled, setCheckoutEnabled] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [ordersError, setOrdersError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshingOrderId, setRefreshingOrderId] = useState("");
  const [countryModalOpen, setCountryModalOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [howOpen, setHowOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [activeOrderId, setActiveOrderId] = useState("");

  const matchingOperators = useMemo(
    () => operators.filter((operator) => operator.type === serviceType),
    [operators, serviceType],
  );
  const activeOperatorId = matchingOperators.some((operator) => operator.id === operatorId)
    ? operatorId
    : matchingOperators[0]?.id ?? "";
  const selectedOperator = matchingOperators.find((operator) => operator.id === activeOperatorId) ?? null;
  const selectedProduct = selectedOperator?.products.find((product) => product.id === productId)
    ?? selectedOperator?.products[0]
    ?? null;
  const filteredCountries = useMemo(() => {
    const query = countrySearch.trim().toLowerCase();
    return countries.filter((item) => !query
      || item.name.toLowerCase().includes(query)
      || item.iso2.toLowerCase().includes(query)
      || item.phoneCode.includes(query.replace(/^\+/, "")));
  }, [countries, countrySearch]);
  const activeOrder = orders.find((order) => order.id === activeOrderId);
  const hasUnresolvedOrder = Boolean(activeOrder && ["submitting", "processing", "needs_review"].includes(activeOrder.topup.status));

  useEffect(() => {
    let cancelled = false;
    async function loadInitialData() {
      setLoading(true);
      setCatalogError("");
      setOrdersError("");
      try {
        const response = await fetch("/api/topups/catalog", { cache: "no-store" });
        const data = await response.json() as CountryCatalogResponse;
        if (!response.ok) throw new Error(data.error ?? "Could not load supported countries.");
        if (!cancelled) {
          const available = data.countries ?? [];
          setCountries(available);
          setCountry(available[0] ?? null);
          setCheckoutEnabled(data.ordersEnabled ?? false);
          if (available.length === 0) setCatalogError("No provider-supported countries are currently enabled for checkout.");
        }
      } catch (error) {
        if (!cancelled) setCatalogError(error instanceof Error ? error.message : "Could not load supported countries.");
      }

      try {
        const response = await fetch("/api/topups/orders", { cache: "no-store" });
        const data = await response.json() as OrdersResponse;
        if (!response.ok) throw new Error(data.error ?? "Could not load top-up history.");
        if (!cancelled) {
          const loadedOrders = data.orders ?? [];
          setOrders(loadedOrders);
          const unresolved = loadedOrders.find((order) => ["submitting", "processing", "needs_review"].includes(order.topup.status));
          if (unresolved) setActiveOrderId(unresolved.id);
        }
      } catch (error) {
        if (!cancelled) setOrdersError(error instanceof Error ? error.message : "Could not load top-up history.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadInitialData();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!country) return;
    const countryCode = country.iso2;
    const controller = new AbortController();
    async function loadCountryCatalog() {
      setCatalogLoading(true);
      setCatalogError("");
      setOperators([]);
      setOperatorId("");
      setProductId("");
      try {
        const response = await fetch(`/api/topups/catalog?country=${encodeURIComponent(countryCode)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json() as OperatorCatalogResponse;
        if (!response.ok) throw new Error(data.error ?? "Could not load this country's operators.");
        setCheckoutEnabled(data.ordersEnabled ?? false);
        const available = data.operators ?? [];
        setOperators(available);
        const firstOperator = available[0];
        setOperatorId(firstOperator?.id ?? "");
        setProductId(firstOperator?.products[0]?.id ?? "");
        if (available.length === 0) setCatalogError("The provider has no sellable airtime or data offers for this country.");
      } catch (error) {
        if (!controller.signal.aborted) {
          setCatalogError(error instanceof Error ? error.message : "Could not load this country's operators.");
        }
      } finally {
        if (!controller.signal.aborted) setCatalogLoading(false);
      }
    }
    void loadCountryCatalog();
    return () => controller.abort();
  }, [country]);

  async function reloadOrders() {
    const response = await fetch("/api/topups/orders", { cache: "no-store" });
    const data = await response.json() as OrdersResponse;
    if (!response.ok) throw new Error(data.error ?? "Could not refresh top-up history.");
    const loadedOrders = data.orders ?? [];
    setOrders(loadedOrders);
    if (activeOrderId && !loadedOrders.some((order) => order.id === activeOrderId && ["submitting", "processing", "needs_review"].includes(order.topup.status))) {
      setActiveOrderId("");
    }
  }

  const selectCountry = (selected: TopupCountry) => {
    setCountry(selected);
    setCountryModalOpen(false);
    setCountrySearch("");
    setIdempotencyKey("");
  };

  const selectOperator = (id: string) => {
    const next = matchingOperators.find((operator) => operator.id === id);
    setOperatorId(id);
    setProductId(next?.products[0]?.id ?? "");
    setIdempotencyKey("");
  };

  const openReview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!country || !selectedOperator || !selectedProduct) {
      toast("Choose a supported country, operator and offer first.", "error");
      return;
    }
    if (!phone.trim()) {
      toast("Enter the recipient's phone number.", "error");
      return;
    }
    setReviewOpen(true);
  };

  const submit = async () => {
    if (!country || !selectedOperator || !selectedProduct) return;
    setBusy(true);
    try {
      const key = idempotencyKey || crypto.randomUUID();
      setIdempotencyKey(key);
      const response = await fetch("/api/topups/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          countryCode: country.iso2,
          productId: selectedProduct.id,
          phone: phone.trim(),
          idempotencyKey: key,
        }),
      });
      const data = await response.json() as { error?: string; message?: string; order?: TopupOrder };
      setReviewOpen(false);
      if (data.order) {
        setOrders((previous) => [data.order!, ...previous.filter((order) => order.id !== data.order!.id)]);
        if (["submitting", "processing", "needs_review"].includes(data.order.topup.status)) {
          setActiveOrderId(data.order.id);
        } else {
          setActiveOrderId("");
          setPhone("");
          setIdempotencyKey("");
        }
      }
      if (!response.ok) {
        toast(data.error ?? data.message ?? "Top-up could not be completed.", "error");
      } else if (response.status === 202) {
        toast(data.message ?? "Top-up submitted. Check its status before trying again.", "info");
      } else {
        toast("Top-up delivered successfully.", "success");
      }
      if (data.order) await reloadOrders();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not submit the top-up. Check order history before retrying.", "error");
    } finally {
      setBusy(false);
    }
  };

  const refreshOrder = async (order: TopupOrder) => {
    setRefreshingOrderId(order.id);
    try {
      const response = await fetch(`/api/topups/orders/${order.id}/refresh`, { method: "POST" });
      const data = await response.json() as { error?: string; status?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not refresh this order.");
      await reloadOrders();
      toast(data.status === "completed" ? "Provider confirmed delivery." : data.status === "failed" ? "Provider confirmed failure; wallet refund issued." : "Provider status checked.", data.status === "failed" ? "info" : "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not refresh this order.", "error");
    } finally {
      setRefreshingOrderId("");
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Global recharge"
        icon="smartphone-charging"
        title="Airtime & data"
        description="Buy provider-supported mobile airtime and data offers using your USD wallet. Country coverage and prices come from the live provider catalogue."
        actions={(
          <button
            type="button"
            onClick={() => setHowOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white transition hover:bg-white/20"
          >
            <CircleHelp className="size-4" />
            How it works
          </button>
        )}
      />

      {catalogError && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-xs leading-relaxed text-warning-ink">
          <Globe2 className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-extrabold">Live top-up catalogue unavailable</p>
            <p className="mt-1">{catalogError}</p>
            <p className="mt-1">Offers are not simulated. Checkout will remain unavailable until the provider and country are enabled.</p>
          </div>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
        <form onSubmit={openReview} className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-7">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary">Live provider offers</p>
              <h2 className="mt-1 text-lg font-extrabold text-txt">Choose a mobile top-up</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">Only networks and denominations returned by the provider are shown.</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success-soft px-3 py-1.5 text-[10px] font-extrabold text-success-ink">
              <ShieldCheck className="size-3.5" />
              Server-priced
            </span>
          </div>

          <div className="space-y-5 p-5 sm:p-7">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <label className="text-xs font-bold text-txt">Destination country</label>
                <button
                  type="button"
                  onClick={() => setCountryModalOpen(true)}
                  disabled={countries.length === 0 || loading}
                  className="flex h-12 items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3.5 text-left text-sm font-semibold text-txt transition hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {country ? <CountryFlag iso2={country.iso2} name={country.name} flagImage={country.flagImage} flagEmoji={country.flagEmoji} /> : <Globe2 className="size-4 text-muted" />}
                    <span className="truncate">{country ? country.name : loading ? "Loading countries…" : "No country available"}</span>
                    {country && <span className="text-xs text-muted">{formatCallingCode(country.phoneCode)}</span>}
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-muted" />
                </button>
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="topup-operator" className="text-xs font-bold text-txt">Mobile network</label>
                <select
                  id="topup-operator"
                  value={activeOperatorId}
                  onChange={(event) => selectOperator(event.target.value)}
                  disabled={catalogLoading || matchingOperators.length === 0}
                  className="h-12 rounded-xl border border-line bg-surface-2 px-3.5 text-sm font-semibold text-txt outline-none transition focus:border-primary disabled:opacity-60"
                >
                  {matchingOperators.length === 0
                    ? <option value="">No network available</option>
                    : matchingOperators.map((operator) => <option key={operator.id} value={operator.id}>{operator.name}</option>)}
                </select>
              </div>
            </div>

            <div className="flex rounded-xl border border-line bg-surface-2 p-1">
              {(["airtime", "data"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setServiceType(type);
                    setIdempotencyKey("");
                  }}
                  className={clsx(
                    "flex h-10 flex-1 items-center justify-center gap-2 rounded-lg text-xs font-extrabold capitalize transition",
                    serviceType === type ? "bg-surface text-primary shadow-sm" : "text-muted hover:text-txt",
                  )}
                >
                  {type === "data" ? <Database className="size-3.5" /> : <Zap className="size-3.5" />}
                  {type}
                </button>
              ))}
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-bold text-txt">Choose an offer</label>
                {matchingOperators.length > 0 && <span className="text-[10px] font-semibold text-muted">{matchingOperators.length} supported network{matchingOperators.length === 1 ? "" : "s"}</span>}
              </div>
              {catalogLoading ? (
                <div className="flex min-h-28 items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-2/50 text-xs font-semibold text-muted">
                  <Loader2 className="size-4 animate-spin" />
                  Loading live offers…
                </div>
              ) : selectedOperator?.products.length ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {selectedOperator.products.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => {
                    setProductId(product.id);
                    setIdempotencyKey("");
                  }}
                  aria-pressed={selectedProduct?.id === product.id}
                  className={clsx(
                    "flex min-h-[78px] items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition",
                    selectedProduct?.id === product.id
                      ? "border-primary bg-primary-soft text-primary-ink ring-1 ring-primary/15"
                      : "border-line bg-surface-2 text-txt hover:border-primary/35",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-extrabold">{product.label}</span>
                    <span className="mt-1 block text-[10px] font-semibold opacity-75">{formatDestinationAmount(product)}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-xs font-extrabold tabular-nums">{formatMoney(product.priceCents)}</span>
                    {selectedProduct?.id === product.id && <CheckCircle2 className="ml-auto mt-1 size-4 text-primary" />}
                  </span>
                </button>
              ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-line bg-surface-2/50 px-4 py-8 text-center">
                  <Smartphone className="mx-auto size-5 text-muted" />
                  <p className="mt-2 text-xs font-extrabold text-txt">{serviceType === "data" ? "No data offers for this network" : "No airtime offers for this network"}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">Choose another network or switch service type. Offers are never substituted with sample prices.</p>
                </div>
              )}
            </div>

            <div className="grid gap-1.5">
              <label htmlFor="topup-phone" className="text-xs font-bold text-txt">Recipient phone number</label>
              <div className="flex gap-2">
                <span className="inline-flex h-12 shrink-0 items-center rounded-xl border border-line bg-surface-2 px-3.5 text-sm font-extrabold text-muted">{country ? formatCallingCode(country.phoneCode) : "+—"}</span>
                <input
                  id="topup-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  required
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    setIdempotencyKey("");
                  }}
                  placeholder="Enter national number"
                  className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-3.5 text-sm font-semibold text-txt outline-none transition placeholder:font-normal placeholder:text-muted focus:border-primary"
                />
              </div>
              <p className="text-[10px] leading-relaxed text-muted">Enter the number without the country calling code. The provider will receive the international number; Greenland stores only a masked version.</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2/60 p-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
                <div>
                  <p className="text-xs font-extrabold text-txt">Protected checkout</p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-muted">The server verifies the live offer, final price and wallet balance before sending one provider request.</p>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy || loading || catalogLoading || !selectedProduct || hasUnresolvedOrder || !checkoutEnabled}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                <Zap className="size-4" />
                {hasUnresolvedOrder ? "Check current order first" : !checkoutEnabled ? "Preview only · checkout disabled" : `Review top-up${selectedProduct ? ` · ${formatMoney(selectedProduct.priceCents)}` : ""}`}
              </button>
            </div>
            {hasUnresolvedOrder && (
              <p className="text-[11px] font-semibold leading-relaxed text-warning-ink">
                Order {activeOrder?.reference} is still being verified. Check its status before starting another top-up.
              </p>
            )}
          </div>
        </form>

        <aside className="space-y-5">
          <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-primary">Order history</p>
                <h2 className="mt-1 text-sm font-extrabold text-txt">Recent top-ups</h2>
              </div>
              <Smartphone className="size-4 text-muted" />
            </div>
            {ordersError ? (
              <div role="alert" className="p-5 text-xs leading-relaxed text-danger-ink">{ordersError}</div>
            ) : loading ? (
              <div className="flex items-center justify-center gap-2 p-8 text-xs font-semibold text-muted">
                <Loader2 className="size-4 animate-spin" /> Loading orders…
              </div>
            ) : orders.length === 0 ? (
              <EmptyState variant="inline" icon={Zap} title="No top-ups yet" description="Your provider-verified airtime and data orders will appear here." />
            ) : (
              <ul className="divide-y divide-line">
                {orders.map((order) => {
                  const pending = ["submitting", "processing", "needs_review"].includes(order.topup.status);
                  return (
                    <li key={order.id} className="space-y-2.5 px-5 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-txt">{order.title}</p>
                          <p className="mt-1 text-[10px] text-muted">{order.subtitle} · {order.topup.recipientMasked}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-extrabold tabular-nums text-txt">{formatMoney(order.amountCents)}</p>
                          <span className={clsx("mt-1 inline-flex rounded-full border px-2 py-0.5 text-[9px] font-extrabold capitalize", statusStyle(order.topup.status))}>
                            {order.topup.status.replaceAll("_", " ")}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] text-muted">
                          <Clock3 className="size-3" />
                          {formatDateTime(order.createdAt)}
                          <span>· {order.reference}</span>
                        </span>
                        {pending && (
                          <button
                            type="button"
                            onClick={() => void refreshOrder(order)}
                            disabled={refreshingOrderId === order.id}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[10px] font-extrabold text-txt transition hover:bg-surface-2 disabled:opacity-50"
                          >
                            {refreshingOrderId === order.id ? <Loader2 className="size-3 animate-spin" /> : <RefreshCw className="size-3" />}
                            Check status
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary-ink"><Globe2 className="size-4" /></span>
              <div>
                <h2 className="text-xs font-extrabold text-txt">Coverage follows the provider</h2>
                <p className="mt-0.5 text-[10px] text-muted">{countries.length} enabled country{countries.length === 1 ? "" : "ies"} in your local country settings</p>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">Country flags and calling codes come from the local country table. A country appears only when it is active, checkout-enabled, not blocked, and supported by Reloadly.</p>
          </section>
        </aside>
      </div>

      <Modal
        open={countryModalOpen}
        onClose={() => {
          setCountryModalOpen(false);
          setCountrySearch("");
        }}
        eyebrow="Choose destination"
        title="Select a country"
        description="Only countries enabled for checkout and supported by the live provider are listed."
        closeLabel="Close country picker"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            autoFocus
            value={countrySearch}
            onChange={(event) => setCountrySearch(event.target.value)}
            placeholder="Search country or calling code"
            className="h-11 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-sm text-txt outline-none focus:border-primary"
          />
        </div>
        <div className="mt-3 max-h-[50dvh] space-y-1 overflow-y-auto">
          {filteredCountries.map((item) => (
            <button
              key={item.iso2}
              type="button"
              onClick={() => selectCountry(item)}
              className={clsx(
                "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-surface-2",
                country?.iso2 === item.iso2 && "bg-primary-soft",
              )}
            >
              <CountryFlag iso2={item.iso2} name={item.name} flagImage={item.flagImage} flagEmoji={item.flagEmoji} className="h-5 w-7" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-extrabold text-txt">{item.name}</span>
                <span className="mt-0.5 block text-[10px] font-semibold text-muted">{item.iso2} · {formatCallingCode(item.phoneCode)}</span>
              </span>
              {country?.iso2 === item.iso2 && <CheckCircle2 className="size-4 text-primary" />}
            </button>
          ))}
          {filteredCountries.length === 0 && (
            <p className="px-3 py-8 text-center text-xs text-muted">No supported country matches that search.</p>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        open={reviewOpen}
        title="Review your top-up"
        description={(
          <div className="space-y-4">
            <p>Check the destination and wallet charge carefully before submitting.</p>
            {selectedProduct && country && selectedOperator && (
              <>
                <div className="rounded-2xl border border-line bg-surface-2 p-4">
                  <div className="flex items-center gap-3">
                    <CountryFlag iso2={country.iso2} name={country.name} flagImage={country.flagImage} flagEmoji={country.flagEmoji} className="h-6 w-8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-txt">{selectedOperator.name} · {serviceType === "data" ? "Data" : "Airtime"}</p>
                      <p className="mt-0.5 text-xs text-muted">{country.name} · {formatCallingCode(country.phoneCode)} {phone.trim()}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                    <span className="text-muted">{selectedProduct.label}</span>
                    <span className="font-extrabold text-txt">{formatDestinationAmount(selectedProduct)}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary-soft px-4 py-3">
                  <span className="text-xs font-bold text-primary-ink">Total from USD wallet</span>
                  <span className="text-base font-extrabold tabular-nums text-primary-ink">{formatMoney(selectedProduct.priceCents)}</span>
                </div>
              </>
            )}
            <p className="text-[11px] leading-relaxed text-muted">Unconfirmed requests are held for reconciliation and are not automatically retried.</p>
          </div>
        )}
        confirmLabel={selectedProduct ? `Pay ${formatMoney(selectedProduct.priceCents)} and send` : "Confirm top-up"}
        cancelLabel="Back"
        busyLabel="Submitting securely…"
        busy={busy}
        confirmDisabled={!selectedProduct || !checkoutEnabled || hasUnresolvedOrder}
        onConfirm={submit}
        onCancel={() => setReviewOpen(false)}
      />

      <Modal
        open={howOpen}
        onClose={() => setHowOpen(false)}
        eyebrow="Airtime & data"
        title="How it works"
        description="Every offer and price is checked against the selected mobile network before checkout."
        closeLabel="Close how it works"
        footer={
          <>
            <p>Review the country, network, recipient, and total before placing an order. An uncertain provider result is held for reconciliation.</p>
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
        <div className="space-y-3">
          {[
            { icon: Globe2, title: "Choose an enabled destination", body: "Select a country supported by both Greenland checkout settings and the live Reloadly catalogue." },
            { icon: Smartphone, title: "Select network and offer", body: "Only provider-returned airtime and data offers are shown. The server calculates the USD wallet price." },
            { icon: ShieldCheck, title: "Confirm the recipient", body: "Review the country, network, phone and total. Greenland stores only a masked recipient number." },
            { icon: CheckCircle2, title: "Track provider delivery", body: "Confirmed failures are refunded. If a provider response is uncertain, the order is held for status reconciliation instead of being sent twice." },
          ].map(({ icon: Icon, title, body }, index) => (
            <div key={title} className="flex gap-3 rounded-2xl border border-line bg-surface-2/60 p-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink"><Icon className="size-4" /></span>
              <div>
                <p className="text-xs font-extrabold text-txt"><span className="mr-1.5 text-primary">{index + 1}.</span>{title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
