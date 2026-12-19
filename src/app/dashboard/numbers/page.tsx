"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock3,
  Copy,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Smartphone,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface NumberCountry {
  iso2: string;
  name: string;
  phoneCode: string;
  flagImage: string | null;
  flagEmoji: string | null;
}

interface NumberService {
  code: string;
  name: string;
  logoUrl?: string | null;
}

const serviceLogoPaths: Record<string, string> = {
  adidas: "/images/gift-cards/brands/adidas.svg",
  airbnb: "/images/gift-cards/brands/airbnb.svg",
  amazon: "/images/gift-cards/brands/amazon.svg",
  apple: "/images/gift-cards/brands/apple.svg",
  doordash: "/images/gift-cards/brands/doordash.svg",
  ebay: "/images/gift-cards/brands/ebay.svg",
  etsy: "/images/gift-cards/brands/etsy.svg",
  facebook: "/images/social/facebook.svg",
  instagram: "/images/social/instagram.svg",
  ikea: "/images/gift-cards/brands/ikea.svg",
  linkedin: "/images/social/linkedin.svg",
  netflix: "/images/gift-cards/brands/netflix.svg",
  nike: "/images/gift-cards/brands/nike.svg",
  playstation: "/images/gift-cards/brands/playstation.svg",
  "google play": "/images/gift-cards/brands/google-play.svg",
  "razer gold": "/images/gift-cards/brands/razer.svg",
  roblox: "/images/gift-cards/brands/roblox.svg",
  spotify: "/images/gift-cards/brands/spotify.svg",
  starbucks: "/images/gift-cards/brands/starbucks.svg",
  steam: "/images/gift-cards/brands/steam.svg",
  telegram: "/images/social/telegram.svg",
  target: "/images/gift-cards/brands/target.svg",
  tiktok: "/images/social/tiktok.svg",
  twitch: "/images/gift-cards/brands/twitch.svg",
  uber: "/images/gift-cards/brands/uber.svg",
  visa: "/images/gift-cards/brands/visa.svg",
  x: "/images/social/x.svg",
  youtube: "/images/social/youtube.svg",
};

function getServiceLogo(name: string): string | null {
  return serviceLogoPaths[name.trim().toLowerCase()] ?? null;
}

interface NumberOperator {
  operatorId: number;
  label: string;
  count: number | null;
  priceCents: number;
}

interface NumberOrder {
  id: string;
  reference: string;
  title: string;
  amountCents: number;
  status: string;
  providerStatus: string;
  countryCode: string;
  serviceCode: string;
  serviceName: string;
  phoneNumber: string;
  otpCode: string;
  expiresAt: string;
  createdAt: string;
  refundedCents: number;
}

interface ApiError {
  error?: string;
  warning?: string;
  order?: NumberOrder;
  orders?: NumberOrder[];
  countries?: NumberCountry[];
  services?: NumberService[];
  operators?: NumberOperator[];
  ordersEnabled?: boolean;
}

function getCountdown(expiresAt: string, now: number): number {
  const expires = Date.parse(expiresAt);
  return Number.isFinite(expires) ? Math.max(0, expires - now) : 0;
}

