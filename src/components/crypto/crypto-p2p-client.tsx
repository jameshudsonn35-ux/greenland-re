"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  ArrowLeftRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
} from "lucide-react";
import clsx from "clsx";
import { useToast } from "@/components/ui/toast";
import type { P2pAssetOption } from "@/lib/p2p-types";

export interface P2pOfferRow {
  id: string;
  merchantName: string;
  merchantInitials: string;
  merchantColor: string;
  side: string;
  asset: string;
  assetName: string;
  assetLogoUrl: string;
  fiatCurrency: string;
  pricePerUnit: number;
  minAmount: number;
  maxAmount: number;
  availableAmount: number;
  paymentMethod: string;
  completionRate: number;
  tradesCount: number;
  isVerified: boolean;
  terms: string;
}

const TRADE_STEPS = [
  { title: "Offer picked", text: "Rate and network are captured on the order." },
  { title: "Offer quantity reserved", text: "The ad quantity is reserved while this trade is open." },
  { title: "You pay the seller", text: "Send funds within 30 minutes, then tap Paid." },
  { title: "Seller sends crypto", text: "They verify fiat receipt and transfer crypto to your wallet." },
  { title: "Buyer verifies", text: "Check the transaction on-chain before confirming completion." },
];

export function CryptoP2pClient({ offers, assets }: { offers: P2pOfferRow[]; assets: P2pAssetOption[] }) {
  const { toast } = useToast();
  const [mode, setMode] = useState<"buy" | "sell">("buy");
  const [assetFilter, setAssetFilter] = useState("ALL");
  const [fiat, setFiat] = useState<string>("NGN");
  const [amount, setAmount] = useState<string>("150000");
  const [selectedOffer, setSelectedOffer] = useState<P2pOfferRow | null>(offers[0] ?? null);
  const [tradeStep, setTradeStep] = useState(0);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState([
    { from: "system", text: "Preview trade room ready. No crypto or fiat moves in this simulation." },
    { from: "merchant", text: "Hi! I will verify the payment before sending crypto." },
  ]);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistBusy, setWaitlistBusy] = useState(false);
  const [waitlistDone, setWaitlistDone] = useState(false);

  const filteredOffers = useMemo(() => {
    return offers
      .filter(
        (o) =>
          o.side === mode &&
          (assetFilter === "ALL" || o.asset === assetFilter) &&
          (fiat === "ALL" || o.fiatCurrency === fiat)
      )
      .sort((a, b) => (mode === "buy" ? a.pricePerUnit - b.pricePerUnit : b.pricePerUnit - a.pricePerUnit));
  }, [offers, mode, assetFilter, fiat]);

  const bestOffer = filteredOffers[0] ?? null;
  const numAmount = Number(amount) || 0;
  const receive = bestOffer
    ? mode === "buy"
      ? numAmount / bestOffer.pricePerUnit
      : numAmount * bestOffer.pricePerUnit
    : 0;

  const startTrade = (offer: P2pOfferRow) => {
    setSelectedOffer(offer);
    setTradeStep(1);
    setChatMessages([
      { from: "system", text: `Preview trade started with ${offer.merchantName}. Rate locked at ${offer.fiatCurrency} ${offer.pricePerUnit.toLocaleString()} / ${offer.asset}.` },
      { from: "merchant", text: offer.terms },
    ]);
    document.getElementById("crypto-room")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const advanceStep = () => {
    setTradeStep((prev) => {
      const next = Math.min(4, prev + 1);
      if (next === 2) {
        setChatMessages((m) => [...m, { from: "system", text: "Offer quantity reserved. Payment window (30:00) started." }]);
      } else if (next === 3) {
        setChatMessages((m) => [...m, { from: "you", text: "I have sent the payment! Please confirm." }]);
      } else if (next === 4) {
        setChatMessages((m) => [
          ...m,
          { from: "merchant", text: "Payment received — crypto transfer submitted. Check your wallet and network." },
          { from: "system", text: "Preview complete. No wallet balance or blockchain transaction was changed." },
        ]);
      }
      return next;
    });
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setChatMessages((m) => [...m, { from: "you", text: chatInput.trim() }]);
    setChatInput("");
  };

  const joinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistEmail.trim()) return;
    setWaitlistBusy(true);
    try {
      const res = await fetch("/api/p2p/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: waitlistEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not join waitlist", "error");
        return;
      }
      setWaitlistDone(true);
      setWaitlistEmail("");
      toast("You're on the Crypto P2P waitlist!", "success");
    } catch {
      toast("Network error", "error");
    } finally {
      setWaitlistBusy(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Hero with ripple rings & live quote widget */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface px-5 py-10 shadow-soft sm:px-10 sm:py-14 lg:px-14 lg:py-16">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="relative z-10">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary-ink">
              <span className="size-1.5 rounded-full bg-primary" />
              Preview · opens after legal and provider approval
            </span>
            <h1 className="mt-5 max-w-3xl text-4xl font-extrabold leading-[1.03] tracking-[-0.035em] text-txt sm:text-5xl lg:text-6xl">
              Trade crypto with real people, step by step.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Review a sample offer, send fiat directly to the other trader, and verify any crypto transfer yourself. This preview does not move funds or provide custodial escrow.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#crypto-offers"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary-hover"
              >
                Browse sample offers
              </a>
              <a
                href="#crypto-waitlist"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-5 py-3 text-sm font-bold text-txt transition hover:border-primary hover:bg-surface-2"
              >
                Notify me when it opens
              </a>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-2">
              {["USDT", "BTC", "ETH", "NGN", "USD"].map((a) => (
                <span key={a} className="inline-flex items-center rounded-full border border-line bg-surface-2 px-3 py-1 text-xs font-bold text-muted">
                  {a}
                </span>
              ))}
              <span className="text-xs text-muted">Sample preview data only</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[460px]">
            <div className="crypto-rings" aria-hidden="true">
              <i /><i /><i />
            </div>
            <div className="relative rounded-3xl border border-line bg-surface p-5 shadow-[0_30px_60px_-30px_rgba(15,23,42,0.35)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-line bg-surface-2 p-1">
                  {(["buy", "sell"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMode(m);
                        setAmount(m === "buy" ? (fiat === "USD" ? "100" : "150000") : "100");
                      }}
                      className={clsx(
                        "min-h-9 rounded-lg px-3.5 text-xs font-bold capitalize transition cursor-pointer",
                        mode === m ? "bg-primary text-primary-foreground" : "text-muted hover:text-txt"
                      )}
                    >
                      {m} crypto
                    </button>
                  ))}
                </div>
                <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted">
                  Sample rates
                </span>
              </div>

              <div className="mt-5 space-y-3">
                <div className="rounded-2xl border border-line bg-surface-2 p-4">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    {mode === "buy" ? "You pay" : "You sell"}
                  </label>
                  <div className="mt-1 flex items-center gap-3">
                    <input
                      type="number"
                      min={0}
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full bg-transparent text-2xl font-extrabold text-txt tabular-nums outline-none"
                    />
                    <span className="rounded-xl bg-surface px-3 py-1.5 text-xs font-extrabold text-txt">
                      {mode === "buy" ? (bestOffer?.fiatCurrency ?? fiat) : (bestOffer?.asset ?? "USDT")}
                    </span>
                  </div>
                </div>

                <div className="flex justify-center">
                  <span className="grid size-9 place-items-center rounded-full border border-line bg-surface text-primary shadow-sm">
                    <ArrowLeftRight className="size-4" />
                  </span>
                </div>

                <div className="rounded-2xl border border-line bg-surface-2 p-4">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    You receive (est.)
                  </span>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <span className="text-2xl font-extrabold text-txt tabular-nums">
                      {receive.toLocaleString("en-US", {
                        maximumFractionDigits: mode === "buy" ? 4 : 2,
                      })}
                    </span>
                    <span className="rounded-xl bg-surface px-3 py-1.5 text-xs font-extrabold text-txt">
                      {mode === "buy" ? (bestOffer?.asset ?? "USDT") : (bestOffer?.fiatCurrency ?? fiat)}
                    </span>
                  </div>
                </div>
              </div>

              {bestOffer && (
                <div className="mt-4 flex items-center justify-between text-xs text-muted">
                  <span>
                    Best rate: <b className="text-txt">{bestOffer.merchantName}</b>
                  </span>
                  <span className="font-bold text-txt tabular-nums">
                    1 {bestOffer.asset} = {bestOffer.pricePerUnit.toLocaleString()} {bestOffer.fiatCurrency}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => bestOffer && startTrade(bestOffer)}
                className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground transition hover:bg-primary-hover cursor-pointer"
              >
                Try interactive trade room
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Offers board */}
      <section id="crypto-offers" className="scroll-mt-24 rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-txt">Sample merchant offers</h2>
            <p className="mt-1 text-sm text-muted">Click an offer to simulate the trade-tracking steps. No funds move in this preview.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {["NGN", "USD", "ALL"].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setFiat(c)}
                className={clsx(
                  "rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer",
                  fiat === c
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-line bg-surface-2 text-muted hover:text-txt"
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[{ symbol: "ALL", name: "All assets", logoUrl: "" }, ...assets].map((asset) => (
            <button
              key={asset.symbol}
              type="button"
              onClick={() => setAssetFilter(asset.symbol)}
              className={clsx(
                "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer",
                assetFilter === asset.symbol
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-line bg-surface-2 text-muted hover:text-txt"
              )}
            >
              {asset.logoUrl && (
                <Image src={asset.logoUrl} alt="" width={18} height={18} className="size-[18px]" />
              )}
              {asset.name}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-3">
          {filteredOffers.length === 0 && (
            <p className="rounded-xl border border-line bg-surface-2 p-4 text-sm text-muted">
              No offers match this asset, trade side, and currency.
            </p>
          )}
          {filteredOffers.map((offer) => (
            <div
              key={offer.id}
              className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-2/60 p-4 transition hover:border-primary/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3">
                <span
                  className="grid size-11 shrink-0 place-items-center rounded-2xl text-xs font-extrabold text-white"
                  style={{ backgroundColor: offer.merchantColor }}
                >
                  {offer.merchantInitials}
                </span>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-txt">
                    {offer.merchantName}
                    {offer.isVerified && <BadgeCheck className="size-4 text-primary" />}
                  </div>
                  <p className="text-xs text-muted">
                    {offer.tradesCount} trades · {offer.completionRate}% completion · {offer.paymentMethod}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-5 sm:justify-end">
                <div>
                  <p className="text-[11px] font-semibold text-muted">Rate</p>
                  <p className="text-lg font-extrabold text-txt tabular-nums">
                    <Image
                      src={offer.assetLogoUrl}
                      alt=""
                      width={20}
                      height={20}
                      className="mr-1 inline-block size-5 align-middle"
                    />
                    {offer.pricePerUnit.toLocaleString()} {offer.fiatCurrency}
                    <span className="ml-1 text-xs font-semibold text-muted">/ {offer.asset}</span>
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-muted">Limits</p>
                  <p className="text-xs font-bold text-txt tabular-nums">
                    {offer.minAmount.toLocaleString()} – {offer.maxAmount.toLocaleString()} {offer.fiatCurrency}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startTrade(offer)}
                  className="rounded-xl bg-primary px-4 py-2.5 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover cursor-pointer"
                >
                  {mode === "buy" ? `Buy ${offer.asset}` : `Sell ${offer.asset}`}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Trade Room */}
      <section id="crypto-room" className="scroll-mt-24 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-txt">Interactive trade room</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2.5 py-1 text-[11px] font-extrabold text-info-ink">
              <Clock className="size-3" /> 30 min window
            </span>
          </div>
          {selectedOffer && (
            <p className="mt-1 text-xs text-muted">
              Trading with <b className="text-txt">{selectedOffer.merchantName}</b> · {selectedOffer.paymentMethod}
            </p>
          )}

          <ol className="mt-6 space-y-3">
            {TRADE_STEPS.map((s, idx) => {
              const done = idx < tradeStep;
              const current = idx === tradeStep;
              return (
                <li
                  key={s.title}
                  className={clsx(
                    "flex items-start gap-3 rounded-2xl border p-3.5 transition",
                    current
                      ? "border-primary bg-primary-soft"
                      : done
                        ? "border-success/25 bg-success-soft/50"
                        : "border-line bg-surface-2/50 opacity-65"
                  )}
                >
                  <span
                    className={clsx(
                      "grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold",
                      done
                        ? "bg-success text-white"
                        : current
                          ? "bg-primary text-primary-foreground"
                          : "bg-surface text-muted"
                    )}
                  >
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-txt">{s.title}</p>
                    <p className="text-xs text-muted">{s.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="mt-5 flex flex-wrap gap-2">
            {tradeStep < 4 ? (
              <button
                type="button"
                onClick={advanceStep}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover cursor-pointer"
              >
                {tradeStep === 2 ? "I have paid →" : "Advance preview step →"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTradeStep(0)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-surface-2 px-5 text-xs font-extrabold text-txt cursor-pointer"
              >
                Replay simulation
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
          <div className="flex items-center gap-2 border-b border-line pb-4">
            <MessageSquare className="size-4 text-primary" />
            <h3 className="text-sm font-extrabold text-txt">Trade chat (sandbox)</h3>
            <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-muted">
              <Lock className="size-3" /> Encrypted log
            </span>
          </div>

          <div className="my-4 flex max-h-72 flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
            {chatMessages.map((m, i) => (
              <div
                key={i}
                className={clsx(
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                  m.from === "system" && "mx-auto max-w-full bg-surface-2 text-center font-semibold text-muted",
                  m.from === "merchant" && "self-start rounded-bl-sm bg-surface-2 text-txt",
                  m.from === "you" && "self-end rounded-br-sm bg-primary text-primary-foreground"
                )}
              >
                {m.text}
              </div>
            ))}
          </div>

          <form onSubmit={sendChat} className="mt-auto flex gap-2 border-t border-line pt-3">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Write a test message..."
              className="h-10 flex-1 rounded-xl border border-line bg-surface-2 px-3 text-xs font-medium text-txt focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground transition hover:bg-primary-hover cursor-pointer"
              aria-label="Send message"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      </section>

      {/* Waitlist */}
      <section
        id="crypto-waitlist"
        className="scroll-mt-24 relative overflow-hidden rounded-3xl bg-primary-deep px-6 py-10 text-center text-white sm:px-10 sm:py-14"
      >
        <div className="pointer-events-none absolute -left-20 -top-20 size-72 rounded-full bg-white/10 blur-3xl" />
        <div className="relative mx-auto max-w-xl">
          <ShieldCheck className="mx-auto size-10 text-emerald-300" />
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight">Get notified when P2P opens</h2>
          <p className="mt-2 text-sm text-white/80">
            We&apos;ll email you once legal review and custody provider verification complete. Zero spam.
          </p>
          {waitlistDone ? (
            <div className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-white/15 px-5 py-3 text-sm font-bold text-white">
              <CheckCircle2 className="size-4 text-emerald-300" />
              You&apos;re on the list! Saved to our database.
            </div>
          ) : (
            <form onSubmit={joinWaitlist} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="email"
                required
                value={waitlistEmail}
                onChange={(e) => setWaitlistEmail(e.target.value)}
                placeholder="Enter your email address"
                className="h-12 flex-1 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-medium text-white placeholder:text-white/60 focus:border-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={waitlistBusy}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-primary-deep transition hover:bg-white/90 cursor-pointer"
              >
                {waitlistBusy ? <Loader2 className="size-4 animate-spin" /> : "Join waitlist"}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
