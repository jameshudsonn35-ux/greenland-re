"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Globe2,
  Info,
  Loader2,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { Avatar } from "@/components/ui/avatar";
import { CountryFlag } from "@/components/ui/country-flag";
import { formatDateTime } from "@/lib/format";
import type { CountryOption } from "@/lib/geo-data";
import type { P2pAssetOption } from "@/lib/p2p-types";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";

interface Offer {
  id: string;
  sellerId: string | null;
  merchantName: string;
  merchantAvatarPicture: string | null;
  merchantColor: string;
  side: string;
  asset: string;
  network: string;
  fiatCurrency: string;
  pricePerUnit: number;
  minAmount: number;
  maxAmount: number;
  availableAmount: number;
  paymentMethod: string;
  canTrade: boolean;
  completionRate: number;
  tradesCount: number;
  isVerified: boolean;
  terms: string;
}

interface P2pOrder {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  status: string;
  details: Record<string, unknown>;
  createdAt: string;
}

const statusLabels: Record<string, string> = {
  pending: "Awaiting payment",
  processing: "Payment sent",
  delivered: "Crypto sent",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "In dispute",
};

const fiatCurrencies = [
  { code: "ALL", label: "All currencies" },
  { code: "USD", label: "US Dollar" },
  { code: "NGN", label: "Nigerian Naira" },
  { code: "EUR", label: "Euro" },
  { code: "GBP", label: "British Pound" },
] as const;

const currencyCountryPreference: Record<string, string[]> = {
  USD: ["US"],
  NGN: ["NG"],
  EUR: ["DE", "FR"],
  GBP: ["GB"],
};

function getCurrencyCountries(countries: CountryOption[], code: string) {
  const matchingCountries = countries.filter((country) => country.currencyCode === code);
  const preferred = (currencyCountryPreference[code] ?? [])
    .map((iso2) => matchingCountries.find((country) => country.iso2 === iso2))
    .filter((country): country is CountryOption => Boolean(country));
  const orderedCountries = [...preferred, ...matchingCountries.filter(
    (country) => !preferred.some((preferredCountry) => preferredCountry.iso2 === country.iso2),
  )];

  return {
    displayCountries: orderedCountries.slice(0, 2),
    matchingCountries,
  };
}

function CurrencyCountryFlags({
  countries,
  currencyCode,
  countryCount,
}: {
  countries: CountryOption[];
  currencyCode: string;
  countryCount: number;
}) {
  if (countries.length === 0) {
    return <Globe2 className="size-4 shrink-0 text-muted" aria-hidden="true" />;
  }

  return (
    <span
      role="img"
      aria-label={`${countries.map((country) => country.name).join(" and ")} use ${currencyCode}`}
      className="flex shrink-0 items-center -space-x-1"
    >
      {countries.map((country) => (
        <CountryFlag
          key={country.iso2}
          iso2={country.iso2}
          name={country.name}
          flagImage={country.flagImage}
          flagEmoji={country.flagEmoji}
          className="border-2 border-surface"
        />
      ))}
      {countryCount > countries.length && (
        <span aria-hidden="true" className="ml-1 text-[10px] font-bold text-muted">
          +{countryCount - countries.length}
        </span>
      )}
    </span>
  );
}

function cryptoQuantity(fiatAmount: number, price: number): number {
  return Math.floor((fiatAmount / price) * 100_000_000) / 100_000_000;
}

