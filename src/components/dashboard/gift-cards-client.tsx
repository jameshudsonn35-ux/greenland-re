"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowRight, BadgeCheck, Check, CheckCircle2, ChevronDown, Copy, Eye, Gift, Globe2, Info, Loader2, LockKeyhole, Search, ShieldCheck, X, Zap } from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Avatar } from "@/components/ui/avatar";
import { CountryFlag } from "@/components/ui/country-flag";
import type { CountryOption } from "@/lib/geo-data";

export interface GcOffer {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerAvatarName: string;
  sellerAvatarPicture: string | null;
  sellerAvatarColor: string;
  brandSlug: string;
  imageUrl: string;
  brand: string;
  category: string;
  region: string;
  faceValueCents: number;
  priceCents: number;
  stock: number;
  color: string;
  isInstant: boolean;
}

interface GcBrand {
  slug: string;
  name: string;
  category: string;
  imageUrl: string;
}

function getCountryForRegion(region: string, countries: CountryOption[]): CountryOption | null {
  const normalized = region.trim().toUpperCase();
  const iso2 = normalized === "UK" ? "GB" : normalized;
  return (
    countries.find((country) => country.iso2 === iso2) ??
    countries.find((country) => country.name.toLowerCase() === region.trim().toLowerCase()) ??
    null
  );
}

