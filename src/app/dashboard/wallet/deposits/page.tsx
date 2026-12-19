"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, CheckCircle2, Loader2 } from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { DEPOSIT_GATEWAYS } from "@/lib/app-catalogs";
import { formatDateTime, formatMoney } from "@/lib/format";
import { EmptyState } from "@/components/dashboard/empty-state";
import { useToast } from "@/components/ui/toast";

interface Tx {
  id: string;
  type: string;
  amountCents: number;
  status: string;
  reference: string;
  description: string;
  createdAt: string;
}

export default function WalletDepositsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [gateway, setGateway] = useState(DEPOSIT_GATEWAYS[0]);
  const [amount, setAmount] = useState("100");
  const [proofRef, setProofRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Tx[]>([]);

  useEffect(() => {
    fetch("/api/wallet")
      .then((r) => r.json())
      .then((d) => setHistory((d.transactions ?? []).filter((t: Tx) => t.type === "deposit")));
  }, []);

  const cents = Math.round((Number(amount) || 0) * 100);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cents < 100) return;
    setBusy(true);
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "deposit",
          amountCents: cents,
          method: `${gateway.name}${proofRef ? ` (${proofRef})` : ""}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Deposit failed", "error");
        return;
      }
      setHistory((prev) => [data.transaction, ...prev]);
      setProofRef("");
      toast(`Deposited ${formatMoney(cents)}!`, "success");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Wallet funding"
        icon="wallet"
        title="Deposit funds"
        description="Choose a payment gateway, review fees and ETA, and fund your Greenland wallet in seconds."
        backHref="/dashboard/wallet"
        backLabel="Back to wallet"
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <form onSubmit={submit} className="space-y-5 rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <div>
            <label className="text-xs font-extrabold uppercase tracking-wider text-muted">1. Payment gateway</label>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
              {DEPOSIT_GATEWAYS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGateway(g)}
                  className={clsx(
                    "flex flex-col gap-1 rounded-2xl border p-4 text-left transition cursor-pointer",
                    gateway.id === g.id ? "border-primary bg-primary-soft" : "border-line bg-surface-2/60 hover:border-primary/40"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-txt">{g.name}</span>
                    {g.badge && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[9px] font-extrabold text-primary">{g.badge}</span>}
                  </div>
                  <span className="text-[11px] text-muted">Fee {g.fee} · {g.eta}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-muted">2. Amount (USD)</label>
            <input type="number" min="1" max="10000" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="h-12 rounded-xl border border-line bg-surface-2 px-4 text-xl font-extrabold text-txt tabular-nums focus:border-primary focus:outline-none" />
            <div className="flex gap-2 pt-1">
              {["25", "50", "100", "250", "500"].map((p) => (
                <button key={p} type="button" onClick={() => setAmount(p)} className="flex-1 rounded-lg border border-line bg-surface-2 py-1.5 text-xs font-bold text-muted hover:border-primary hover:text-txt cursor-pointer">${p}</button>
              ))}
            </div>
          </div>

          {gateway.id === "bank" && (
            <div className="grid gap-1.5">
              <label className="text-xs font-bold text-txt">Transfer reference / proof note</label>
              <input value={proofRef} onChange={(e) => setProofRef(e.target.value)} placeholder="e.g. TRF-992814" className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
            </div>
          )}

          <button type="submit" disabled={busy} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer">
            {busy ? <Loader2 className="size-4 animate-spin" /> : `Complete deposit · ${formatMoney(cents)}`}
          </button>
        </form>

        <aside className="h-fit space-y-3 rounded-3xl border border-line bg-surface p-5 shadow-soft text-xs">
          <h2 className="text-sm font-extrabold text-txt">Deposit quote</h2>
          <div className="flex justify-between text-muted"><span>Gateway</span><span className="font-bold text-txt">{gateway.name}</span></div>
          <div className="flex justify-between text-muted"><span>Estimated ETA</span><span className="font-bold text-txt">{gateway.eta}</span></div>
          <div className="flex justify-between text-muted"><span>Gateway fee</span><span className="font-bold text-txt">{gateway.fee} (waived in sandbox)</span></div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold text-primary">
            <span>Credited</span><span className="tabular-nums">{formatMoney(cents)}</span>
          </div>
          <p className="flex items-center gap-1.5 pt-2 text-[11px] text-muted"><CheckCircle2 className="size-3.5 text-success" /> Instant sandbox settlement enabled.</p>
        </aside>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-extrabold text-txt">Deposit history</h2></div>
        {history.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={ArrowDownLeft}
            title="No deposits yet"
            description="Your wallet top-ups and deposit confirmations will appear here."
          />
        ) : (
          <ul className="divide-y divide-line">
            {history.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-success-soft text-success-ink"><ArrowDownLeft className="size-4" /></span>
                  <div>
                    <p className="text-xs font-extrabold text-txt">{t.description}</p>
                    <p className="mono text-[11px] text-muted">{t.reference} · {formatDateTime(t.createdAt)}</p>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-success-ink tabular-nums">+{formatMoney(t.amountCents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
