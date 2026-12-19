import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, HelpCircle, MessageCircle, ShieldCheck, Tag } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { PricingPlans } from "@/components/pricing/pricing-plans";
import { getCurrentUser } from "@/lib/auth";
import { HELP_FAQS } from "@/lib/greenland-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing & Seller Plans",
  description: "Transparent seller plans and commission rates on Greenland.",
};

export default async function PricingPage() {
  const user = await getCurrentUser();
  const faqs = HELP_FAQS.filter((f) => f.category === "Selling on Greenland" || f.category === "Wallet & Payments");

  return (
    <PublicShell>
      <div className="mx-auto max-w-[1280px] space-y-10">
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-2 text-xs font-semibold text-muted">
            <li><Link href="/" className="hover:text-primary">Home</Link></li>
            <li>/</li>
            <li className="text-txt">Pricing</li>
          </ol>
        </nav>

        <section className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary-deep via-primary to-primary-hover px-5 py-9 text-white sm:px-9 sm:py-12 lg:px-12 lg:py-14">
          <div className="pointer-events-none absolute -right-20 -top-32 size-96 rounded-full bg-white/10 blur-3xl" />
          <div className="bg-dot-grid pointer-events-none absolute inset-0 text-white/15 [mask-image:radial-gradient(ellipse_75%_80%_at_50%_50%,black,transparent)]" />

          <div className="relative grid items-center gap-9 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.7fr)] lg:gap-14">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold">
                <Tag className="size-4" />
                Simple, transparent pricing
              </span>
              <h1 className="mt-5 text-balance text-4xl font-extrabold leading-[1.03] tracking-tight sm:text-5xl lg:text-6xl">
                Pay only for the tools your store needs.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
                Buying on Greenland is completely free. Sellers pick a clear monthly or yearly plan charged directly from their wallet, with zero hidden fees.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href={user ? "/dashboard/seller" : "/register"}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-primary-deep transition hover:bg-white/90"
                >
                  Open seller workspace <ArrowRight className="size-4" />
                </Link>
                <a
                  href="#seller-plans"
                  className="inline-flex min-h-11 items-center rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/15"
                >
                  Compare plans
                </a>
              </div>
            </div>

            <aside className="rounded-3xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-sm sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15">
                  <ShieldCheck className="size-5" />
                </span>
                <p className="text-sm font-extrabold">Compare with confidence</p>
              </div>
              <ul className="mt-5 space-y-3">
                {[
                  "Subscription price and billing period",
                  "Seller commission shown separately",
                  "Plan limits and included seller tools",
                ].map((h) => (
                  <li key={h} className="flex items-start gap-3 text-sm leading-relaxed text-white/85">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-white/15">
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        <section id="seller-plans" className="scroll-mt-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">Seller plans</p>
            <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight text-txt sm:text-4xl">
              Choose the plan that fits your catalogue
            </h2>
            <p className="mt-3 text-sm text-muted sm:text-base">
              Upgrade or switch anytime from your Business workspace.
            </p>
          </div>
          <PricingPlans isAuthenticated={Boolean(user)} />
        </section>

        <section className="rounded-3xl bg-surface-2 px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">Fees explained</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-txt">No surprises at checkout</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              { title: "0% buyer markup", text: "Buyers pay the exact listed price with escrow protection included." },
              { title: "Commission on completion", text: "Seller fees are deducted only after the buyer confirms delivery." },
              { title: "Transparent payouts", text: "Any bank or provider withdrawal fee is shown before you submit." },
            ].map((item) => (
              <article key={item.title} className="rounded-2xl border border-line bg-surface p-5">
                <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <HelpCircle className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-extrabold text-txt">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-4xl">
          <div className="text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">Good to know</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-txt">Pricing questions</h2>
          </div>
          <div className="mt-6 space-y-3">
            {faqs.map((faq) => (
              <details key={faq.question} className="group rounded-2xl border border-line bg-surface px-4 sm:px-5">
                <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 py-4 [&::-webkit-details-marker]:hidden">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <MessageCircle className="size-4" />
                  </span>
                  <span className="flex-1 text-sm font-extrabold text-txt sm:text-base">{faq.question}</span>
                  <ChevronDown className="size-4 shrink-0 text-muted transition group-open:rotate-180" />
                </summary>
                <p className="pb-5 pl-13 text-sm leading-relaxed text-muted">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
