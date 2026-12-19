"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, ReceiptText } from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { DynamicIcon } from "@/components/ui/icon";
import { BILL_CATEGORIES } from "@/lib/app-catalogs";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface BillOrder {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  amountCents: number;
  deliveryPayload: string;
  createdAt: string;
}

export default function BillPaymentsHubPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [cat, setCat] = useState(BILL_CATEGORIES[0]);
  const [provider, setProvider] = useState(BILL_CATEGORIES[0].providers[0]);
  const [account, setAccount] = useState("");
  const [verifiedName, setVerifiedName] = useState<string | null>(null);
  const [amountUsd, setAmountUsd] = useState("15");
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<BillOrder[]>([]);

  useEffect(() => {
    fetch("/api/service-orders?type=bill")
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []))
      .catch(() => {});
  }, []);

  const verify = () => {
    if (account.trim().length < 5) {
      toast("Enter a valid meter or account number", "error");
      return;
    }
    setVerifiedName(`Verified Customer · ••••${account.trim().slice(-4)}`);
  };

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = Math.round(Number(amountUsd) * 100);
    if (!cents || cents < 100) return;
    setBusy(true);
    try {
      const token = Array.from({ length: 5 }, () => Math.floor(1000 + Math.random() * 8999)).join("-");
      const res = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "bill",
          title: `${provider} (${cat.name})`,
          subtitle: `Account ${account.trim()}`,
          amountCents: cents,
          status: "completed",
          details: { category: cat.id, provider, account: account.trim() },
          deliveryPayload: cat.id === "electricity" ? `Token: ${token}` : `Receipt #${token.slice(0, 9)}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Payment failed", "error");
        return;
      }
      setOrders((prev) => [data.order, ...prev]);
      setAccount("");
      setVerifiedName(null);
      toast("Bill paid successfully!", "success");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Utilities"
        icon="receipt-text"
        title="Bill payments"
        description="Pay electricity, cable TV, internet and water bills with instant receipts and prepaid tokens."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {BILL_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => { setCat(c); setProvider(c.providers[0]); setVerifiedName(null); }}
            className={clsx(
              "flex items-center gap-3 rounded-2xl border p-4 text-left transition cursor-pointer",
              cat.id === c.id ? "border-primary bg-primary-soft text-primary-ink" : "border-line bg-surface text-txt hover:border-primary/40"
            )}
          >
            <DynamicIcon name={c.icon} className="size-5 shrink-0" />
            <span className="text-xs font-extrabold">{c.name}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={pay} className="space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-txt">Provider</label>
            <select value={provider} onChange={(e) => setProvider(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm font-semibold text-txt">
              {cat.providers.map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-txt">Meter / Smartcard / Account number</label>
            <div className="flex gap-2">
              <input required value={account} onChange={(e) => { setAccount(e.target.value); setVerifiedName(null); }} placeholder="Enter account number" className="h-11 flex-1 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt focus:border-primary focus:outline-none" />
              <button type="button" onClick={verify} className="rounded-xl border border-line bg-surface-2 px-4 text-xs font-extrabold text-txt hover:border-primary cursor-pointer">
                Verify
              </button>
            </div>
            {verifiedName && (
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-success-ink">
                <CheckCircle2 className="size-3.5" /> {verifiedName}
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-txt">Amount (USD)</label>
            <input type="number" min="1" step="0.01" required value={amountUsd} onChange={(e) => setAmountUsd(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-base font-extrabold text-txt tabular-nums focus:border-primary focus:outline-none" />
          </div>
          <button type="submit" disabled={busy} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <><ReceiptText className="size-4" /> Pay bill · {formatMoney(Math.round(Number(amountUsd || 0) * 100))}</>}
          </button>
        </form>

        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-extrabold text-txt">Payment receipts</h2></div>
          {orders.length === 0 ? (
            <EmptyState
              variant="inline"
              icon={ReceiptText}
              title="No payment receipts yet"
              description="Completed utility payments and their receipts will show up here."
            />
          ) : (
            <ul className="divide-y divide-line">
              {orders.map((o) => (
                <li key={o.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-txt">{o.title}</p>
                    <span className="text-xs font-extrabold text-txt tabular-nums">{formatMoney(o.amountCents)}</span>
                  </div>
                  <p className="text-[11px] text-muted">{o.subtitle} · {formatDateTime(o.createdAt)}</p>
                  <p className="mono mt-1 text-[11px] font-bold text-primary">{o.deliveryPayload}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
