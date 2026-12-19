import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Code2, MessageSquare, ShieldCheck, Store, Wallet } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { BusinessHeroSim } from "@/components/business/business-hero-sim";
import { SELLER_PLANS } from "@/lib/greenland-config";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = {
  title: "Greenland for Business",
  description: "Run your whole digital shop from one business account with its own balance, storefront and order chat.",
};

export default function BusinessPage() {
  return (
    <PublicShell>
      <div className="space-y-10">
        <section className="relative isolate overflow-hidden rounded-3xl border border-line bg-surface px-6 py-10 shadow-soft sm:px-10 sm:py-14 lg:px-14">
          <div className="bg-glow pointer-events-none absolute inset-0" />
          <div className="relative grid items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft px-3 py-1 text-xs font-extrabold text-primary-ink">
                <Store className="size-3.5" />
                Greenland for business
              </span>
              <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.05] tracking-tight text-txt sm:text-5xl lg:text-6xl">
                Run your whole shop from one business account.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                Its own balance, your public storefront, a chat on every order and escrow-protected payouts. Switch between Personal and Business in one click.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/seller"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:bg-primary-hover"
                >
                  Open business account <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center rounded-xl border border-line bg-surface-2 px-5 py-3 text-sm font-bold text-txt transition hover:border-primary"
                >
                  View seller plans
                </Link>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                {["USD", "NGN", "EUR", "GBP", "CAD", "GHS"].map((c) => (
                  <span key={c} className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-muted">
                    {c}
                  </span>
                ))}
              </div>
            </div>

            <BusinessHeroSim />
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Store, title: "Your own storefront", text: "Customers shop on a page with your name, verified badge, bio, ratings and live listings." },
            { icon: Wallet, title: "Separate escrow & earnings", text: "Track funds held in active orders separately from your withdrawable balance." },
            { icon: MessageSquare, title: "Order-linked chat", text: "Deliver codes, files and updates right inside each order with a verifiable audit log." },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <article key={c.title} className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
                <span className="grid size-11 place-items-center rounded-2xl bg-primary-soft text-primary-ink">
                  <Icon className="size-5" />
                </span>
                <h2 className="mt-4 text-lg font-extrabold text-txt">{c.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{c.text}</p>
              </article>
            );
          })}
        </section>

        {/* Pricing + API preview */}
        <section className="grid gap-6 rounded-3xl bg-surface-2 p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">Plans & API</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-txt">
              Pay only for what you use.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Start at $10/month and scale to unlimited listings with priority featured placement.
            </p>
            <div className="mt-6 space-y-2.5">
              {SELLER_PLANS.map((p) => (
                <div key={p.slug} className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <BadgeCheck className="size-4 text-primary" />
                    <span className="text-sm font-extrabold text-txt">{p.name}</span>
                    <span className="text-xs text-muted">({p.commissionRate}% fee)</span>
                  </div>
                  <span className="text-sm font-extrabold text-txt tabular-nums">
                    {formatMoney(p.monthlyCents)} / mo
                  </span>
                </div>
              ))}
            </div>
            <Link href="/pricing" className="mt-5 inline-flex items-center gap-1.5 text-sm font-extrabold text-primary hover:underline">
              Compare full feature matrix <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="overflow-hidden rounded-3xl border border-line bg-[#080e18] p-6 text-slate-100 shadow-lift">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 font-bold text-emerald-400">
                <Code2 className="size-4" /> POST /business/v1/orders
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-slate-300">
                API soon
              </span>
            </div>
            <pre className="mono mt-4 overflow-x-auto rounded-2xl bg-black/40 p-4 text-xs leading-relaxed text-emerald-200">
{`{
  "service": "esim",
  "plan": "europe-5gb",
  "reference": "order_1042",
  "webhook_url": "https://yourshop.com/hooks/gl"
}`}
            </pre>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck className="size-3.5 text-emerald-400" />
              Returns an order ID. Signed status updates arrive via webhook.
            </p>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
