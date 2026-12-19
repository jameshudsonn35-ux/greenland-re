"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Check,
  Lock,
  Mail,
  MessageSquare,
  ShieldCheck,
  Star,
  Wallet,
} from "lucide-react";
import clsx from "clsx";
import { HOW_IT_WORKS } from "@/lib/greenland-config";

function StepArtwork({ art }: { art: (typeof HOW_IT_WORKS.steps)[number]["art"] }) {
  if (art === "signup") {
    return (
      <div className="w-full max-w-[270px] rounded-2xl bg-white p-4 text-slate-900 shadow-xl">
        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className="grid size-6 place-items-center rounded-lg bg-emerald-600 text-white">
            <Mail className="size-3.5" />
          </span>
          Create account
        </div>
        <div className="mt-3 space-y-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
            alex@greenland.market
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs tracking-widest text-slate-400">
            ••••••••••••
          </div>
          <div className="rounded-lg bg-emerald-600 py-2 text-center text-xs font-bold text-white">
            Join Greenland
          </div>
        </div>
      </div>
    );
  }
  if (art === "wallet") {
    return (
      <div className="w-full max-w-[270px] space-y-2.5">
        <div className="rounded-2xl bg-white p-4 text-slate-900 shadow-xl">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Wallet balance</span>
            <Wallet className="size-4 text-sky-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">$250.00</div>
          <div className="mt-3 flex gap-1.5">
            {["USD", "NGN", "EUR", "GBP"].map((c, i) => (
              <span
                key={c}
                className={clsx(
                  "rounded-full px-2.5 py-0.5 text-[10px] font-extrabold",
                  i === 0 ? "bg-sky-600 text-white" : "bg-slate-100 text-slate-600"
                )}
              >
                {c}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (art === "seller") {
    return (
      <div className="w-full max-w-[280px] space-y-2">
        {[
          { name: "Vino Digital", price: "$21.00", time: "Instant", picked: true },
          { name: "Nova Store", price: "$23.50", time: "10 min", picked: false },
        ].map((s) => (
          <div
            key={s.name}
            className={clsx(
              "flex items-center justify-between rounded-2xl bg-white p-3.5 text-slate-900 shadow-lg",
              s.picked && "ring-2 ring-emerald-400"
            )}
          >
            <div>
              <div className="flex items-center gap-1 text-xs font-extrabold">
                {s.name}
                <BadgeCheck className="size-3.5 text-emerald-600" />
              </div>
              <div className="text-[10px] font-semibold text-slate-500">{s.time} · 4.9 ★</div>
            </div>
            <span className="text-sm font-extrabold">{s.price}</span>
          </div>
        ))}
      </div>
    );
  }
  if (art === "hold") {
    return (
      <div className="w-full max-w-[270px] rounded-2xl bg-white p-4 text-center text-slate-900 shadow-xl">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-amber-100 text-amber-700">
          <Lock className="size-6" />
        </span>
        <p className="mt-3 text-xs font-extrabold">Escrow hold active</p>
        <p className="mt-1 text-xl font-extrabold tabular-nums">$21.00</p>
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
          <ShieldCheck className="size-3" />
          Protected by Greenland
        </span>
      </div>
    );
  }
  if (art === "delivery") {
    return (
      <div className="w-full max-w-[280px] space-y-2">
        <div className="rounded-2xl rounded-bl-sm bg-white p-3.5 text-slate-900 shadow-xl">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
            <MessageSquare className="size-3 text-teal-600" />
            Order #GL-10482 · Vino
          </div>
          <p className="mt-1.5 text-xs font-semibold">Here is your activation code:</p>
          <div className="mono mt-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-extrabold tracking-wider text-teal-800">
            GL-8842-PREM-2026
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="w-full max-w-[270px] rounded-2xl bg-white p-4 text-center text-slate-900 shadow-xl">
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-emerald-600 text-white">
        <Check className="size-5" strokeWidth={3} />
      </span>
      <p className="mt-2.5 text-sm font-extrabold">Order confirmed!</p>
      <div className="mt-2 flex justify-center gap-1 text-amber-400">
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className="size-4 fill-current" />
        ))}
      </div>
      <p className="mt-2 text-[11px] font-medium text-slate-500">Seller paid · Thank you</p>
    </div>
  );
}

export function HowItWorks() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0.35);

  useEffect(() => {
    const onScroll = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.72;
      const total = rect.height;
      const raw = (start - rect.top) / Math.max(total * 0.85, 1);
      setProgress(Math.max(0.08, Math.min(1, raw)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const reachedCount = Math.ceil(progress * HOW_IT_WORKS.steps.length);

  return (
    <section
      id="how"
      aria-labelledby="how-title"
      className="mt-10 scroll-mt-24 rounded-3xl border border-line bg-surface px-5 py-10 shadow-soft sm:px-10 sm:py-14 lg:px-14"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-primary">
          How it works
        </p>
        <h2
          id="how-title"
          className="mt-3 text-balance text-3xl font-extrabold leading-[1.08] tracking-tight text-txt sm:text-4xl lg:text-5xl"
        >
          {HOW_IT_WORKS.title}
        </h2>
        <p className="mt-3 text-sm text-muted sm:text-base">{HOW_IT_WORKS.subtitle}</p>
      </div>

      <div ref={containerRef} className="relative mx-auto mt-12 max-w-5xl">
        {/* Vertical scroll-driven spine */}
        <span
          aria-hidden="true"
          className="absolute bottom-8 left-[20.5px] top-8 w-[3px] rounded-full bg-line lg:left-[calc(50%-1.5px)]"
        >
          <span
            className="absolute inset-0 origin-top rounded-full bg-primary transition-transform duration-150"
            style={{ transform: `scaleY(${progress})` }}
          />
        </span>

        <ol className="m-0 list-none p-0">
          {HOW_IT_WORKS.steps.map((step, i) => {
            const flip = i % 2 === 1;
            const isOn = i < reachedCount;
            return (
              <li
                key={step.title}
                className="grid grid-cols-[44px_minmax(0,1fr)] gap-x-4 py-5 lg:grid-cols-[minmax(0,1fr)_44px_minmax(0,1fr)] lg:items-center lg:gap-x-11 lg:py-7"
              >
                {/* Node */}
                <span
                  aria-hidden="true"
                  className={clsx(
                    "relative z-[1] col-start-1 row-span-2 row-start-1 grid size-11 place-items-center self-start rounded-full border-2 font-extrabold transition-all duration-300 lg:col-start-2 lg:row-span-1 lg:self-center",
                    isOn
                      ? "scale-105 border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25"
                      : "border-line bg-surface text-muted"
                  )}
                >
                  {i + 1}
                </span>

                {/* Copy */}
                <div
                  className={clsx(
                    "col-start-2 row-start-1 transition-all duration-500",
                    flip ? "lg:col-start-3 lg:text-left" : "lg:col-start-1 lg:text-right",
                    isOn ? "translate-y-0 opacity-100" : "translate-y-2 opacity-60"
                  )}
                >
                  <span
                    className={clsx(
                      "inline-flex rounded-full px-2.5 py-1 text-[0.7rem] font-bold",
                      step.highlight ? "bg-primary-soft text-primary-ink" : "bg-surface-2 text-muted"
                    )}
                  >
                    {step.who}
                  </span>
                  <h3 className="mt-2.5 text-[clamp(1.35rem,2.4vw,1.85rem)] font-extrabold leading-[1.12] tracking-tight text-txt">
                    {step.title}
                  </h3>
                  <p
                    className={clsx(
                      "mt-2 max-w-[26rem] text-sm leading-relaxed text-muted",
                      !flip && "lg:ml-auto"
                    )}
                  >
                    {step.text}
                  </p>
                </div>

                {/* Artwork */}
                <div
                  aria-hidden="true"
                  className={clsx(
                    "col-start-2 row-start-2 mt-4 transition-all duration-500 lg:row-start-1 lg:mt-0",
                    flip ? "lg:col-start-1" : "lg:col-start-3",
                    isOn ? "translate-y-0 opacity-100" : "translate-y-3 opacity-70"
                  )}
                >
                  <div
                    className="relative grid min-h-[220px] place-items-center overflow-hidden rounded-3xl p-5"
                    style={{ backgroundColor: step.tone }}
                  >
                    <div className="bg-dot-grid pointer-events-none absolute inset-0 text-white/10" />
                    <div className="relative z-10 flex w-full justify-center">
                      <StepArtwork art={step.art} />
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Bottom CTA banner */}
      <div className="relative mt-12 flex flex-wrap items-center justify-between gap-5 overflow-hidden rounded-3xl bg-primary-deep p-6 text-white sm:p-9">
        <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-3xl" />
        <div className="relative">
          <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">
            {HOW_IT_WORKS.cta.title}
          </h3>
          <p className="mt-1 text-sm text-white/80">{HOW_IT_WORKS.cta.text}</p>
        </div>

        <div className="relative flex flex-wrap gap-3">
          <Link
            href={HOW_IT_WORKS.cta.primary.url}
            className="inline-flex items-center gap-2 rounded-xl border border-white bg-white px-5 py-2.5 text-sm font-bold text-primary-deep transition hover:bg-white/90"
          >
            {HOW_IT_WORKS.cta.primary.label}
          </Link>
          <Link
            href={HOW_IT_WORKS.cta.secondary.url}
            className="inline-flex items-center gap-2 rounded-xl border border-white/45 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/10"
          >
            {HOW_IT_WORKS.cta.secondary.label}
          </Link>
        </div>
      </div>

      <p className="mt-5 text-xs text-muted">{HOW_IT_WORKS.disclaimer}</p>
    </section>
  );
}
