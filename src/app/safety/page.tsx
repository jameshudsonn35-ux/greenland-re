import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Lock, MessageSquare, ShieldCheck, UserCheck } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";

export const metadata: Metadata = {
  title: "Safety and Rules",
  description: "How Greenland protects buyers, sellers, and every marketplace order.",
};

export default function SafetyPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[1200px] space-y-8">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-deep via-[#0b5e3c] to-[#080e18] px-6 py-12 text-white sm:px-10 sm:py-16">
          <div className="bg-dot-grid pointer-events-none absolute inset-0 text-white/10" />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
              <ShieldCheck className="size-3.5" /> Trust & Safety
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Built so both sides can trade with confidence.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/80 sm:text-base">
              Escrow holds, identity-verified sellers, order-linked chat logs and a clear dispute workflow protect every purchase on Greenland.
            </p>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: UserCheck, title: "Verified sellers", text: "Sellers complete checks and keep visible completion rates and reviews." },
            { icon: Lock, title: "Escrow hold", text: "Payment is locked when you order and only released once you confirm." },
            { icon: MessageSquare, title: "Order-linked chat", text: "Every message and delivery code stays attached to the order record." },
            { icon: ShieldCheck, title: "Fair disputes", text: "Open a dispute directly from the order room if something isn't right." },
          ].map((item) => (
            <div key={item.title} className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
              <span className="grid size-11 place-items-center rounded-2xl bg-primary-soft text-primary-ink">
                <item.icon className="size-5" />
              </span>
              <h2 className="mt-4 text-base font-extrabold text-txt">{item.title}</h2>
              <p className="mt-2 text-sm text-muted">{item.text}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-txt">
              <CheckCircle2 className="size-5 text-success" /> Golden rules for buyers
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              <li>• Keep all payments and messages inside Greenland — never pay off-platform.</li>
              <li>• Test every gift card code, eSIM QR, or proxy credential before clicking Confirm.</li>
              <li>• Never share your Greenland password, 2FA code, or social media login with any seller.</li>
              <li>• Check region and compatibility notes on gift cards and eSIM plans before buying.</li>
            </ul>
          </div>
          <div className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-txt">
              <AlertTriangle className="size-5 text-warning" /> Prohibited activity
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              <li>• Listing stolen, carded, or unauthorized digital accounts or codes.</li>
              <li>• Using temporary numbers or proxies for fraud, phishing, spam or abuse.</li>
              <li>• Asking buyers to confirm delivery before the product is actually sent.</li>
              <li>• Impersonating Greenland staff or directing users to external payment links.</li>
            </ul>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-surface-2 p-6 sm:p-8">
          <div>
            <h3 className="text-lg font-extrabold text-txt">Need to report an issue?</h3>
            <p className="text-sm text-muted">Read our full policies or open a support ticket with our team.</p>
          </div>
          <div className="flex gap-3">
            <Link href="/legal" className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-txt hover:border-primary">
              Legal policies
            </Link>
            <Link href="/help" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary-hover">
              Contact support
            </Link>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
