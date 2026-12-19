"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Clock, Loader2, Plus, Wallet, X } from "lucide-react";
import clsx from "clsx";
import { FX_RATES, formatDateTime, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";

interface TxRow {
  id: string;
  type: string;
  amountCents: number;
  status: string;
  reference: string;
  description: string;
  createdAt: string;
}

export function WalletClient({
  initialBalanceCents,
  initialPendingCents,
  initialCurrency,
  initialTransactions,
}: {
  initialBalanceCents: number;
  initialPendingCents: number;
  initialCurrency: string;
  initialTransactions: TxRow[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [balance, setBalance] = useState(initialBalanceCents);
  const [currency, setCurrency] = useState(initialCurrency);
  const [txs, setTxs] = useState(initialTransactions);
  const [modal, setModal] = useState<"deposit" | "withdraw" | null>(null);
  const [amount, setAmount] = useState("50");
  const [method, setMethod] = useState("Card (Sandbox)");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(cents) || cents < 100) {
      toast("Enter at least $1.00", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: modal, amountCents: cents, method }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Transaction failed", "error");
        return;
      }
      setBalance(data.wallet.balanceCents);
      setTxs((prev) => [data.transaction, ...prev]);
      setModal(null);
      toast(modal === "deposit" ? "Deposit credited!" : "Withdrawal requested!", "success");
      router.refresh();
    } catch {
      toast("Network error", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">Wallet</h1>
          <p className="mt-1 text-sm text-muted">
            Manage your balance, preview in 6 currencies, and review every ledger entry.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            aria-label="Preview currency"
            className="col-span-2 h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-xs font-extrabold text-txt outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 sm:col-span-1 sm:w-auto sm:min-w-44"
          >
            {Object.entries(FX_RATES).map(([code, info]) => (
              <option key={code} value={code}>
                {code} · {info.label}
              </option>
            ))}
          </select>
          <Link
            href="/dashboard/wallet/deposits"
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:w-auto sm:px-4"
          >
            <Plus className="size-4" /> Deposit
          </Link>
          <Link
            href="/dashboard/wallet/withdrawals"
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-extrabold text-txt transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:w-auto sm:px-4"
          >
            <ArrowUpRight className="size-4" /> Withdraw
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
        <div className="rounded-3xl bg-brand-dark p-5 text-white shadow-lift sm:p-6 md:col-span-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-white/75">
            <Wallet className="size-4" /> Available balance ({currency})
          </p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums sm:text-5xl">
            {formatMoney(balance, currency)}
          </p>
          {currency !== "USD" && (
            <p className="mt-1 text-xs text-white/70 tabular-nums">
              Base ledger: {formatMoney(balance, "USD")} USD · 1 USD ≈ {FX_RATES[currency]?.rate} {currency}
            </p>
          )}
        </div>
        <div className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-muted">
            <Clock className="size-4 text-info" /> Pending escrow
          </p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-txt tabular-nums">
            {formatMoney(initialPendingCents, currency)}
          </p>
          <p className="mt-2 text-xs text-muted">
            Sales proceeds are held here until the buyer confirms delivery.
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-6 py-4">
          <h2 className="text-sm font-extrabold text-txt">Transaction history</h2>
        </div>
        {txs.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Wallet}
            title="No transactions yet"
            description="Deposits, purchases and other wallet activity will appear here."
            action={{ href: "/dashboard/wallet/deposits", label: "Add funds" }}
          />
        ) : (
          <ul className="divide-y divide-line">
            {txs.map((t) => {
              const positive = t.amountCents >= 0;
              return (
                <li key={t.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 px-4 py-4 sm:flex sm:items-center sm:justify-between sm:gap-3 sm:px-6">
                  <span
                    className={clsx(
                      "grid size-10 place-items-center rounded-xl",
                      positive ? "bg-success-soft text-success-ink" : "bg-surface-2 text-txt"
                    )}
                  >
                    {positive ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                  </span>
                  <div className="min-w-0 sm:flex-1">
                    <p className="break-words text-sm font-extrabold text-txt">{t.description}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1 text-[11px] leading-relaxed text-muted sm:text-xs">
                      <span className="mono break-all">{t.reference}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={t.createdAt}>{formatDateTime(t.createdAt)}</time>
                    </p>
                  </div>
                  <div className="col-start-2 flex items-center justify-between gap-3 sm:ml-auto sm:flex-col sm:items-end sm:text-right">
                    <p
                      className={clsx(
                        "whitespace-nowrap text-sm font-extrabold tabular-nums",
                        positive ? "text-success-ink" : "text-txt"
                      )}
                    >
                      {positive ? "+" : "−"}
                      {formatMoney(Math.abs(t.amountCents), currency)}
                    </p>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      {t.status}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold capitalize text-txt">{modal} funds (USD)</h3>
              <button type="button" onClick={() => setModal(null)} className="text-muted hover:text-txt cursor-pointer">
                <X className="size-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-muted">
              {modal === "deposit"
                ? "Instant sandbox top-up for testing marketplace checkout."
                : "Submit a payout request from your available balance."}
            </p>

            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="grid gap-1.5">
                <label className="text-xs font-bold text-txt">Amount (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max="10000"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-lg font-extrabold text-txt tabular-nums focus:border-primary focus:outline-none"
                />
                <div className="flex gap-2 pt-1">
                  {["25", "50", "100", "250"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmount(preset)}
                      className="flex-1 rounded-lg border border-line bg-surface-2 py-1 text-xs font-bold text-muted hover:border-primary hover:text-txt cursor-pointer"
                    >
                      ${preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-1.5">
                <label className="text-xs font-bold text-txt">Method</label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm font-medium text-txt focus:border-primary focus:outline-none"
                >
                  {modal === "deposit" ? (
                    <>
                      <option>Card (Sandbox)</option>
                      <option>Bank transfer (Sandbox)</option>
                      <option>Crypto USDT (Sandbox)</option>
                    </>
                  ) : (
                    <>
                      <option>Bank transfer</option>
                      <option>Wise / ACH</option>
                      <option>Mobile money</option>
                    </>
                  )}
                </select>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary-hover cursor-pointer"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : `Confirm ${modal}`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