export function P2pAppClient({
  offers,
  assets,
  countries,
  initialOrders,
  canPostOffers,
}: {
  offers: Offer[];
  assets: P2pAssetOption[];
  countries: CountryOption[];
  initialOrders: P2pOrder[];
  canPostOffers: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<"board" | "orders">("board");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [assetFilter, setAssetFilter] = useState("ALL");
  const [fiat, setFiat] = useState("ALL");
  const [assetOpen, setAssetOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [assetQuery, setAssetQuery] = useState("");
  const [currencyQuery, setCurrencyQuery] = useState("");
  const [selected, setSelected] = useState<Offer | null>(null);
  const [fiatAmount, setFiatAmount] = useState("");
  const [receiveAddress, setReceiveAddress] = useState("");
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState(initialOrders);
  const [howOpen, setHowOpen] = useState(false);
  const assetCloseRef = useRef<HTMLButtonElement>(null);
  const currencyCloseRef = useRef<HTMLButtonElement>(null);
  const offerCloseRef = useRef<HTMLButtonElement>(null);
  const howCloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!selected && !howOpen && !currencyOpen && !assetOpen) return;

    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelected(null);
        setHowOpen(false);
        setCurrencyOpen(false);
        setAssetOpen(false);
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    if (selected) offerCloseRef.current?.focus();
    else if (howOpen) howCloseRef.current?.focus();
    else if (assetOpen) assetCloseRef.current?.focus();
    else currencyCloseRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selected, howOpen, currencyOpen, assetOpen]);

  const filtered = offers.filter((offer) => {
    const matchingMakerSide = side === "buy" ? offer.side === "sell" : offer.side === "buy";
    return (
      matchingMakerSide &&
      (assetFilter === "ALL" || offer.asset === assetFilter) &&
      (fiat === "ALL" || offer.fiatCurrency === fiat)
    );
  });
  const matchingSideOffers = offers.filter((offer) =>
    side === "buy" ? offer.side === "sell" : offer.side === "buy"
  );
  const matchingCurrencyOffers = matchingSideOffers.filter(
    (offer) => assetFilter === "ALL" || offer.asset === assetFilter
  );
  const matchingAssetOffers = matchingSideOffers.filter(
    (offer) => fiat === "ALL" || offer.fiatCurrency === fiat
  );
  const selectedAsset = assets.find((asset) => asset.symbol === assetFilter);
  const assetOptions = [
    { symbol: "ALL", name: "All crypto assets", logoUrl: "", color: "#64748b" },
    ...assets,
  ].map((asset) => ({
    ...asset,
    count:
      asset.symbol === "ALL"
        ? matchingAssetOffers.length
        : matchingAssetOffers.filter((offer) => offer.asset === asset.symbol).length,
  }));
  const currencyOptions = fiatCurrencies.map((currency) => {
    const currencyCountries = currency.code === "ALL" ? null : getCurrencyCountries(countries, currency.code);
    return {
      ...currency,
      count:
        currency.code === "ALL"
          ? matchingCurrencyOffers.length
          : matchingCurrencyOffers.filter((offer) => offer.fiatCurrency === currency.code).length,
      countries: currencyCountries?.displayCountries ?? [],
      countryCount: currencyCountries?.matchingCountries.length ?? 0,
      countryNames: currencyCountries?.matchingCountries.map((country) => country.name).join(" ") ?? "",
    };
  });
  const visibleAssets = assetOptions.filter((asset) =>
    `${asset.name} ${asset.symbol}`.toLowerCase().includes(assetQuery.trim().toLowerCase())
  );
  const visibleCurrencies = currencyOptions.filter((currency) =>
    `${currency.label} ${currency.code} ${currency.countryNames}`.toLowerCase().includes(currencyQuery.trim().toLowerCase())
  );
  const selectedCurrency = currencyOptions.find((currency) => currency.code === fiat);

  const openTrade = (offer: Offer) => {
    setSelected(offer);
    setFiatAmount(String(offer.minAmount));
    setReceiveAddress("");
    setPaymentInstructions("");
    setIdempotencyKey(crypto.randomUUID());
  };

  const closeTrade = () => {
    setSelected(null);
    setReceiveAddress("");
    setPaymentInstructions("");
  };

  const openTradeRoom = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) return;

    const amount = Number(fiatAmount);
    const quantity = cryptoQuantity(amount, selected.pricePerUnit);
    if (!Number.isFinite(amount) || amount < selected.minAmount || amount > selected.maxAmount) {
      toast(`Enter an amount between ${selected.minAmount} and ${selected.maxAmount} ${selected.fiatCurrency}.`, "error");
      return;
    }
    if (quantity <= 0 || quantity > selected.availableAmount) {
      toast("This offer does not have enough crypto available for that amount.", "error");
      return;
    }
    if (side === "buy" && !/^[A-Za-z0-9:_-]{10,128}$/.test(receiveAddress.trim())) {
      toast("Enter a valid receiving wallet address.", "error");
      return;
    }
    if (side === "sell" && paymentInstructions.trim().length < 5) {
      toast("Add payment instructions so the buyer knows where to send fiat.", "error");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/p2p/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offerId: selected.id,
          tradeSide: side,
          fiatAmount: amount.toFixed(2),
          receiveAddress: side === "buy" ? receiveAddress.trim() : undefined,
          paymentInstructions: side === "sell" ? paymentInstructions.trim() : undefined,
          idempotencyKey,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        toast(data.error || "Could not open this trade.", "error");
        return;
      }

      setOrders((previous) => [data.order, ...previous.filter((order) => order.id !== data.order.id)]);
      closeTrade();
      toast(`P2P trade ${data.order.reference} opened.`, "success");
      router.push(`/dashboard/p2p/orders/${data.order.reference}`);
    } catch {
      toast("Could not reach the P2P service. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const amountPreview = selected
    ? cryptoQuantity(Number(fiatAmount) || 0, selected.pricePerUnit).toFixed(8).replace(/\.?0+$/, "")
    : "0";

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Peer-to-peer desk"
        icon="arrow-left-right"
        title="P2P crypto exchange"
        description="Trade directly with other users. Each order locks its quoted rate and reserves the offer quantity while the trade is open."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setHowOpen(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/35 px-4 text-xs font-extrabold text-white hover:bg-white/10"
            >
              <CircleHelp className="size-4" /> How it works
            </button>
            <Link
              href={canPostOffers ? "/dashboard/seller/p2p/ads" : "/dashboard/seller/plan"}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-4 text-xs font-extrabold text-primary-deep hover:bg-white/90"
            >
              {canPostOffers ? "Manage offers" : "Unlock seller offers"}
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        }
      />

      <nav className="flex gap-1 border-b border-line">
        {(["board", "orders"] as const).map((currentTab) => (
          <button
            key={currentTab}
            type="button"
            onClick={() => setTab(currentTab)}
            className={clsx(
              "-mb-px inline-flex min-h-11 items-center border-b-2 px-4 text-xs font-extrabold capitalize cursor-pointer",
              tab === currentTab ? "border-primary text-primary" : "border-transparent text-muted hover:text-txt"
            )}
          >
            {currentTab === "board" ? "Offer board" : `My P2P orders (${orders.length})`}
          </button>
        ))}
      </nav>

      {tab === "board" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-line bg-surface p-1">
              {(["buy", "sell"] as const).map((currentSide) => (
                <button
                  key={currentSide}
                  type="button"
                  onClick={() => setSide(currentSide)}
                  className={clsx(
                    "rounded-lg px-4 py-1.5 text-xs font-extrabold capitalize cursor-pointer",
                    side === currentSide ? "bg-primary text-primary-foreground" : "text-muted"
                  )}
                >
                  {currentSide} crypto
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={assetOpen}
              onClick={() => {
                setAssetQuery("");
                setAssetOpen(true);
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-bold text-txt hover:border-primary/40 md:ml-auto"
            >
              {selectedAsset && (
                <Image src={selectedAsset.logoUrl} alt="" width={18} height={18} className="size-[18px]" />
              )}
              <span className="text-muted">Asset</span>
              <span>{selectedAsset?.symbol ?? "All crypto"}</span>
              <ChevronDown className="size-4 text-muted" />
            </button>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={currencyOpen}
              onClick={() => {
                setCurrencyQuery("");
                setCurrencyOpen(true);
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-bold text-txt hover:border-primary/40"
            >
              {fiat === "ALL" ? (
                <Globe2 className="size-4 shrink-0 text-muted" aria-hidden="true" />
              ) : (
                <CurrencyCountryFlags
                  countries={selectedCurrency?.countries ?? []}
                  currencyCode={fiat}
                  countryCount={selectedCurrency?.countryCount ?? 0}
                />
              )}
              <span className="text-muted">Currency</span>
              <span>{selectedCurrency?.label ?? fiat}</span>
              <ChevronDown className="size-4 text-muted" />
            </button>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={BadgeCheck}
              title="No matching offers"
              description="Try another asset, currency, or trade side. Offers that need updated trade details remain unavailable until the seller updates them."
            />
          ) : (
            <div className="grid gap-3">
              <p className="text-xs font-semibold text-muted">
                {filtered.length} {filtered.length === 1 ? "offer" : "offers"}
              </p>
              {filtered.map((offer) => {
                const asset = assets.find((option) => option.symbol === offer.asset);
                return (
                  <article
                    key={offer.id}
                    className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-soft transition hover:border-primary/30 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-4"
                  >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      name={offer.merchantName}
                      avatarPicture={offer.merchantAvatarPicture}
                      avatarColor={offer.merchantColor}
                      size="lg"
                      className="rounded-2xl"
                    />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-sm font-extrabold text-txt">
                        <span className="truncate">{offer.merchantName}</span>
                        {offer.isVerified && <BadgeCheck aria-label="Verified merchant" className="size-4 shrink-0 text-primary" />}
                      </p>
                      <p className="text-xs text-muted">
                        {offer.tradesCount} trades · {offer.completionRate}% · {offer.paymentMethod}
                      </p>
                    </div>
                  </div>
                  <div className="grid min-w-0 grid-cols-2 items-end gap-x-4 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-3">
                    <div className="col-span-2 flex min-w-0 items-center gap-2 sm:col-span-1">
                      {asset && (
                        <Image
                          src={asset.logoUrl}
                          alt=""
                          width={32}
                          height={32}
                          className="size-8 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase text-muted">
                          Rate · {offer.network || "Network details needed"}
                        </p>
                        <p className="text-sm font-extrabold text-txt tabular-nums sm:text-base">
                          {offer.pricePerUnit.toLocaleString()} {offer.fiatCurrency} / {offer.asset}
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted">Fiat limits</p>
                      <p className="text-xs font-bold text-txt tabular-nums">
                        {offer.minAmount.toLocaleString()}–{offer.maxAmount.toLocaleString()} {offer.fiatCurrency}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted">Available</p>
                      <p className="text-xs font-bold text-txt tabular-nums">
                        {offer.availableAmount.toLocaleString(undefined, { maximumFractionDigits: 8 })} {offer.asset}
                      </p>
                    </div>
                    {offer.canTrade ? (
                      <button
                        type="button"
                        onClick={() => openTrade(offer)}
                        className="col-span-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer sm:col-span-1 sm:w-auto"
                      >
                        {side === "buy" ? `Buy ${offer.asset}` : `Sell ${offer.asset}`}
                      </button>
                    ) : (
                      <span className="col-span-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-center text-[11px] font-bold text-warning-ink sm:col-span-1 sm:w-auto">
                        Seller update required
                      </span>
                    )}
                  </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          {orders.length === 0 ? (
            <EmptyState
              variant="inline"
              icon={BadgeCheck}
              title="No P2P trades yet"
              description="Trades you start or receive from a merchant appear here."
            />
          ) : (
            <ul className="divide-y divide-line">
              {orders.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/dashboard/p2p/orders/${order.reference}`}
                    className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-surface-2/70"
                  >
                    <div>
                      <span className="mono text-[11px] font-extrabold text-primary">{order.reference}</span>
                      <p className="text-sm font-extrabold text-txt">{order.title}</p>
                      <p className="text-xs text-muted">
                        {order.subtitle} · {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-[10px] font-extrabold text-info-ink">
                        {statusLabels[order.status] ?? order.status}
                      </span>
                      <ArrowRight className="size-4 text-muted" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeTrade();
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="p2p-trade-title"
            onSubmit={openTradeRoom}
            className="max-h-[92vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl border border-line bg-surface p-5 shadow-lift sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-primary">
                  {side === "buy" ? "Buy from seller" : "Sell to buyer"}
                </p>
                <h2 id="p2p-trade-title" className="mt-1 text-lg font-extrabold text-txt">
                  {selected.asset} · {selected.merchantName}
                </h2>
                <p className="mt-1 text-xs text-muted">{selected.network} network · {selected.paymentMethod}</p>
              </div>
              <button
                ref={offerCloseRef}
                type="button"
                onClick={closeTrade}
                aria-label="Close trade form"
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:text-txt"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-surface-2 p-4">
              <div>
                <p className="text-[10px] font-bold uppercase text-muted">Rate</p>
                <p className="mt-1 text-sm font-extrabold text-txt">
                  {selected.pricePerUnit.toLocaleString()} {selected.fiatCurrency}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-muted">Available</p>
                <p className="mt-1 text-sm font-extrabold text-txt">
                  {selected.availableAmount.toLocaleString(undefined, { maximumFractionDigits: 8 })} {selected.asset}
                </p>
              </div>
            </div>

            <label className="grid gap-1.5 text-xs font-bold text-txt">
              Fiat amount ({selected.fiatCurrency})
              <input
                type="number"
                required
                min={selected.minAmount}
                max={Math.min(selected.maxAmount, selected.availableAmount * selected.pricePerUnit)}
                step="0.01"
                value={fiatAmount}
                onChange={(event) => setFiatAmount(event.target.value)}
                className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-base font-extrabold tabular-nums focus:border-primary focus:outline-none"
              />
              <span className="font-normal text-muted">
                You {side === "buy" ? "receive" : "send"} approximately{" "}
                <strong className="text-txt">{amountPreview} {selected.asset}</strong>.
                Limits: {selected.minAmount}–{selected.maxAmount} {selected.fiatCurrency}.
              </span>
            </label>

            {side === "buy" ? (
              <label className="grid gap-1.5 text-xs font-bold text-txt">
                Your receiving wallet address
                <input
                  required
                  minLength={10}
                  maxLength={128}
                  value={receiveAddress}
                  onChange={(event) => setReceiveAddress(event.target.value)}
                  placeholder="Check the address and network carefully"
                  className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 font-mono text-xs focus:border-primary focus:outline-none"
                />
              </label>
            ) : (
              <label className="grid gap-1.5 text-xs font-bold text-txt">
                Your payment details for receiving fiat
                <textarea
                  required
                  rows={3}
                  maxLength={500}
                  value={paymentInstructions}
                  onChange={(event) => setPaymentInstructions(event.target.value)}
                  placeholder="Payment method and account details for this trade"
                  className="rounded-xl border border-line bg-surface-2 p-3.5 text-xs focus:border-primary focus:outline-none"
                />
              </label>
            )}

            {selected.terms && (
              <p className="rounded-xl border border-line bg-surface-2 p-3 text-xs leading-relaxed text-muted">
                <strong className="text-txt">Offer terms: </strong>{selected.terms}
              </p>
            )}

            <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft p-3 text-[11px] leading-relaxed text-warning-ink">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              Do not send funds or crypto until the trade room is open. Never share passwords, card PINs, or one-time codes.
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-extrabold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <><Clock3 className="size-4" /> Open trade room</>}
            </button>
          </form>
        </div>
      )}

      {currencyOpen && (
        <div
          className="fixed inset-0 z-[60] flex min-h-dvh items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setCurrencyOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="p2p-currency-title"
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift sm:rounded-2xl"
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 id="p2p-currency-title" className="text-base font-extrabold text-txt">
                  Choose a currency
                </h2>
                <p className="mt-0.5 text-xs text-muted">Flags show countries that use each fiat currency.</p>
              </div>
              <button
                ref={currencyCloseRef}
                type="button"
                onClick={() => setCurrencyOpen(false)}
                aria-label="Close currency filter"
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-surface-2 hover:text-txt"
              >
                <X className="size-4" />
              </button>
            </header>
            <div className="shrink-0 border-b border-line p-4">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={currencyQuery}
                  onChange={(event) => setCurrencyQuery(event.target.value)}
                  aria-label="Search currencies"
                  placeholder="Search currencies"
                  className="min-h-11 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
            </div>
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3" role="listbox" aria-label="Fiat currencies">
              {visibleCurrencies.map((currency) => (
                <button
                  key={currency.code}
                  type="button"
                  role="option"
                  aria-selected={fiat === currency.code}
                  onClick={() => {
                    setFiat(currency.code);
                    setCurrencyOpen(false);
                  }}
                  className={clsx(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-surface-2",
                    fiat === currency.code && "bg-primary/5"
                  )}
                >
                  <span className="flex h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 px-2">
                    {currency.code === "ALL" ? (
                      <Globe2 className="size-5 text-muted" aria-hidden="true" />
                    ) : (
                      <CurrencyCountryFlags
                        countries={currency.countries}
                        currencyCode={currency.code}
                        countryCount={currency.countryCount}
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold text-txt">{currency.label}</span>
                    {currency.code !== "ALL" && <span className="mt-0.5 block text-[11px] text-muted">{currency.code}</span>}
                  </span>
                  <span className="shrink-0 text-[11px] font-semibold text-muted">
                    {currency.count} {currency.count === 1 ? "offer" : "offers"}
                  </span>
                  {fiat === currency.code && <Check className="size-4 shrink-0 text-primary" />}
                </button>
              ))}
              {visibleCurrencies.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No matching currencies.</p>}
            </div>
          </section>
        </div>
      )}

      {assetOpen && (
        <div
          className="fixed inset-0 z-[60] flex min-h-dvh items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setAssetOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="p2p-asset-title"
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift sm:rounded-2xl"
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 id="p2p-asset-title" className="text-base font-extrabold text-txt">
                  Choose a crypto asset
                </h2>
                <p className="mt-0.5 text-xs text-muted">Filter offers by an available crypto asset.</p>
              </div>
              <button
                ref={assetCloseRef}
                type="button"
                onClick={() => setAssetOpen(false)}
                aria-label="Close asset filter"
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-surface-2 hover:text-txt"
              >
                <X className="size-4" />
              </button>
            </header>
            <div className="shrink-0 border-b border-line p-4">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={assetQuery}
                  onChange={(event) => setAssetQuery(event.target.value)}
                  aria-label="Search crypto assets"
                  placeholder="Search crypto assets"
                  className="min-h-11 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-sm text-txt outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
            </div>
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3" role="listbox" aria-label="Crypto assets">
              {visibleAssets.map((asset) => (
                <button
                  key={asset.symbol}
                  type="button"
                  role="option"
                  aria-selected={assetFilter === asset.symbol}
                  onClick={() => {
                    setAssetFilter(asset.symbol);
                    setAssetOpen(false);
                  }}
                  className={clsx(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-surface-2",
                    assetFilter === asset.symbol && "bg-primary/5"
                  )}
                >
                  <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface p-1">
                    {asset.logoUrl ? (
                      <Image src={asset.logoUrl} alt="" width={40} height={40} className="size-full object-contain" />
                    ) : (
                      <span className="grid size-full place-items-center rounded-lg text-[10px] font-extrabold text-white" style={{ backgroundColor: asset.color }}>
                        {asset.symbol}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-txt">{asset.name}</span>
                    {asset.symbol !== "ALL" && <span className="mt-0.5 block text-[11px] text-muted">{asset.symbol}</span>}
                  </span>
                  <span className="shrink-0 text-[11px] font-semibold text-muted">
                    {asset.count} {asset.count === 1 ? "offer" : "offers"}
                  </span>
                  {assetFilter === asset.symbol && <Check className="size-4 shrink-0 text-primary" />}
                </button>
              ))}
              {visibleAssets.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No matching crypto assets.</p>}
            </div>
          </section>
        </div>
      )}

      {howOpen && (
        <div
          className="fixed inset-0 z-[60] flex min-h-dvh items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setHowOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="p2p-how-title"
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift sm:rounded-2xl"
          >
            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary">Trade safety</p>
                <h2 id="p2p-how-title" className="mt-1 text-xl font-extrabold text-txt">
                  How P2P trades work
                </h2>
                <p className="mt-1 text-xs text-muted">Follow the order room and verify each transfer yourself.</p>
              </div>
              <button
                ref={howCloseRef}
                type="button"
                onClick={() => setHowOpen(false)}
                aria-label="Close how it works"
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-surface-2 hover:text-txt"
              >
                <X className="size-4" />
              </button>
            </header>

            <ol className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
              {[
                {
                  title: "Choose an offer and confirm the quote",
                  body: "Check the asset, network, rate, fiat limits, payment method, and counterparty terms. The quoted rate is saved with the order and the ad quantity is reserved.",
                },
                {
                  title: "The buyer sends fiat directly",
                  body: "Use only the payment instructions shown inside the trade room. Send from an account in your own name, then mark payment sent only after you have actually submitted it.",
                },
                {
                  title: "The seller checks receipt and sends crypto",
                  body: "The seller should verify the payment in their bank or payment app—not from screenshots—then transfer crypto to the buyer’s address on the displayed network and add the transaction hash.",
                },
                {
                  title: "The buyer verifies the blockchain transfer",
                  body: "Check the transaction in your wallet and on the correct network before confirming receipt. If anything is wrong, pause the trade and open a dispute instead of confirming.",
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

            <footer className="shrink-0 border-t border-line bg-surface-2/60 px-5 py-4 text-[11px] leading-relaxed text-muted sm:px-6">
              <p className="flex items-start gap-2 text-danger-ink">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                <span>Greenland records the order and reserves the ad quantity; it does not hold crypto, verify bank transfers, or provide custodial escrow. A transaction hash is a reference, not proof that funds arrived. Never confirm based on a screenshot or a counterparty’s request.</span>
              </p>
              <p className="mt-3">Need help? <Link href="/dashboard/support" className="font-extrabold text-primary underline underline-offset-2">Contact support</Link>.</p>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
