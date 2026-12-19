"use client";

import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, CheckCircle2, Clock3, Gift, Loader2, Search, ShieldCheck, Truck } from "lucide-react";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";

interface SellerGiftCardOrder {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  amountCents: number;
  status: string;
  details: Record<string, unknown>;
  createdAt: string;
}

const filters = [
  { value: "all", label: "All orders" },
  { value: "pending", label: "Awaiting delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "completed", label: "Completed" },
  { value: "refunded", label: "Cancelled / refunded" },
];

export default function SellerGiftCardOrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<SellerGiftCardOrder[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/service-orders?type=giftcard&scope=merchant")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load gift-card orders.");
        if (active) setOrders(data.orders ?? []);
      })
      .catch((error: unknown) => {
        if (active) toast(error instanceof Error ? error.message : "Could not load gift-card orders.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [toast]);

  const visibleOrders = useMemo(() => orders.filter((order) => {
    const matchesStatus = filter === "all" || order.status === filter;
    const matchesQuery = query.trim() === "" || `${order.reference} ${order.title} ${order.subtitle}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesStatus && matchesQuery;
  }), [filter, orders, query]);

  const deliver = async (order: SellerGiftCardOrder) => {
    const code = codes[order.id]?.trim();
    if (!code) {
      toast("Enter the actual gift-card code to deliver.", "error");
      return;
    }
    setBusyId(order.id);
    try {
      const response = await fetch(`/api/service-orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deliver", payload: code }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Could not deliver this card.", "error");
        return;
      }
      setOrders((previous) => previous.map((item) => item.id === order.id ? data.order : item));
      setCodes((previous) => ({ ...previous, [order.id]: "" }));
      toast("Gift-card code delivered. Funds remain held until the buyer confirms.", "success");
    } catch {
      toast("Could not deliver this card. Please try again.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const count = (status: string) => orders.filter((order) => status === "all" ? true : order.status === status).length;

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-5 py-6 text-white sm:px-7 sm:py-8">
          <div className="absolute -right-10 -top-20 size-64 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-100"><Gift className="size-3.5" /> Seller workspace</span>
              <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">Gift-card orders</h1>
              <p className="mt-2 text-sm leading-relaxed text-white/70">Deliver a valid code for each paid order. The buyer checks and confirms delivery before the held payment is released to your wallet.</p>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3">
            <ShieldCheck className="size-5 text-emerald-300" />
            <div><p className="text-[10px] font-bold text-white/60">Held seller earnings</p><p className="text-sm font-extrabold">{formatMoney(orders.filter((order) => ["pending", "delivered"].includes(order.status)).reduce((sum, order) => sum + (typeof order.details.sellerPayoutCents === "number" ? order.details.sellerPayoutCents : order.amountCents), 0))}</p></div>
            </div>
          </div>
        </div>
        <div className="grid gap-px bg-line sm:grid-cols-3">
          <div className="bg-surface px-5 py-4"><p className="text-[11px] font-bold text-muted">Awaiting delivery</p><p className="mt-1 text-xl font-extrabold text-txt">{count("pending")}</p></div>
          <div className="bg-surface px-5 py-4"><p className="text-[11px] font-bold text-muted">Buyer reviewing</p><p className="mt-1 text-xl font-extrabold text-txt">{count("delivered")}</p></div>
          <div className="bg-surface px-5 py-4"><p className="text-[11px] font-bold text-muted">Completed</p><p className="mt-1 text-xl font-extrabold text-txt">{count("completed")}</p></div>
        </div>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="space-y-3 border-b border-line p-4 sm:p-5">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search order reference or card" className="h-10 w-full rounded-xl border border-line bg-surface-2 pl-9 pr-3 text-xs text-txt outline-none focus:border-primary/50" />
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {filters.map((item) => (
              <button key={item.value} type="button" onClick={() => setFilter(item.value)} aria-pressed={filter === item.value} className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${filter === item.value ? "border-primary bg-primary text-primary-foreground" : "border-line bg-surface text-muted hover:text-txt"}`}>
                {item.label}{item.value !== "all" && <span className="ml-1.5 opacity-70">{count(item.value)}</span>}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-40 items-center justify-center gap-2 text-xs font-semibold text-muted"><Loader2 className="size-4 animate-spin" /> Loading orders…</div>
        ) : visibleOrders.length === 0 ? (
          <EmptyState variant="inline" icon={Gift} title={orders.length === 0 ? "No gift-card orders yet" : "No orders match this filter"} description={orders.length === 0 ? "New paid orders will appear here with the card details and delivery steps." : "Choose another status or search term."} />
        ) : (
          <ul className="divide-y divide-line">
            {visibleOrders.map((order) => (
              <li key={order.id} className="space-y-4 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Gift className="size-5" /></span>
                    <div className="min-w-0">
                      <p className="mono text-[10px] font-extrabold text-primary">{order.reference}</p>
                      <h2 className="mt-0.5 truncate text-sm font-extrabold text-txt">{order.title}</h2>
                      <p className="mt-1 text-[11px] text-muted">{order.subtitle} · {formatDateTime(order.createdAt)}</p>
                      <p className="mt-1 text-[11px] font-bold text-txt">Your payout: {formatMoney(typeof order.details.sellerPayoutCents === "number" ? order.details.sellerPayoutCents : order.amountCents)} <span className="font-normal text-muted">(after plan commission)</span></p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${order.status === "completed" ? "bg-success-soft text-success-ink" : order.status === "pending" ? "bg-warning-soft text-warning-ink" : "bg-surface-2 text-muted"}`}>{order.status}</span>
                    <span className="text-sm font-extrabold text-txt tabular-nums">{formatMoney(order.amountCents)}</span>
                  </div>
                </div>
                {order.status === "pending" && (
                  <div className="rounded-2xl border border-primary/15 bg-primary/5 p-3.5 sm:p-4">
                    <div className="mb-3 flex items-start gap-2"><Clock3 className="mt-0.5 size-4 shrink-0 text-primary" /><p className="text-xs leading-relaxed text-muted">Payment has been secured and one inventory unit reserved. Paste the actual code for this card below; it will be hidden from the buyer until they reveal it.</p></div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input value={codes[order.id] ?? ""} onChange={(event) => setCodes((previous) => ({ ...previous, [order.id]: event.target.value }))} autoComplete="off" placeholder="Enter the real gift-card code" className="mono h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-xs text-txt outline-none focus:border-primary/50" />
                      <button type="button" disabled={busyId === order.id || !codes[order.id]?.trim()} onClick={() => deliver(order)} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:opacity-50 cursor-pointer">
                        {busyId === order.id ? <Loader2 className="size-3.5 animate-spin" /> : <Truck className="size-3.5" />} Deliver code
                      </button>
                    </div>
                  </div>
                )}
                {order.status === "delivered" && <div className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-xs font-semibold text-muted"><CheckCircle2 className="size-4 text-primary" /> Delivered securely. Awaiting buyer review and confirmation.</div>}
                {order.status === "completed" && <div className="flex items-center gap-2 rounded-xl bg-success-soft px-3 py-2.5 text-xs font-semibold text-success-ink"><BadgeCheck className="size-4" /> Buyer confirmed delivery; sale proceeds are released.</div>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
