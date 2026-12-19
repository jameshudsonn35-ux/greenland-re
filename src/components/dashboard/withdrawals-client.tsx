"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, Landmark, Loader2, Plus, Trash2, X } from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";

interface Account {
  id: string;
  label: string;
  method: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
  currency: string;
  isDefault: boolean;
}

interface Tx {
  id: string;
  type: string;
  amountCents: number;
  status: string;
  reference: string;
  description: string;
  createdAt: string;
}

export function WithdrawalsClient({ isBusiness = false }: { isBusiness?: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [history, setHistory] = useState<Tx[]>([]);
  const [balance, setBalance] = useState(0);
  const [selectedId, setSelectedId] = useState<string>("");
  const [amount, setAmount] = useState("50");
  const [busy, setBusy] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ label: "", method: "bank", accountName: "", accountNumber: "", bankName: "", currency: "USD" });

  const load = async () => {
    const [a, w] = await Promise.all([
      fetch("/api/payout-accounts").then((r) => r.json()),
      fetch("/api/wallet").then((r) => r.json()),
    ]);
    const list: Account[] = a.accounts ?? [];
    setAccounts(list);
    if (!selectedId && list.length > 0) setSelectedId(list.find((x) => x.isDefault)?.id ?? list[0].id);
    setBalance(w.wallet?.balanceCents ?? 0);
    setHistory((w.transactions ?? []).filter((t: Tx) => t.type === "withdraw"));
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const addAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/payout-accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) { toast(data.error || "Failed", "error"); return; }
    setAccounts((prev) => [data.account, ...prev]);
    setSelectedId(data.account.id);
    setShowAdd(false);
    setForm({ label: "", method: "bank", accountName: "", accountNumber: "", bankName: "", currency: "USD" });
    toast("Payout account saved!", "success");
  };

  const setDefault = async (id: string) => {
    await fetch("/api/payout-accounts", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    setAccounts((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
    toast("Default destination updated", "success");
  };

  const remove = async (id: string) => {
    await fetch(`/api/payout-accounts?id=${id}`, { method: "DELETE" });
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    toast("Account removed", "info");
  };

  const withdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const acct = accounts.find((a) => a.id === selectedId);
    const cents = Math.round((Number(amount) || 0) * 100);
    setBusy(true);
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "withdraw",
          amountCents: cents,
          method: acct ? `${acct.bankName} (${acct.accountNumber})` : "Bank transfer",
        }),
      });
      const data = await res.json();
      if (!res.ok) { toast(data.error || "Withdrawal failed", "error"); return; }
      setBalance(data.wallet.balanceCents);
      setHistory((prev) => [data.transaction, ...prev]);
      toast("Withdrawal requested!", "success");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const cancelTx = async (id: string) => {
    const res = await fetch("/api/wallet", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cancelId: id }),
    });
    if (res.ok) {
      toast("Withdrawal cancelled & returned to balance", "info");
      load();
      router.refresh();
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow={isBusiness ? "Seller payouts" : "Wallet withdrawals"}
        icon="landmark"
        title={isBusiness ? "Payouts & bank accounts" : "Withdraw funds"}
        description={`Available to withdraw: ${formatMoney(balance)}. Manage verified destinations and track payout status.`}
        backHref={isBusiness ? "/dashboard/seller/wallet" : "/dashboard/wallet"}
        backLabel="Back to wallet"
        actions={
          <button type="button" onClick={() => setShowAdd(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-xs font-extrabold text-primary-deep hover:bg-white/90 cursor-pointer">
            <Plus className="size-4" /> Add payout account
          </button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="space-y-3 rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <h2 className="text-sm font-extrabold text-txt">Saved destinations ({accounts.length})</h2>
          {accounts.length === 0 ? (
            <EmptyState
              variant="inline"
              icon={Landmark}
              title="Add a payout destination"
              description="Save a bank, Wise, mobile money or crypto destination to request a withdrawal."
              action={{ label: "Add destination", onClick: () => setShowAdd(true) }}
            />
          ) : (
            <div className="grid gap-2.5">
              {accounts.map((a) => (
                <div
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  className={clsx(
                    "flex items-center justify-between gap-3 rounded-2xl border p-4 transition cursor-pointer",
                    selectedId === a.id ? "border-primary bg-primary-soft" : "border-line bg-surface-2/60"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-surface text-primary"><Landmark className="size-4" /></span>
                    <div>
                      <p className="flex items-center gap-2 text-xs font-extrabold text-txt">
                        {a.label}
                        {a.isDefault && <span className="rounded-full bg-primary px-2 py-0.5 text-[9px] text-white">Default</span>}
                      </p>
                      <p className="text-[11px] text-muted">{a.bankName} · {a.accountNumber} · {a.currency}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {!a.isDefault && (
                      <button type="button" onClick={() => setDefault(a.id)} title="Set default" className="grid size-8 place-items-center rounded-lg border border-line bg-surface text-muted hover:text-primary cursor-pointer"><Check className="size-3.5" /></button>
                    )}
                    <button type="button" onClick={() => remove(a.id)} title="Remove" className="grid size-8 place-items-center rounded-lg border border-line bg-surface text-muted hover:text-danger cursor-pointer"><Trash2 className="size-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <form onSubmit={withdraw} className="h-fit space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <h2 className="text-sm font-extrabold text-txt">Request payout</h2>
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-txt">Amount (USD)</label>
            <input type="number" min="1" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-lg font-extrabold text-txt tabular-nums focus:border-primary focus:outline-none" />
            <p className="text-[11px] text-muted">Available: {formatMoney(balance)}</p>
          </div>
          <button type="submit" disabled={busy || accounts.length === 0} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 cursor-pointer">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <><ArrowUpRight className="size-4" /> Submit withdrawal</>}
          </button>
        </form>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-extrabold text-txt">Withdrawal history</h2></div>
        {history.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={ArrowUpRight}
            title="No withdrawals yet"
            description="Your withdrawal requests and their statuses will appear here."
          />
        ) : (
          <ul className="divide-y divide-line">
            {history.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-xs font-extrabold text-txt">{t.description}</p>
                  <p className="mono text-[11px] text-muted">{t.reference} · {formatDateTime(t.createdAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[10px] font-extrabold capitalize text-muted">{t.status}</span>
                  <span className="text-sm font-extrabold text-txt tabular-nums">{formatMoney(Math.abs(t.amountCents))}</span>
                  {t.status === "pending" && (
                    <button type="button" onClick={() => cancelTx(t.id)} className="text-xs font-bold text-danger hover:underline cursor-pointer">Cancel</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs" onClick={() => setShowAdd(false)}>
          <form onSubmit={addAccount} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-3xl border border-line bg-surface p-6 shadow-lift">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-txt">Add payout destination</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="text-muted cursor-pointer"><X className="size-5" /></button>
            </div>
            <input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Label (e.g. Main Bank)" className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs font-bold text-txt">
                <option value="bank">Bank transfer</option>
                <option value="wise">Wise / ACH</option>
                <option value="mobile_money">Mobile money</option>
                <option value="crypto">Crypto wallet</option>
              </select>
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs font-bold text-txt">
                {["USD", "EUR", "GBP", "NGN", "CAD", "GHS"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <input required value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} placeholder="Bank / Provider name" className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
            <input required value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value })} placeholder="Account holder name" className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
            <input required value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} placeholder="Account number / IBAN / address" className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
            <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-primary-foreground cursor-pointer">Save destination</button>
          </form>
        </div>
      )}
    </div>
  );
}
