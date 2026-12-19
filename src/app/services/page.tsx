import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Globe, Lock, ShieldCheck, Wallet } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { ServicesBento } from "@/components/home/services-bento";

export const metadata: Metadata = {
  title: "All Services",
  description: "Explore all nine digital service categories on Greenland.",
};

export default function ServicesPage() {
  return (
    <PublicShell>
      <div className="space-y-10">
        <section className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary-deep via-primary to-primary-hover px-6 py-10 text-white sm:px-10 sm:py-14 lg:px-14">
          <div className="pointer-events-none absolute -right-20 -top-24 size-96 rounded-full bg-white/10 blur-3xl" />
          <div className="bg-dot-grid pointer-events-none absolute inset-0 text-white/15 [mask-image:radial-gradient(ellipse_75%_80%_at_50%_50%,black,transparent)]" />
          <div className="relative max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold">
              <Globe className="size-3.5" />
              Greenland Service Catalog
            </span>
            <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              Nine digital services. One trusted account.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
              From instant gift cards and travel eSIMs to temporary numbers, proxies, domains and bespoke websites — compare verified providers and pay from a single protected wallet.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/marketplace"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-primary-deep transition hover:bg-white/90"
              >
                Open marketplace <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center rounded-xl border border-white/35 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
              >
                Create free account
              </Link>
            </div>
          </div>
        </section>

        <ServicesBento compactTop />

        <section className="grid gap-4 md:grid-cols-3">
          {[
            { icon: ShieldCheck, title: "Verified providers", text: "Every seller passes identity and listing quality checks before going live." },
            { icon: Lock, title: "Escrow on every order", text: "Your payment is held by Greenland until you confirm delivery in the order room." },
            { icon: Wallet, title: "Multi-currency wallet", text: "Top up once, preview prices in 6 currencies, and pay in seconds." },
          ].map((b) => {
            const Icon = b.icon;
            return (
              <div key={b.title} className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
                <span className="grid size-11 place-items-center rounded-2xl bg-primary-soft text-primary-ink">
                  <Icon className="size-5" />
                </span>
                <h2 className="mt-4 text-base font-extrabold text-txt">{b.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{b.text}</p>
              </div>
            );
          })}
        </section>
      </div>
    </PublicShell>
  );
}
