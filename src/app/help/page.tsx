import type { Metadata } from "next";
import { LifeBuoy } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { HelpClient } from "@/components/help/help-client";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Help Center",
};

export default async function HelpPage() {
  const user = await getCurrentUser();
  return (
    <PublicShell>
      <div className="mx-auto max-w-[1200px] space-y-8">
        <section className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-10 shadow-soft sm:px-10 sm:py-12">
          <div className="bg-glow pointer-events-none absolute inset-0" />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-extrabold text-primary-ink">
              <LifeBuoy className="size-3.5" /> Help Center
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-txt sm:text-5xl">
              How can we help you today?
            </h1>
            <p className="mt-3 text-sm text-muted sm:text-base">
              Browse quick answers on orders, escrow, wallets and selling — or send our team a ticket directly.
            </p>
          </div>
        </section>

        <HelpClient defaultName={user?.name ?? ""} defaultEmail={user?.email ?? ""} />
      </div>
    </PublicShell>
  );
}