function formatCountdown(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function orderNeedsPolling(order: NumberOrder): boolean {
  if (order.status === "refunded" || order.refundedCents >= order.amountCents) return false;
  return order.status === "active" || order.status === "provisioning" || order.status === "needs_review";
}

function CountryFlag({ country, className }: { country: NumberCountry; className: string }) {
  return country.flagImage
    ? <Image src={country.flagImage} alt="" width={20} height={20} unoptimized className={className} />
    : <span aria-hidden="true" className={className}>{country.flagEmoji ?? "🌐"}</span>;
}

function ServiceLogo({ name, size, logoUrl }: { name: string; size: number; logoUrl?: string | null }) {
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const providerLogo = logoUrl && failedLogoUrl !== logoUrl ? logoUrl : null;
  const src = providerLogo ?? getServiceLogo(name);
  if (src) {
    return (
      <Image
        src={src}
        alt=""
        width={size}
        height={size}
        unoptimized
        onError={providerLogo ? () => setFailedLogoUrl(providerLogo) : undefined}
        className="shrink-0 rounded object-contain"
        style={{ width: size, height: size }}
      />
    );
  }

  const initials = name.trim().split(/[\s-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary-soft font-extrabold text-primary-ink"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.4)) }}
    >
      {initials || "?"}
    </span>
  );
}

export default function NumbersHubPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [countries, setCountries] = useState<NumberCountry[]>([]);
  const [services, setServices] = useState<NumberService[]>([]);
  const [operators, setOperators] = useState<NumberOperator[]>([]);
  const [orders, setOrders] = useState<NumberOrder[]>([]);
  const [country, setCountry] = useState<NumberCountry | null>(null);
  const [service, setService] = useState<NumberService | null>(null);
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [servicePickerOpen, setServicePickerOpen] = useState(true);
  const [operatorId, setOperatorId] = useState("");
  const [countrySearch, setCountrySearch] = useState("");
  const [serviceSearch, setServiceSearch] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [pollErrors, setPollErrors] = useState<Record<string, string>>({});
  const [ordersEnabled, setOrdersEnabled] = useState(false);
  const [sound, setSound] = useState(true);
  const [loadingCountries, setLoadingCountries] = useState(true);
  const [loadingServices, setLoadingServices] = useState(false);
  const [loadingOperators, setLoadingOperators] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cancellingId, setCancellingId] = useState("");
  const [now, setNow] = useState(0);
  const requestSequence = useRef(0);
  const knownCodes = useRef(new Set<string>());

  const filteredCountries = useMemo(() => {
    const query = countrySearch.trim().toLowerCase();
    return countries.filter((item) =>
      !query
      || item.name.toLowerCase().includes(query)
      || item.iso2.toLowerCase().includes(query)
      || item.phoneCode.includes(query),
    );
  }, [countries, countrySearch]);

  const filteredServices = useMemo(() => {
    const query = serviceSearch.trim().toLowerCase();
    return services.filter((item) =>
      !query || item.name.toLowerCase().includes(query) || item.code.toLowerCase().includes(query),
    );
  }, [services, serviceSearch]);

  const selectedOperator = operators.find((item) => String(item.operatorId) === operatorId) ?? null;

  useEffect(() => {
    let cancelled = false;
    async function loadInitialData() {
      try {
        const [catalogResponse, ordersResponse] = await Promise.all([
          fetch("/api/numbers/catalog"),
          fetch("/api/numbers/orders"),
        ]);
        const [catalog, orderData] = await Promise.all([
          catalogResponse.json() as Promise<ApiError>,
          ordersResponse.json() as Promise<ApiError>,
        ]);
        if (cancelled) return;
        if (!catalogResponse.ok) setCatalogError(catalog.error ?? "Number catalogue is unavailable.");
        else {
          const options = catalog.countries ?? [];
          setCountries(options);
          setLoadingServices(options.length > 0);
          setCountry(options[0] ?? null);
          setOrdersEnabled(catalog.ordersEnabled === true);
        }
        if (ordersResponse.ok) {
          const currentOrders = orderData.orders ?? [];
          setOrders(currentOrders);
          knownCodes.current = new Set(currentOrders.filter((item) => item.otpCode).map((item) => item.id));
        } else {
          toast(orderData.error ?? "Could not load your number orders.", "error");
        }
      } catch {
        if (!cancelled) setCatalogError("Could not connect to the number service. Please refresh and try again.");
      } finally {
        if (!cancelled) setLoadingCountries(false);
      }
    }
    void loadInitialData();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  useEffect(() => {
    if (!country) return;
    const controller = new AbortController();
    fetch(`/api/numbers/catalog?country=${encodeURIComponent(country.iso2)}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json() as ApiError;
        if (!response.ok) throw new Error(data.error ?? "Could not load services for this country.");
        setServices(data.services ?? []);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setCatalogError(error instanceof Error ? error.message : "Could not load services for this country.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingServices(false);
      });
    return () => controller.abort();
  }, [country]);

  useEffect(() => {
    if (!country || !service) return;
    const controller = new AbortController();
    const sequence = ++requestSequence.current;
    fetch(`/api/numbers/catalog?country=${encodeURIComponent(country.iso2)}&service=${encodeURIComponent(service.code)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json() as ApiError;
        if (!response.ok) throw new Error(data.error ?? "Could not load number options.");
        if (sequence !== requestSequence.current) return;
        const routeOptions = data.operators ?? [];
        setOperators(routeOptions);
        setOperatorId(routeOptions[0] ? String(routeOptions[0].operatorId) : "");
        setOrdersEnabled(data.ordersEnabled === true);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted && sequence === requestSequence.current) {
          setCatalogError(error instanceof Error ? error.message : "Could not load number options.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted && sequence === requestSequence.current) setLoadingOperators(false);
      });
    return () => controller.abort();
  }, [country, service]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(async () => {
      const activeOrders = orders.filter(orderNeedsPolling);
      await Promise.all(activeOrders.map(async (item) => {
        try {
          const response = await fetch(`/api/numbers/orders/${item.id}`);
          const data = await response.json() as ApiError;
          if (data.order) {
            setOrders((previous) => previous.map((current) =>
              current.id === item.id ? data.order! : current,
            ));
            if (data.order.refundedCents > item.refundedCents) router.refresh();
            setPollErrors((previous) => {
              const next = { ...previous };
              delete next[item.id];
              return next;
            });
            if (data.order.otpCode && !knownCodes.current.has(item.id)) {
              knownCodes.current.add(item.id);
              if (sound) {
                try {
                  const context = new AudioContext();
                  const oscillator = context.createOscillator();
                  const gain = context.createGain();
                  oscillator.frequency.value = 880;
                  gain.gain.value = 0.05;
                  oscillator.connect(gain);
                  gain.connect(context.destination);
                  oscillator.start();
                  window.setTimeout(() => {
                    oscillator.stop();
                    void context.close();
                  }, 180);
                } catch {
                  toast("Your verification code has arrived.", "success");
                }
              }
            }
          } else if (!response.ok) {
            setPollErrors((previous) => ({ ...previous, [item.id]: data.error ?? "Could not refresh this activation." }));
          }
        } catch {
          setPollErrors((previous) => ({ ...previous, [item.id]: "Connection interrupted. Retrying automatically." }));
        }
      }));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [orders, router, sound, toast]);

  const chooseCountry = (item: NumberCountry) => {
    setCountryPickerOpen(false);
    setServicePickerOpen(true);
    if (country?.iso2 === item.iso2) {
      setCountrySearch("");
      return;
    }
    setCountry(item);
    setCountrySearch("");
    setService(null);
    setServices([]);
    setOperators([]);
    setOperatorId("");
    setLoadingServices(true);
    setLoadingOperators(false);
    setServiceSearch("");
    setCatalogError("");
  };

  const chooseService = (item: NumberService) => {
    setServicePickerOpen(false);
    if (service?.code === item.code) {
      setServiceSearch("");
      return;
    }
    setService(item);
    setServiceSearch("");
    setOperators([]);
    setOperatorId("");
    setLoadingOperators(true);
    setCatalogError("");
  };

  const updateOrder = (order: NumberOrder) => {
    setOrders((previous) => {
      const found = previous.some((item) => item.id === order.id);
      return found
        ? previous.map((item) => item.id === order.id ? order : item)
        : [order, ...previous];
    });
  };

  const rentNumber = async () => {
    if (!country || !service || !selectedOperator) return;
    setBusy(true);
    setCatalogError("");
    try {
      const response = await fetch("/api/numbers/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          countryCode: country.iso2,
          serviceCode: service.code,
          operatorId: selectedOperator.operatorId,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const data = await response.json() as ApiError;
      if (data.order) {
        updateOrder(data.order);
        if (data.order.otpCode) knownCodes.current.add(data.order.id);
      }
      if (!response.ok) {
        if (data.order?.refundedCents) router.refresh();
        toast(data.error ?? "Could not reserve a number.", "error");
        return;
      }
      router.refresh();
      toast(data.warning ?? `Number reserved for ${service.name}.`, data.warning ? "info" : "success");
    } catch {
      toast("Could not confirm your number request. Check your activations before trying again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const cancelNumber = async (id: string) => {
    setCancellingId(id);
    try {
      const response = await fetch(`/api/numbers/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const data = await response.json() as ApiError;
      if (data.order) updateOrder(data.order);
      if (!response.ok) {
        toast(data.error ?? "The provider has not confirmed expiry yet.", "error");
        return;
      }
      router.refresh();
      toast("Activation expired. The amount has been refunded to your wallet.", "info");
    } catch {
      toast("Could not verify the activation status. Please try again.", "error");
    } finally {
      setCancellingId("");
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Copied to clipboard.", "success");
    } catch {
      toast("Clipboard access is unavailable in this browser.", "error");
    }
  };

  return (
    <div className="space-y-3 sm:space-y-5">
      <PageHero
        eyebrow="Private SMS verification"
        icon="smartphone"
        title="Temporary numbers"
        description="Select a country and service to reserve a number. Your verification code will appear here when it arrives."
        actions={
          <button
            type="button"
            onClick={() => setSound((value) => !value)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
          >
            {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            {sound ? "Chime on" : "Chime off"}
          </button>
        }
      />

      {catalogError && (
        <div role="alert" className="rounded-2xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {catalogError}
        </div>
      )}

      <div className="space-y-3 lg:hidden">
        <section className="rounded-2xl border border-line bg-surface p-3 shadow-soft">
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">Country</h2>
            <span className="text-[11px] font-semibold text-muted">{countries.length} available</span>
          </div>
          {countryPickerOpen ? (
            <>
              <label className="relative mt-3 block">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  value={countrySearch}
                  onChange={(event) => setCountrySearch(event.target.value)}
                  placeholder="Search countries or dial codes"
                  aria-label="Search countries"
                  className="h-11 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-xs font-medium text-txt outline-none placeholder:text-muted focus:border-primary"
                />
              </label>
              <div className="mt-2 max-h-52 space-y-1 overflow-y-auto overscroll-contain pr-1">
                {loadingCountries ? (
                  <p className="flex items-center gap-2 px-2 py-4 text-xs text-muted"><Loader2 className="size-4 animate-spin" /> Loading countries…</p>
                ) : filteredCountries.length ? filteredCountries.map((item) => (
                  <button
                    key={item.iso2}
                    type="button"
                    onClick={() => chooseCountry(item)}
                    className={clsx(
                      "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs font-bold transition",
                      country?.iso2 === item.iso2
                        ? "border-primary bg-primary-soft text-primary-ink"
                        : "border-transparent bg-surface-2/60 text-txt hover:border-line",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <CountryFlag country={item} className="size-5 shrink-0 rounded-sm object-cover text-base" />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="shrink-0 text-muted">{item.phoneCode}</span>
                  </button>
                )) : (
                  <p className="px-2 py-4 text-xs text-muted">
                    {countries.length ? "No countries match that search." : "No enabled countries are available."}
                  </p>
                )}
              </div>
            </>
          ) : country ? (
            <button
              type="button"
              onClick={() => setCountryPickerOpen(true)}
              aria-label={`Change country from ${country.name}`}
              className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-xl bg-surface-2 px-3 text-left"
            >
              <CountryFlag country={country} className="size-6 shrink-0 rounded-sm object-cover text-base" />
              <span className="min-w-0 flex-1 truncate text-sm font-bold text-txt">{country.name}</span>
              <span className="shrink-0 text-xs font-semibold text-muted">{country.phoneCode}</span>
              <span className="text-xs font-bold text-primary">Change</span>
            </button>
          ) : (
            <p className="mt-3 rounded-xl bg-surface-2 px-3 py-3 text-xs text-muted">
              {loadingCountries
                ? "Loading available countries…"
                : catalogError
                  ? "Countries are temporarily unavailable. Please try again later."
                  : "Choose a country to continue."}
            </p>
          )}
        </section>

        {country && (
          <section className="rounded-2xl border border-line bg-surface p-3 shadow-soft">
            <div className="flex items-center justify-between gap-3 px-1">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">Choose service</h2>
              <span className="text-[11px] font-semibold text-muted">{services.length} services</span>
            </div>
            {servicePickerOpen ? (
              <>
              <label className="relative mt-3 block">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  value={serviceSearch}
                  onChange={(event) => setServiceSearch(event.target.value)}
                  placeholder="Search services"
                  aria-label="Search services"
                  className="h-11 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-xs font-medium text-txt outline-none placeholder:text-muted focus:border-primary"
                />
              </label>
              <div className="mt-2 max-h-52 space-y-1 overflow-y-auto overscroll-contain pr-1">
                {loadingServices ? (
                  <p className="flex items-center gap-2 px-2 py-4 text-xs text-muted"><Loader2 className="size-4 animate-spin" /> Loading services…</p>
                ) : filteredServices.length ? filteredServices.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => chooseService(item)}
                    className={clsx(
                      "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs font-bold transition",
                      service?.code === item.code
                        ? "border-primary bg-primary-soft text-primary-ink"
                        : "border-transparent bg-surface-2/60 text-txt hover:border-line",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ServiceLogo name={item.name} size={20} logoUrl={item.logoUrl} />
                      <span className="truncate">{item.name}</span>
                    </span>
                    {service?.code === item.code && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
                  </button>
                )) : (
                  <p className="px-2 py-4 text-xs text-muted">
                    {services.length ? "No services match that search." : "No services are available for this country right now."}
                  </p>
                )}
              </div>
              </>
            ) : service ? (
              <button
                type="button"
                onClick={() => setServicePickerOpen(true)}
                aria-label={`Change service from ${service.name}`}
                className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-xl bg-surface-2 px-3 text-left"
              >
                <ServiceLogo key={service.code} name={service.name} size={24} logoUrl={service.logoUrl} />
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-txt">{service.name}</span>
                <span className="text-xs font-bold text-primary">Change</span>
              </button>
            ) : (
              <p className="mt-3 rounded-xl bg-surface-2 px-3 py-3 text-xs text-muted">
                Loading services for {country.name}…
              </p>
            )}
          </section>
        )}

        {!servicePickerOpen && service && (
          <section className="rounded-2xl border border-line bg-surface p-3 shadow-soft">
            <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-muted">Choose number</h2>
            <div className="mt-3 rounded-xl bg-surface-2 p-3">
              <p className="text-xs text-muted">
                {country && <CountryFlag country={country} className="mr-1 inline-block size-5 rounded-sm object-cover align-middle text-base" />}
                {country?.name ?? "Choose a country"}
              </p>
              <p className="mt-1 flex items-center gap-2 text-lg font-extrabold text-txt">
                <ServiceLogo key={service.code} name={service.name} size={24} logoUrl={service.logoUrl} />
                {service.name}
              </p>

              {loadingOperators ? (
                <p className="mt-3 flex items-center gap-2 text-xs text-muted"><Loader2 className="size-4 animate-spin" /> Checking available options…</p>
              ) : operators.length > 0 ? (
                <label className="mt-3 block">
                  <span className="mb-1.5 block text-[11px] font-bold text-muted">Choose an option</span>
                  <select
                    value={operatorId}
                    onChange={(event) => setOperatorId(event.target.value)}
                    className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-txt outline-none focus:border-primary"
                  >
                    {operators.map((item) => (
                      <option key={item.operatorId} value={item.operatorId}>
                        {service?.name ?? "Number"} {item.operatorId} · {formatMoney(item.priceCents)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="mt-3 text-xs leading-5 text-muted">
                  {service ? "No numbers are available for this service right now. Choose another service or try again later." : "Select a service to check availability."}
                </p>
              )}

              <div className="mt-3 flex items-end justify-between border-t border-line pt-3">
                <span className="text-[11px] font-semibold text-muted">Your price</span>
                <span className="text-2xl font-extrabold tabular-nums text-primary">
                  {selectedOperator ? formatMoney(selectedOperator.priceCents) : "—"}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-4 text-muted">Your number stays active for up to 20 minutes while you wait for a code.</p>
            </div>
            <button
              type="button"
              disabled={busy || !ordersEnabled || !country || !service || !selectedOperator}
              onClick={rentNumber}
              className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-extrabold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <><Smartphone className="size-4" /> Get a number</>}
            </button>
            {!ordersEnabled && !catalogError && (
              <p className="mt-2 text-center text-[11px] font-medium text-muted">Number ordering is temporarily unavailable.</p>
            )}
          </section>
        )}
      </div>

      <div className="hidden gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_20rem]">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-soft">
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">1. Choose country</h2>
            <span className="text-[11px] font-semibold text-muted">{countries.length} available</span>
          </div>
          <label className="relative mt-3 block">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              value={countrySearch}
              onChange={(event) => setCountrySearch(event.target.value)}
              placeholder="Search countries or dial codes"
              aria-label="Search countries"
              className="h-10 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-xs font-medium text-txt outline-none placeholder:text-muted focus:border-primary"
            />
          </label>
          <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {loadingCountries ? (
              <p className="flex items-center gap-2 px-2 py-4 text-xs text-muted"><Loader2 className="size-4 animate-spin" /> Loading countries…</p>
            ) : filteredCountries.length ? filteredCountries.map((item) => (
              <button
                key={item.iso2}
                type="button"
                onClick={() => chooseCountry(item)}
                className={clsx(
                  "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition",
                  country?.iso2 === item.iso2
                    ? "border-primary bg-primary-soft text-primary-ink"
                    : "border-transparent bg-surface-2/60 text-txt hover:border-line",
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <CountryFlag country={item} className="size-5 shrink-0 rounded-sm object-cover text-base" />
                  <span className="truncate">{item.name}</span>
                  <span className="shrink-0 text-muted">{item.phoneCode}</span>
                </span>
                {country?.iso2 === item.iso2 && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
              </button>
            )            ) : (
              <p className="px-2 py-4 text-xs text-muted">
                {countries.length
                  ? "No countries match that search."
                  : catalogError
                    ? "The country list is temporarily unavailable. Please try again later."
                    : "No enabled countries are available."}
              </p>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-soft">
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">2. Choose service</h2>
            <span className="text-[11px] font-semibold text-muted">{services.length} services</span>
          </div>
          <label className="relative mt-3 block">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              value={serviceSearch}
              onChange={(event) => setServiceSearch(event.target.value)}
              placeholder="Search services"
              aria-label="Search services"
              disabled={!country}
              className="h-10 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-xs font-medium text-txt outline-none placeholder:text-muted focus:border-primary disabled:opacity-50"
            />
          </label>
          <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {loadingServices ? (
              <p className="flex items-center gap-2 px-2 py-4 text-xs text-muted"><Loader2 className="size-4 animate-spin" /> Loading services…</p>
            ) : !country ? (
              <p className="px-2 py-4 text-xs text-muted">Choose a country to see its services.</p>
            ) : filteredServices.length ? filteredServices.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => chooseService(item)}
                className={clsx(
                  "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition",
                  service?.code === item.code
                    ? "border-primary bg-primary-soft text-primary-ink"
                    : "border-transparent bg-surface-2/60 text-txt hover:border-line",
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <ServiceLogo name={item.name} size={20} logoUrl={item.logoUrl} />
                  <span className="truncate">{item.name}</span>
                </span>
                {service?.code === item.code && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
              </button>
            )) : (
              <p className="px-2 py-4 text-xs text-muted">{services.length ? "No services match that search." : "No services are available for this country right now."}</p>
            )}
          </div>
        </section>

        <aside className="h-fit rounded-3xl border border-line bg-surface p-5 shadow-soft">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">3. Choose number</h2>
          <div className="mt-4 rounded-2xl bg-surface-2 p-4">
            <p className="text-xs text-muted">
              {country && <CountryFlag country={country} className="mr-1 inline-block size-5 rounded-sm object-cover align-middle text-base" />}
              {country?.name ?? "Choose a country"}
            </p>
            <p className="mt-1 flex items-center gap-2 text-lg font-extrabold text-txt">
              {service && <ServiceLogo key={service.code} name={service.name} size={24} logoUrl={service.logoUrl} />}
              {service?.name ?? "Choose a service"}
            </p>

            {loadingOperators ? (
              <p className="mt-4 flex items-center gap-2 text-xs text-muted"><Loader2 className="size-4 animate-spin" /> Checking available options…</p>
            ) : operators.length > 0 ? (
              <label className="mt-4 block">
                <span className="mb-1.5 block text-[11px] font-bold text-muted">Choose an option</span>
                <select
                  value={operatorId}
                  onChange={(event) => setOperatorId(event.target.value)}
                  className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-txt outline-none focus:border-primary"
                >
                  {operators.map((item) => (
                    <option key={item.operatorId} value={item.operatorId}>
                      {service?.name ?? "Number"} · Operator {item.operatorId} · {formatMoney(item.priceCents)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="mt-3 text-xs leading-5 text-muted">
                {service ? "No numbers are available for this service right now. Choose another service or try again later." : "Select a service to check availability."}
              </p>
            )}

            <div className="mt-4 flex items-end justify-between border-t border-line pt-3">
              <span className="text-[11px] font-semibold text-muted">Your price</span>
              <span className="text-2xl font-extrabold tabular-nums text-primary">
                {selectedOperator ? formatMoney(selectedOperator.priceCents) : "—"}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-4 text-muted">Your number stays active for up to 20 minutes while you wait for a code.</p>
          </div>
          <button
            type="button"
            disabled={busy || !ordersEnabled || !country || !service || !selectedOperator}
            onClick={rentNumber}
            className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <><Smartphone className="size-4" /> Get a number</>}
          </button>
          {!ordersEnabled && !catalogError && (
            <p className="mt-2 text-center text-[11px] font-medium text-muted">Number ordering is temporarily unavailable.</p>
          )}
        </aside>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-extrabold text-txt">Your activations ({orders.length})</h2>
            <p className="mt-1 text-[11px] text-muted">Codes and expiry status refresh automatically while an activation is open.</p>
          </div>
          {orders.some(orderNeedsPolling) && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[10px] font-bold text-primary-ink">
              <RefreshCw className="size-3 animate-spin" /> Live updates
            </span>
          )}
        </div>
        {orders.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Smartphone}
            title="No activations yet"
            description="Choose a country and service above to start your first number activation."
          />
        ) : (
          <ul className="divide-y divide-line">
            {orders.map((order) => {
              const remaining = getCountdown(order.expiresAt, now);
              const refunded = order.status === "refunded" || order.refundedCents >= order.amountCents;
              const open = orderNeedsPolling(order);
              const statusLabel = refunded ? "Refunded" : order.status.replaceAll("_", " ");
              const statusTone = refunded
                ? "bg-surface-2 text-muted"
                : order.status === "failed"
                  ? "bg-danger-soft text-danger-ink"
                  : order.status === "expired"
                    ? "bg-warning-soft text-warning-ink"
                    : "bg-surface-2 text-muted";
              return (
                <li key={order.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
                  <div className="w-full min-w-0 sm:min-w-[220px] sm:flex-1">
                    <p className="text-xs font-bold text-muted">
                      {order.title} · <span className="mono break-all">{order.reference}</span>
                    </p>
                    {order.phoneNumber ? (
                      <button
                        type="button"
                        onClick={() => void copy(order.phoneNumber)}
                        className="mono mt-1 inline-flex items-center gap-1.5 text-base font-extrabold text-txt hover:text-primary"
                      >
                        {order.phoneNumber}<Copy className="size-3.5 text-muted" />
                      </button>
                    ) : open ? (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                        <Loader2 className="size-3.5 animate-spin" /> Getting your number ready…
                      </p>
                    ) : null}
                    {open && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
                        <Clock3 className="size-3.5" />
                        {remaining > 0 ? `Code window ${formatCountdown(remaining)}` : "Activation window ended"}
                      </p>
                    )}
                    {pollErrors[order.id] && (
                      <p role="status" className="mt-1 text-[11px] font-medium text-danger">{pollErrors[order.id]}</p>
                    )}
                  </div>

                  <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
                    {order.otpCode ? (
                      <button
                        type="button"
                        onClick={() => void copy(order.otpCode)}
                        className="mono inline-flex items-center gap-2 rounded-xl bg-success-soft px-3.5 py-2 text-sm font-extrabold tracking-widest text-success-ink"
                      >
                        <MessageSquare className="size-3.5" /> {order.otpCode}<Copy className="size-3" />
                      </button>
                    ) : open ? (
                      <>
                        <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-extrabold capitalize text-muted">
                          {order.status === "needs_review" ? "Checking delivery" : order.status === "provisioning" ? "Setting up" : "Waiting for code"}
                        </span>
                        <button
                          type="button"
                          disabled={remaining > 0 || cancellingId === order.id}
                          onClick={() => void cancelNumber(order.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted hover:border-danger hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {cancellingId === order.id
                            ? <Loader2 className="size-3.5 animate-spin" />
                            : <XCircle className="size-3.5" />}
                          {remaining > 0 ? `Cancel in ${formatCountdown(remaining)}` : "Check & cancel"}
                        </button>
                      </>
                    ) : (
                      <span className={clsx(
                        "rounded-full px-3 py-1 text-xs font-extrabold capitalize",
                        statusTone,
                      )}>
                        {statusLabel}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
