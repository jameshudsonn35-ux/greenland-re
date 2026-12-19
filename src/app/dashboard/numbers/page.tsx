"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2, MessageSquare, RefreshCw, Smartphone, Volume2, VolumeX, XCircle } from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { NUMBER_COUNTRIES, NUMBER_SERVICES } from "@/lib/app-catalogs";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface NumOrder {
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

export default function NumbersHubPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [country, setCountry] = useState(NUMBER_COUNTRIES[0]);
  const [service, setService] = useState(NUMBER_SERVICES[0]);
  const [sound, setSound] = useState(true);
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<NumOrder[]>([]);

  useEffect(() => {
    fetch("/api/service-orders?type=number")
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []))
      .catch(() => {});
  }, []);

  const chime = () => {
    if (!sound) return;
    try {
      const ctx = new AudioContext();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.05;
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      setTimeout(() => { o.stop(); ctx.close(); }, 180);
    } catch {
      // ignore
    }
  };

  const rentNumber = async () => {
    setBusy(true);
    const phone = `${country.dial} ${Math.floor(700 + Math.random() * 299)} ${Math.floor(100 + Math.random() * 899)} ${Math.floor(100 + Math.random() * 899)}`;
    try {
      const res = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "number",
          title: `${service.name} · ${country.name}`,
          subtitle: phone,
          amountCents: service.priceCents,
          status: "active",
          expiresInMinutes: 20,
          details: { country: country.name, flag: country.flag, service: service.name, phone },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not rent number", "error");
        return;
      }
      setOrders((prev) => [data.order, ...prev]);
      toast(`Allocated ${phone}`, "success");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const simulateSms = async (id: string) => {
    const res = await fetch(`/api/service-orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "simulate_sms" }),
    });
    const data = await res.json();
    if (res.ok) {
      setOrders((prev) => prev.map((o) => (o.id === id ? data.order : o)));
      chime();
      toast(`SMS code received: ${data.order.deliveryPayload}`, "success");
    }
  };

  const cancelNumber = async (id: string) => {
    const res = await fetch(`/api/service-orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "refund" }),
    });
    const data = await res.json();
    if (res.ok) {
      setOrders((prev) => prev.map((o) => (o.id === id ? data.order : o)));
      toast("Number cancelled and refunded to wallet.", "info");
      router.refresh();
    }
  };

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text);
    toast("Copied!", "success");
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Greenland verification"
        icon="smartphone"
        title="Temporary numbers"
        description="Pick a country and an app, rent a private line for 20 minutes, and receive your verification code right here. Lawful verification only."
        actions={
          <button
            type="button"
            onClick={() => setSound((s) => !s)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
          >
            {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            {sound ? "Chime on" : "Chime off"}
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_20rem]">
        {/* Countries */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-soft">
          <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-muted">1. Country</h2>
          <div className="mt-3 grid gap-1.5">
            {NUMBER_COUNTRIES.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => setCountry(c)}
                className={clsx(
                  "flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition cursor-pointer",
                  country.code === c.code ? "border-primary bg-primary-soft text-primary-ink" : "border-transparent bg-surface-2/60 text-txt hover:border-line"
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="text-base">{c.flag}</span>
                  {c.name} <span className="text-muted">{c.dial}</span>
                </span>
                <span className="text-[10px] font-extrabold text-success-ink">{c.success}%</span>
              </button>
            ))}
          </div>
        </section>

        {/* Services */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-soft">
          <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-muted">2. Service</h2>
          <div className="mt-3 grid gap-1.5">
            {NUMBER_SERVICES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setService(s)}
                className={clsx(
                  "flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition cursor-pointer",
                  service.id === s.id ? "border-primary bg-primary-soft text-primary-ink" : "border-transparent bg-surface-2/60 text-txt hover:border-line"
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.name}
                  <span className="text-[10px] font-semibold text-muted">{s.stock} left</span>
                </span>
                <span className="font-extrabold tabular-nums">{formatMoney(s.priceCents)}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Checkout */}
        <aside className="h-fit rounded-3xl border border-line bg-surface p-5 shadow-soft">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">3. Get number</h2>
          <div className="mt-4 rounded-2xl bg-surface-2 p-4">
            <p className="text-xs text-muted">{country.flag} {country.name}</p>
            <p className="mt-1 text-lg font-extrabold text-txt">{service.name}</p>
            <p className="mt-3 text-2xl font-extrabold text-primary tabular-nums">{formatMoney(service.priceCents)}</p>
            <p className="mt-1 text-[11px] text-muted">20-min rental · Auto-refund if cancelled before SMS</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={rentNumber}
            className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <><Smartphone className="size-4" /> Rent number now</>}
          </button>
        </aside>
      </div>

      {/* Active & past rentals */}
      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-extrabold text-txt">Your numbers ({orders.length})</h2>
        </div>
        {orders.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Smartphone}
            title="No rented numbers yet"
            description="Rent a number above and its OTP messages will be collected here."
          />
        ) : (
          <ul className="divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div>
                  <p className="text-xs font-bold text-muted">{o.title} · <span className="mono">{o.reference}</span></p>
                  <button
                    type="button"
                    onClick={() => copy(o.subtitle)}
                    className="mono mt-1 inline-flex items-center gap-1.5 text-base font-extrabold text-txt hover:text-primary cursor-pointer"
                  >
                    {o.subtitle} <Copy className="size-3.5 text-muted" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {o.deliveryPayload ? (
                    <button
                      type="button"
                      onClick={() => copy(o.deliveryPayload)}
                      className="mono inline-flex items-center gap-2 rounded-xl bg-success-soft px-3.5 py-2 text-sm font-extrabold tracking-widest text-success-ink cursor-pointer"
                    >
                      <MessageSquare className="size-3.5" /> {o.deliveryPayload} <Copy className="size-3" />
                    </button>
                  ) : o.status === "active" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => simulateSms(o.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
                      >
                        <RefreshCw className="size-3.5" /> Receive SMS (sandbox)
                      </button>
                      <button
                        type="button"
                        onClick={() => cancelNumber(o.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted hover:border-danger hover:text-danger cursor-pointer"
                      >
                        <XCircle className="size-3.5" /> Cancel & refund
                      </button>
                    </>
                  ) : (
                    <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-extrabold capitalize text-muted">
                      {o.status}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
