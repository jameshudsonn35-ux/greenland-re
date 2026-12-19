import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Banknote, CheckCircle2, ShieldCheck, Wallet } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";

export const metadata: Metadata = {
  title: "Business Payouts",
};

export default function BusinessPayoutsPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[1200px] space-y-8">
        <section className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-10 shadow-soft sm:px-10 sm:py-14">
          <div className="bg-glow pointer-events-none absolute inset-0" />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-info-soft px-3 py-1 text-xs font-extrabold text-info-ink">
              <Banknote className="size-3.5" /> Greenland for business · Payouts
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-txt sm:text-5xl">
              A clearer path from sale to payout.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
              See which funds are available to withdraw, review fees and FX quotes up front, and track every payout request through provider confirmation.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/dashboard/wallet" className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground hover:bg-primary-hover">
                Open wallet <ArrowRight className="size-4" />
              </Link>
              <Link href="/business" className="inline-flex items-center rounded-xl border border-line bg-surface-2 px-5 py-3 text-sm font-bold text-txt">
                Back to Business
              </Link>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Wallet, title: "Clear eligibility", text: "Completed-order earnings move immediately from pending escrow into your withdrawable balance." },
            { icon: ShieldCheck, title: "Verified destinations", text: "Withdraw to verified bank or payout accounts linked to your seller identity." },
            { icon: Banknote, title: "Fees shown first", text: "Every payout fee and conversion quote is displayed clearly before you confirm." },
          ].map((i) => (
            <div key={i.title} className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
              <span className="grid size-11 place-items-center rounded-2xl bg-primary-soft text-primary-ink">
                <i.icon className="size-5" />
              </span>
              <h2 className="mt-4 text-base font-extrabold text-txt">{i.title}</h2>
              <p className="mt-2 text-sm text-muted">{i.text}</p>
            </div>
          ))}
        </section>

        <section className="rounded-3xl bg-surface-2 p-6 sm:p-10">
          <h2 className="text-2xl font-extrabold text-txt">From request to confirmed result</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-4">
            {[
              { title: "Check eligibility", text: "Amount, currency and limits are validated automatically." },
              { title: "Review details", text: "Confirm destination, fee breakdown and FX quote." },
              { title: "Provider tracking", text: "Request stays visibly marked pending until settled." },
              { title: "Ledger receipt", text: "Every payout records a unique reference in your wallet." },
            ].map((s, idx) => (
              <li key={s.title} className="rounded-2xl border border-line bg-surface p-5">
                <span className="inline-flex size-8 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
                  {idx + 1}
                </span>
                <h3 className="mt-3 text-sm font-extrabold text-txt">{s.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 flex items-center gap-2 text-xs text-muted">
            <CheckCircle2 className="size-4 text-primary" />
            Sandbox withdrawals in this preview immediately record a pending ledger entry.
          </p>
        </section>
      </div>
    </PublicShell>
  );
}
