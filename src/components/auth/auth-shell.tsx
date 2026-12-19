import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, Check, Lock, Send, ShieldCheck, Star, Wallet, Zap } from "lucide-react";
import { AppLogo } from "@/components/ui/app-logo";
import { ThemeToggle } from "@/components/ui/theme-provider";
import { SITE } from "@/lib/greenland-config";

const TRACKER_STEPS = [
  { label: "Paid", state: "done" },
  { label: "Delivered", state: "done" },
  { label: "You confirm", state: "current" },
  { label: "Seller paid", state: "todo" },
] as const;

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-txt lg:grid lg:h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:py-4 lg:pl-4">
      {/* Desktop brand panel — exact Greenland auth/panel.blade.php design */}
      <aside className="relative hidden flex-col justify-between overflow-hidden rounded-3xl bg-green-950 p-8 text-white lg:flex xl:p-10">
        <img
          src="/images/auth-backdrop.jpg"
          alt=""
          className="absolute inset-0 size-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#064e3b]/90 via-[#065f46]/70 to-[#080e18]/90" />
        <div className="bg-dot-grid pointer-events-none absolute inset-0 text-white/10 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />

        {/* Top bar */}
        <div className="relative flex items-center justify-between gap-4">
          <AppLogo href="/" name={SITE.name} className="text-white" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15 backdrop-blur">
            <Lock className="size-3.5" />
            Secure sign-in
          </span>
        </div>

        {/* Showcase cards */}
        <div className="relative my-6 flex min-h-0 flex-1 items-center justify-center" aria-hidden="true">
          <div className="relative w-full max-w-sm select-none">
            {/* Floating wallet chip */}
            <div className="absolute -top-5 right-0 z-10 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-slate-900 shadow-xl shadow-black/30">
              <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
                <Wallet className="size-4" />
              </span>
              <div className="leading-tight">
                <p className="text-[10px] text-slate-500">Wallet balance</p>
                <p className="text-xs font-extrabold tabular-nums">$1,245.50</p>
              </div>
            </div>

            {/* Listing card */}
            <div className="relative rounded-2xl bg-white/12 p-4 shadow-2xl shadow-black/25 ring-1 ring-white/20 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20">
                  <Send className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">Telegram Premium — 12 months</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-white/75">
                    <BadgeCheck className="size-3.5 text-emerald-300" />
                    Vino · Verified seller
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between gap-3">
                <p className="text-2xl font-extrabold tracking-tight">$21.00</p>
                <div className="flex gap-1.5 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-white/15">
                    <Zap className="size-3" /> Instant
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-white/15">
                    <Star className="size-3 fill-amber-300 text-amber-300" /> 4.9
                  </span>
                </div>
              </div>
            </div>

            {/* Order tracker */}
            <div className="relative -mt-2 ml-6 rounded-2xl bg-black/35 p-4 shadow-xl shadow-black/25 ring-1 ring-white/15 backdrop-blur-md">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold">Order #GL-10482</span>
                <span className="text-white/65">Order protection</span>
              </div>
              <ol className="mt-4 grid grid-cols-4 gap-1 text-center">
                {TRACKER_STEPS.map((step, i) => (
                  <li key={step.label} className="relative space-y-2">
                    <span
                      className={
                        step.state === "done"
                          ? "mx-auto grid size-6 place-items-center rounded-full bg-white text-[10px] font-bold text-slate-900"
                          : step.state === "current"
                            ? "mx-auto grid size-6 place-items-center rounded-full bg-white/20 text-[10px] font-bold ring-2 ring-white"
                            : "mx-auto grid size-6 place-items-center rounded-full bg-white/10 text-[10px] font-bold text-white/50"
                      }
                    >
                      {step.state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <p
                      className={
                        step.state === "todo"
                          ? "text-[10px] leading-tight text-white/50"
                          : "text-[10px] font-semibold leading-tight"
                      }
                    >
                      {step.label}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        {/* Copy */}
        <div className="relative max-w-xl space-y-4">
          <h2 className="text-balance text-3xl font-extrabold leading-[1.1] tracking-tight xl:text-4xl">
            {SITE.tagline}
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-white/75">
            Buy and sell digital products, subscriptions, gift cards and online services from verified sellers, all from one account.
          </p>
          <ul className="flex flex-wrap gap-2">
            {[
              { icon: ShieldCheck, label: "Verified sellers" },
              { icon: Lock, label: "Order protection" },
              { icon: Wallet, label: "Multi-currency wallet" },
            ].map((p) => {
              const Icon = p.icon;
              return (
                <li
                  key={p.label}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/15 backdrop-blur"
                >
                  <Icon className="size-3.5 text-emerald-300" />
                  {p.label}
                </li>
              );
            })}
          </ul>
        </div>
      </aside>

      {/* Mobile banner */}
      <header className="relative overflow-hidden bg-green-950 px-6 pb-14 pt-6 text-white sm:px-10 lg:hidden">
        <img src="/images/auth-backdrop.jpg" alt="" className="absolute inset-0 size-full object-cover opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#064e3b]/85 to-[#080e18]/90" />
        <div className="relative flex items-center justify-between">
          <AppLogo href="/" name={SITE.name} className="text-white" />
          <ThemeToggle className="bg-white/10 text-white ring-1 ring-white/20 backdrop-blur" />
        </div>
        <div className="relative mt-6 max-w-md space-y-1.5">
          <h2 className="text-xl font-extrabold leading-tight tracking-tight">{SITE.tagline}</h2>
          <p className="text-xs leading-relaxed text-white/75">
            Verified sellers, escrow protection and a multi-currency wallet.
          </p>
        </div>
      </header>

      {/* Form side */}
      <main className="relative -mt-7 flex flex-1 flex-col rounded-t-[2rem] bg-background px-6 pb-6 pt-8 sm:px-10 lg:mt-0 lg:min-h-0 lg:overflow-y-auto lg:rounded-none lg:px-12 lg:pt-3 xl:px-16">
        <div className="hidden items-center justify-between lg:flex">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition hover:text-txt"
          >
            <ArrowLeft className="size-4" />
            Back to site
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-6 lg:py-10">{children}</div>

        <p className="text-center text-xs text-muted">{SITE.copyright}</p>
      </main>
    </div>
  );
}
