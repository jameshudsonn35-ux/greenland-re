"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Gamepad2, Loader2 } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { GAMING_VOUCHERS } from "@/lib/app-catalogs";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";

interface GamingOrder {
  id: string;
  reference: string;
  title: string;
  deliveryPayload: string;
  amountCents: number;
}

export default function GamingHubPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [orders, setOrders] = useState<GamingOrder[]>([]);

  useEffect(() => {
    fetch("/api/service-orders?type=gaming")
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []))
      .catch(() => {});
  }, []);

  const buy = async (v: (typeof GAMING_VOUCHERS)[number]) => {
    setBusyId(v.id);
    try {
      const key = `${v.platform.slice(0, 3).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const res = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "gaming",
          title: v.name,
          subtitle: `${v.platform} · ${v.region}`,
          amountCents: v.priceCents,
          status: "delivered",
          deliveryPayload: key,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Purchase failed", "error");
        return;
      }
      setOrders((prev) => [data.order, ...prev]);
      toast("Voucher code delivered!", "success");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Play & stream"
        icon="gamepad-2"
        title="Gaming & entertainment"
        description="Instant digital keys for Steam, PlayStation, Xbox, Roblox, PUBG Mobile and Nintendo eShop."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GAMING_VOUCHERS.map((v) => (
          <article key={v.id} className="flex flex-col rounded-3xl border border-line bg-surface p-5 shadow-soft">
            <span className="grid size-11 place-items-center rounded-2xl text-white" style={{ backgroundColor: v.color }}>
              <Gamepad2 className="size-5" />
            </span>
            <h3 className="mt-4 text-base font-extrabold text-txt">{v.name}</h3>
            <p className="text-xs text-muted">{v.platform} · {v.region} region</p>
            <div className="mt-auto flex items-center justify-between pt-5">
              <span className="text-xl font-extrabold text-txt tabular-nums">{formatMoney(v.priceCents)}</span>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => buy(v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
              >
                {busyId === v.id ? <Loader2 className="size-3.5 animate-spin" /> : "Buy key"}
              </button>
            </div>
          </article>
        ))}
      </div>
      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-extrabold text-txt">Your voucher keys</h2></div>
        {orders.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Gamepad2}
            title="No voucher keys yet"
            description="Purchase a gaming or entertainment voucher to see your key here."
          />
        ) : (
          <ul className="divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-xs font-extrabold text-txt">{o.title}</p>
                  <p className="mono text-[11px] text-muted">{o.reference}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(o.deliveryPayload); toast("Key copied!", "success"); }}
                  className="mono inline-flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-1.5 text-xs font-extrabold text-primary cursor-pointer"
                >
                  {o.deliveryPayload} <Copy className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