export interface GcOrder {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  amountCents: number;
  status: string;
  deliveryPayload: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export function GiftCardsClient({
  offers,
  brands,
  countries,
  initialOrders,
}: {
  offers: GcOffer[];
  brands: GcBrand[];
  countries: CountryOption[];
  initialOrders: GcOrder[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<"browse" | "orders">("browse");
  const [cat, setCat] = useState("All");
  const [brandSlug, setBrandSlug] = useState("All");
  const [region, setRegion] = useState("All");
  const [filterPicker, setFilterPicker] = useState<"brand" | "region" | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<GcOffer | null>(null);
  const [orders, setOrders] = useState(initialOrders);
  const [howOpen, setHowOpen] = useState(false);

  const cats = ["All", ...new Set(brands.map((brand) => brand.category))];
  const selectedBrand = brands.find((brand) => brand.slug === brandSlug);
  const regions = [...new Set(offers.map((offer) => offer.region).filter((value) => value.trim() !== ""))].sort((a, b) => a.localeCompare(b));
  const visibleBrands = brands.filter((brand) =>
    `${brand.name} ${brand.category}`.toLowerCase().includes(pickerQuery.trim().toLowerCase())
  );
  const visibleRegions = regions.filter((value) => {
    const country = getCountryForRegion(value, countries);
    return `${value} ${country?.name ?? ""}`.toLowerCase().includes(pickerQuery.trim().toLowerCase());
  });
  const selectedRegionCountry = region === "All" ? null : getCountryForRegion(region, countries);
  const filtered = offers.filter((o) =>
    (cat === "All" || o.category === cat)
    && (brandSlug === "All" || o.brandSlug === brandSlug)
    && (region === "All" || o.region === region)
    && (search.trim() === "" || `${o.brand} ${o.region} ${o.category} ${o.sellerName}`.toLowerCase().includes(search.trim().toLowerCase()))
  );

  const confirmPurchase = async () => {
    if (!selectedOffer) return;
    const offer = selectedOffer;
    setBusyId(offer.id);
    try {
      const res = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "giftcard",
          giftCardOfferId: offer.id,
          idempotencyKey: crypto.randomUUID(),
          title: `${offer.brand} gift-card order`,
          amountCents: offer.priceCents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Purchase failed", "error");
        return;
      }
      setOrders((prev) => [data.order, ...prev]);
      setSelectedOffer(null);
      setTab("orders");
      toast("Order placed. Your payment is held while the seller prepares your card.", "success");
      router.refresh();
    } catch {
      toast("Could not place the order. Please try again.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const act = async (id: string, action: "reveal" | "confirm" | "refund") => {
    try {
      const res = await fetch(`/api/service-orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: action === "refund" ? "cancel" : action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not update this order.", "error");
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === id ? data.order : o)));
      toast(action === "reveal" ? "Code revealed. Check the region before redeeming." : action === "confirm" ? "Order confirmed and seller funds released." : "Order cancelled and refunded to your wallet.", "success");
      router.refresh();
    } catch {
      toast("Could not update this order. Please try again.", "error");
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Digital cards"
        icon="gift"
        title="Gift cards marketplace"
        description="Shop discounted, region-labeled gift cards from Greenland sellers. Your wallet payment stays on hold until you confirm delivery."
        actions={
          <button type="button" onClick={() => setHowOpen(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3.5 text-xs font-extrabold text-white transition hover:bg-white/20 cursor-pointer">
            <Info className="size-4" /> How it works
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
          <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="size-5" /></span>
          <div><p className="text-xs font-extrabold text-txt">Payment held securely</p><p className="mt-0.5 text-[11px] text-muted">Released after you confirm</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
          <span className="grid size-10 place-items-center rounded-xl bg-success-soft text-success-ink"><BadgeCheck className="size-5" /></span>
          <div><p className="text-xs font-extrabold text-txt">Clear card details</p><p className="mt-0.5 text-[11px] text-muted">Check brand and region first</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
          <span className="grid size-10 place-items-center rounded-xl bg-surface-2 text-txt"><LockKeyhole className="size-5" /></span>
          <div><p className="text-xs font-extrabold text-txt">Buyer-controlled reveal</p><p className="mt-0.5 text-[11px] text-muted">Code stays private until you reveal</p></div>
        </div>
      </div>

      <nav className="flex gap-1 border-b border-line" aria-label="Gift card marketplace sections">
        {(["browse", "orders"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={clsx(
              "-mb-px inline-flex min-h-11 items-center border-b-2 px-4 text-xs font-extrabold cursor-pointer",
              tab === t ? "border-primary text-primary" : "border-transparent text-muted hover:text-txt"
            )}
          >
            {t === "browse" ? "Browse offers" : `My gift-card orders (${orders.length})`}
          </button>
        ))}
      </nav>

      {tab === "browse" ? (
        <>
          <div className="grid gap-3 rounded-2xl border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_13rem_13rem]">
            <label className="relative min-w-0 sm:col-span-2 lg:col-span-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search brand, region or seller" className="h-10 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-xs text-txt outline-none focus:border-primary/50" />
            </label>
            <button
              type="button"
              onClick={() => { setPickerQuery(""); setFilterPicker("brand"); }}
              aria-label={`Brand: ${selectedBrand?.name ?? "All brands"}`}
              aria-haspopup="dialog"
              aria-expanded={filterPicker === "brand"}
              className="flex h-11 min-w-0 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 text-left text-xs font-bold text-txt transition hover:border-primary/40 cursor-pointer"
            >
              <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface p-0.5">
                {selectedBrand ? (
                  <Image src={selectedBrand.imageUrl} alt="" width={64} height={36} className="h-7 w-12 object-contain" />
                ) : (
                  <Gift className="size-4 text-primary" />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">{selectedBrand?.name ?? "All brands"}</span>
              <ChevronDown className="size-4 shrink-0 text-muted" />
            </button>
            <button
              type="button"
              onClick={() => { setPickerQuery(""); setFilterPicker("region"); }}
              aria-label={`Country or region: ${region === "All" ? "All countries" : selectedRegionCountry?.name ?? region}`}
              aria-haspopup="dialog"
              aria-expanded={filterPicker === "region"}
              className="flex h-11 min-w-0 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 text-left text-xs font-bold text-txt transition hover:border-primary/40 cursor-pointer"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface">
                {selectedRegionCountry ? (
                  <CountryFlag
                    iso2={selectedRegionCountry.iso2}
                    name={selectedRegionCountry.name}
                    flagImage={selectedRegionCountry.flagImage}
                    flagEmoji={selectedRegionCountry.flagEmoji}
                  />
                ) : (
                  <Globe2 className="size-4 text-muted" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {region === "All" ? "All countries" : selectedRegionCountry?.name ?? region}
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted" />
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {cats.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={clsx(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer",
                  cat === c ? "border-primary bg-primary text-primary-foreground" : "border-line bg-surface text-muted hover:text-txt"
                )}
              >
                {c}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Gift}
              title={offers.length === 0 ? "No gift-card offers yet" : "No offers match these filters"}
              description={offers.length === 0 ? "Sellers will appear here when they publish available card inventory." : "Try another brand, search term or category."}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((o) => (
              <article key={o.id} className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-soft transition duration-300 hover:-translate-y-1 hover:border-primary/40">
                <div className="relative overflow-hidden bg-gradient-to-br from-primary-soft via-surface-2 to-surface px-5 pb-5 pt-5">
                  <div className="absolute -right-8 -top-10 size-36 rounded-full bg-primary/10 blur-2xl" aria-hidden="true" />
                  <div className="relative flex items-start gap-3">
                    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-surface p-1 shadow-soft">
                      <Image src={o.imageUrl} alt={`${o.brand} gift card logo`} width={96} height={54} className="h-11 w-full object-contain" />
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <h2 className="truncate text-base font-extrabold text-txt">{o.brand}</h2>
                      <p className="mt-1 text-xs font-semibold text-muted">{o.category} <span aria-hidden="true">·</span> <span className="font-bold text-txt">{o.region}</span></p>
                    </div>
                    {o.isInstant && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/80 px-2 py-1 text-[10px] font-extrabold text-primary ring-1 ring-primary/10"><Zap className="size-3" /> Fast</span>}
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="rounded-2xl border border-primary/15 bg-primary/5 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Your price</p>
                        <p className="mt-1 text-2xl font-extrabold tabular-nums text-txt">{formatMoney(o.priceCents)}</p>
                      </div>
                      <span className="rounded-full bg-success-soft px-2.5 py-1 text-[10px] font-extrabold text-success-ink">
                        {Math.max(0, Math.round((1 - o.priceCents / o.faceValueCents) * 100))}% off
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-surface-2 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Available</p>
                      <p className="mt-1 truncate text-sm font-extrabold tabular-nums text-txt">{o.stock} cards</p>
                    </div>
                    <div className="rounded-xl bg-surface-2 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Face value</p>
                      <p className="mt-1 truncate text-sm font-extrabold text-txt">{formatMoney(o.faceValueCents)}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2 border-y border-line py-3">
                    <Avatar
                      name={o.sellerAvatarName}
                      avatarPicture={o.sellerAvatarPicture}
                      avatarColor={o.sellerAvatarColor}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-muted">Sold by</p>
                      <p className="truncate text-xs font-extrabold text-txt">{o.sellerName}</p>
                    </div>
                  </div>
                  <div className="mt-auto pt-4">
                    <button
                      type="button"
                      disabled={busyId !== null || o.stock <= 0}
                      onClick={() => setSelectedOffer(o)}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-extrabold text-primary-foreground shadow-soft transition hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
                    >
                      {busyId === o.id ? <Loader2 className="size-4 animate-spin" /> : <>Buy gift card <ArrowRight className="size-4" /></>}
                    </button>
                  </div>
                </div>
              </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          {orders.length === 0 ? (
            <EmptyState
              variant="inline"
              icon={Gift}
              title="No gift-card orders yet"
              description="Buy an offer from the shop and your card delivery details will appear here."
            />
          ) : (
            <ul className="divide-y divide-line">
              {orders.map((o) => {
                const revealed = Boolean(o.details.revealed);
                return (
                  <li key={o.id} className="space-y-3 px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="mono text-[11px] font-extrabold text-primary">{o.reference}</span>
                        <p className="text-sm font-extrabold text-txt">{o.title}</p>
                        <p className="text-xs text-muted">{o.subtitle} · {formatDateTime(o.createdAt)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[10px] font-extrabold capitalize text-txt">{o.status}</span>
                        <span className="text-sm font-extrabold text-txt tabular-nums">{formatMoney(o.amountCents)}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {o.status === "pending" && <p className="w-full text-xs text-muted">Payment is held. The seller still needs to deliver the card code.</p>}
                      {o.status === "delivered" && !revealed && <p className="w-full text-xs text-muted">Code delivered. Reveal it, verify the region and redeem it before confirming.</p>}
                      {o.deliveryPayload && (
                        revealed ? (
                          <button
                            type="button"
                            onClick={() => { navigator.clipboard?.writeText(o.deliveryPayload); toast("Code copied!", "success"); }}
                            className="mono inline-flex items-center gap-2 rounded-xl bg-success-soft px-3.5 py-2 text-xs font-extrabold text-success-ink cursor-pointer"
                          >
                            {o.deliveryPayload} <Copy className="size-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => act(o.id, "reveal")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-extrabold text-primary-foreground cursor-pointer"
                          >
                            <Eye className="size-3.5" /> Reveal code
                          </button>
                        )
                      )}
                      {o.status === "delivered" && revealed && (
                        <button
                          type="button"
                          onClick={() => act(o.id, "confirm")}
                          className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
                        >
                          <CheckCircle2 className="size-3.5" /> Confirm delivery
                        </button>
                      )}
                      {o.status === "pending" && (
                        <button type="button" onClick={() => act(o.id, "refund")} className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs font-bold text-muted hover:text-danger cursor-pointer">
                          Cancel order
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {filterPicker && (
        <div
          className="fixed inset-0 z-[80] flex min-h-dvh items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gift-card-filter-picker-title"
          onClick={() => setFilterPicker(null)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              setFilterPicker(null);
            }
          }}
        >
          <section onClick={(event) => event.stopPropagation()} className="relative flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift sm:rounded-2xl">
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 id="gift-card-filter-picker-title" className="text-base font-extrabold text-txt">
                  {filterPicker === "brand" ? "Choose a gift-card brand" : "Choose a country or region"}
                </h2>
                <p className="mt-0.5 text-xs text-muted">Select an option to filter the available offers.</p>
              </div>
              <button type="button" onClick={() => setFilterPicker(null)} aria-label="Close filter selection" className="grid size-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-surface-2 hover:text-txt cursor-pointer">
                <X className="size-4" />
              </button>
            </header>
            <div className="border-b border-line p-4">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  autoFocus
                  value={pickerQuery}
                  onChange={(event) => setPickerQuery(event.target.value)}
                  aria-label={filterPicker === "brand" ? "Search gift-card brands" : "Search countries or regions"}
                  placeholder={filterPicker === "brand" ? "Search brands" : "Search countries or regions"}
                  className="min-h-11 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
            </div>
            <div className="max-h-[60vh] flex-1 space-y-1 overflow-y-auto p-3" role="listbox" aria-label={filterPicker === "brand" ? "Gift-card brands" : "Countries and regions"}>
              {filterPicker === "brand" ? (
                <>
                  <button
                    type="button"
                    role="option"
                    aria-selected={brandSlug === "All"}
                    onClick={() => { setBrandSlug("All"); setFilterPicker(null); }}
                    className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-surface-2", brandSlug === "All" && "bg-primary/5")}
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-primary"><Gift className="size-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-extrabold text-txt">All brands</span>
                      <span className="mt-0.5 block text-[11px] text-muted">Show every available brand</span>
                    </span>
                    {brandSlug === "All" && <Check className="size-4 text-primary" />}
                  </button>
                  {visibleBrands.map((brand) => (
                    <button
                      key={brand.slug}
                      type="button"
                      role="option"
                      aria-selected={brandSlug === brand.slug}
                      onClick={() => { setBrandSlug(brand.slug); setFilterPicker(null); }}
                      className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-surface-2", brandSlug === brand.slug && "bg-primary/5")}
                    >
                      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-sm">
                        <Image src={brand.imageUrl} alt="" width={72} height={40} className="h-8 w-full object-contain" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-extrabold text-txt">{brand.name}</span>
                        <span className="mt-0.5 block text-[11px] text-muted">{brand.category}</span>
                      </span>
                      {brandSlug === brand.slug && <Check className="size-4 text-primary" />}
                    </button>
                  ))}
                  {visibleBrands.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No matching gift-card brands.</p>}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    role="option"
                    aria-selected={region === "All"}
                    onClick={() => { setRegion("All"); setFilterPicker(null); }}
                    className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-surface-2", region === "All" && "bg-primary/5")}
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface-2">
                      <Globe2 className="size-5 text-muted" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-extrabold text-txt">All countries</span>
                      <span className="mt-0.5 block text-[11px] text-muted">Show offers from any country or region</span>
                    </span>
                    {region === "All" && <Check className="size-4 text-primary" />}
                  </button>
                  {visibleRegions.map((value) => {
                    const country = getCountryForRegion(value, countries);
                    return (
                      <button
                        key={value}
                        type="button"
                        role="option"
                        aria-selected={region === value}
                        onClick={() => { setRegion(value); setFilterPicker(null); }}
                        className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-surface-2", region === value && "bg-primary/5")}
                      >
                        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface-2">
                          {country ? (
                            <CountryFlag
                              iso2={country.iso2}
                              name={country.name}
                              flagImage={country.flagImage}
                              flagEmoji={country.flagEmoji}
                            />
                          ) : (
                            <Globe2 className="size-5 text-muted" aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-extrabold text-txt">{country?.name ?? value}</span>
                          {country && <span className="mt-0.5 block text-[11px] text-muted">{value}</span>}
                        </span>
                        {region === value && <Check className="size-4 text-primary" />}
                      </button>
                    );
                  })}
                  {visibleRegions.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No matching countries or regions.</p>}
                </>
              )}
            </div>
          </section>
        </div>
      )}
      {selectedOffer && (
        <div
          className="fixed inset-0 z-[90] flex min-h-dvh items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gift-card-purchase-title"
          onClick={() => busyId === null && setSelectedOffer(null)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && busyId === null) {
              event.stopPropagation();
              setSelectedOffer(null);
            }
          }}
        >
          <section onClick={(event) => event.stopPropagation()} className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift sm:rounded-2xl">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 id="gift-card-purchase-title" className="text-base font-extrabold text-txt">Confirm your purchase</h2>
                <p className="mt-0.5 text-xs text-muted">Review the gift card details before you pay.</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOffer(null)}
                disabled={busyId !== null}
                aria-label="Close purchase confirmation"
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-surface-2 hover:text-txt disabled:opacity-50 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </header>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="flex items-center gap-3 border-b border-line pb-4">
                <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface-2 p-1">
                  <Image src={selectedOffer.imageUrl} alt="" width={72} height={40} className="h-9 w-full object-contain" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-extrabold text-txt">{selectedOffer.brand} gift card</h3>
                  <p className="mt-0.5 text-xs text-muted">{selectedOffer.category} · {selectedOffer.region}</p>
                </div>
                <Avatar
                  name={selectedOffer.sellerAvatarName}
                  avatarPicture={selectedOffer.sellerAvatarPicture}
                  avatarColor={selectedOffer.sellerAvatarColor}
                  size="sm"
                />
              </div>
              <dl className="space-y-3 rounded-xl border border-line p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Seller</dt>
                  <dd className="truncate text-right font-bold text-txt">{selectedOffer.sellerName}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Country or region</dt>
                  <dd className="font-bold text-txt">{selectedOffer.region}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Card face value</dt>
                  <dd className="font-bold tabular-nums text-txt">{formatMoney(selectedOffer.faceValueCents)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-line pt-3">
                  <dt className="font-extrabold text-txt">Total to pay</dt>
                  <dd className="text-base font-extrabold tabular-nums text-txt">{formatMoney(selectedOffer.priceCents)}</dd>
                </div>
              </dl>
              <div className="rounded-xl border border-warning/20 bg-warning-soft p-3.5 text-xs leading-relaxed text-warning-ink">
                Make sure the card’s brand and region are right for you. This amount will be debited from your wallet and held until you confirm delivery.
              </div>
            </div>
            <footer className="flex flex-col-reverse gap-2 border-t border-line bg-surface-2/60 p-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setSelectedOffer(null)}
                disabled={busyId !== null}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-bold text-muted transition hover:text-txt disabled:opacity-50 cursor-pointer"
              >
                Go back
              </button>
              <button
                type="button"
                onClick={confirmPurchase}
                disabled={busyId !== null}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
              >
                {busyId === selectedOffer.id ? <Loader2 className="size-4 animate-spin" /> : <LockKeyhole className="size-4" />}
                {busyId === selectedOffer.id ? "Processing…" : `Place order · ${formatMoney(selectedOffer.priceCents)}`}
              </button>
            </footer>
          </section>
        </div>
      )}
      {howOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onClick={() => setHowOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="gift-card-how-title" onClick={(event) => event.stopPropagation()} className="w-full max-w-lg overflow-hidden rounded-3xl border border-line bg-surface shadow-lift">
            <div className="flex items-start justify-between gap-4 border-b border-line p-5 sm:p-6">
              <div><p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary">Buyer protection</p><h2 id="gift-card-how-title" className="mt-1 text-xl font-extrabold text-txt">How gift cards work</h2><p className="mt-1 text-xs text-muted">A clear handoff between you and the seller.</p></div>
              <button type="button" onClick={() => setHowOpen(false)} aria-label="Close dialog" className="grid size-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:text-txt cursor-pointer"><X className="size-4" /></button>
            </div>
            <ol className="space-y-4 p-5 sm:p-6">
              {[
                ["Choose carefully", "Check the brand, face value and region. Card codes are usually region-specific and may be difficult to reverse after redemption."],
                ["Pay from your wallet", "The order amount is debited from your wallet and held while the seller fulfills the order. It is not released to the seller yet."],
                ["Reveal and verify", "The seller submits the real card code. Reveal it only when ready, then verify the region and redeem it with the card issuer."],
                ["Confirm the handoff", "Confirm only after the code works. Confirmation releases the held amount to the seller. Cancel before delivery for a wallet refund; if a delivered code has a problem, contact support before confirming."],
              ].map(([title, description], index) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-extrabold text-primary">{index + 1}</span>
                  <div><p className="text-xs font-extrabold text-txt">{title}</p><p className="mt-1 text-xs leading-relaxed text-muted">{description}</p></div>
                </li>
              ))}
            </ol>
            <div className="border-t border-line bg-surface-2/60 px-5 py-4 text-[11px] leading-relaxed text-muted sm:px-6">
              Never buy a gift card to pay a person who contacted you unexpectedly, and never share a revealed code outside its issuer&apos;s redemption flow. Need help? <Link href="/dashboard/support" className="font-extrabold text-primary underline underline-offset-2">Contact support</Link>.
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
