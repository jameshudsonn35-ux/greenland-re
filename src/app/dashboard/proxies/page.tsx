"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PROXY_PLANS } from "@/lib/app-catalogs";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface ProxyOrder {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  amountCents: number;
  status: string;
  deliveryPayload: string;
  details: Record<string, unknown>;
}

export default function ProxiesHubPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [type, setType] = useState<"residential" | "datacenter" | "isp">("residential");
  const [region, setRegion] = useState("United States");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [orders, setOrders] = useState<ProxyOrder[]>([]);

  useEffect(() => {
    fetch("/api/service-orders?type=proxy")
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []))
      .catch(() => {});
  }, []);

  const buy = async (plan: (typeof PROXY_PLANS)[number]) => {
    setBusyId(plan.id);
    const user = `gl_${Math.random().toString(36).slice(2, 7)}`;
    const pass = Math.random().toString(36).slice(2, 12);
    const host = `${plan.type.slice(0, 3)}.greenland-proxy.net`;
    const port = plan.type === "residential" ? 8230 : 9050;
    try {
      const res = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "proxy",
          title: plan.name,
          subtitle: `${region} · ${plan.protocol} · ${plan.duration}`,
          amountCents: plan.priceCents,
          status: "active",
          details: { type: plan.type, region, protocol: plan.protocol, host, port, username: user, usedMb: 0 },
          deliveryPayload: `${host}:${port}:${user}:${pass}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Purchase failed", "error");
        return;
      }
      setOrders((prev) => [data.order, ...prev]);
      toast("Proxy credentials provisioned!", "success");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const plans = PROXY_PLANS.filter((p) => p.type === type);

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Network infrastructure"
        icon="shield-check"
        title="Proxy services"
        description="Compare rotating residential, fast datacenter and dedicated static ISP proxies with instant HTTP/SOCKS5 credentials."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl border border-line bg-surface p-1">
          {(["residential", "datacenter", "isp"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={clsx(
                "rounded-xl px-4 py-2 text-xs font-extrabold uppercase transition cursor-pointer",
                type === t ? "bg-primary text-primary-foreground" : "text-muted hover:text-txt"
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="h-10 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-txt"
        >
          {["United States", "United Kingdom", "Germany", "Netherlands", "Canada", "France", "Global Random"].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <article key={p.id} className="flex flex-col rounded-3xl border border-line bg-surface p-6 shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40">
            <div className="flex items-center justify-between">
              <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary-ink">
                <ShieldCheck className="size-5" />
              </span>
              {p.badge && <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-extrabold text-primary">{p.badge}</span>}
            </div>
            <h3 className="mt-4 text-base font-extrabold text-txt">{p.name}</h3>
            <p className="mt-1 text-xs text-muted">{p.region} · {p.protocol} · {p.duration}</p>
            <p className="mt-4 text-3xl font-extrabold text-txt tabular-nums">{formatMoney(p.priceCents)}</p>
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => buy(p)}
              className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
            >
              {busyId === p.id ? <Loader2 className="size-4 animate-spin" /> : "Buy & generate login"}
            </button>
          </article>
        ))}
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-extrabold text-txt">Active proxy orders ({orders.length})</h2>
        </div>
        {orders.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={ShieldCheck}
            title="No proxy plans yet"
            description="Purchase a plan to find its connection details and credentials here."
          />
        ) : (
          <ul className="divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="mono text-[11px] font-extrabold text-primary">{o.reference}</span>
                    <p className="text-sm font-extrabold text-txt">{o.title}</p>
                    <p className="text-xs text-muted">{o.subtitle}</p>
                  </div>
                  <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[10px] font-extrabold capitalize text-success-ink">{o.status}</span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2">
                  <span className="mono inline-flex items-center gap-2 truncate text-xs font-semibold text-txt">
                    <KeyRound className="size-3.5 shrink-0 text-primary" /> {o.deliveryPayload}
                  </span>
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard?.writeText(o.deliveryPayload); toast("Credentials copied", "success"); }}
                    className="shrink-0 rounded-lg bg-surface px-2.5 py-1 text-[11px] font-bold text-txt hover:text-primary cursor-pointer"
                  >
                    <Copy className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
