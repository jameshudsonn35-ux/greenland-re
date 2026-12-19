"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUp, ChevronDown, Globe, MessageCircle, ShieldCheck } from "lucide-react";
import clsx from "clsx";
import { AppLogo } from "@/components/ui/app-logo";
import { FOOTER_COLUMNS, LEGAL_POLICIES, SITE } from "@/lib/greenland-config";

export function PublicFooter() {
  const [openCol, setOpenCol] = useState<number | null>(null);

  return (
    <footer className="relative mt-24 bg-surface text-muted" aria-labelledby="footer-heading">
      <h2 id="footer-heading" className="sr-only">
        Site footer
      </h2>

      {/* Top wave transition matching original Greenland Blade footer */}
      <div className="pointer-events-none absolute inset-x-0 bottom-full text-surface" aria-hidden="true">
        <svg viewBox="0 0 1440 96" preserveAspectRatio="none" className="block h-12 w-full sm:h-20 lg:h-24">
          <path
            className="fill-primary/10"
            d="M0 54C180 96 360 6 600 38s420 58 640 12c80-17 140-30 200-26v72H0z"
          />
          <path className="fill-current" d="M0 70c200 34 380-24 620-6s440 40 820-4v36H0z" />
        </svg>
      </div>

      {/* Ambient emerald glow & dot grid */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-32 top-24 size-[28rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -right-40 bottom-0 size-[32rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="bg-dot-grid absolute inset-0 text-txt/10 [mask-image:radial-gradient(ellipse_70%_55%_at_50%_0%,black,transparent)]" />
      </div>

      <div className="relative mx-auto max-w-[1280px] px-4 sm:px-8">
        <div className="grid gap-10 pb-10 pt-16 sm:pt-20 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <AppLogo href="/" size="md" className="text-txt" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed">{SITE.about}</p>

            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href="/safety"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface/80 px-3 py-2 text-xs font-bold text-txt backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
              >
                <ShieldCheck className="size-3.5 text-primary" />
                Escrow protected
              </Link>
              <Link
                href="/help"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface/80 px-3 py-2 text-xs font-bold text-txt backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
              >
                <MessageCircle className="size-3.5 text-info" />
                24/7 Support
              </Link>
              <Link
                href="/status"
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface/80 px-3 py-2 text-xs font-bold text-txt backdrop-blur transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
              >
                <Globe className="size-3.5 text-success" />
                All systems live
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-x-8 divide-y divide-line sm:grid-cols-2 sm:gap-y-8 sm:divide-y-0 lg:col-span-8 lg:grid-cols-4">
            {FOOTER_COLUMNS.map((col, idx) => {
              const isOpen = openCol === idx;
              return (
                <div key={col.label} className="py-3 sm:py-0">
                  <h3>
                    <button
                      type="button"
                      onClick={() => setOpenCol(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex min-h-11 w-full items-center justify-between rounded-lg text-left text-xs font-bold uppercase tracking-wider text-txt sm:pointer-events-none sm:min-h-0"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="hidden size-1.5 rounded-full bg-primary sm:inline-block" aria-hidden="true" />
                        {col.label}
                      </span>
                      <ChevronDown
                        className={clsx("size-4 text-muted transition-transform sm:hidden", isOpen && "rotate-180")}
                      />
                    </button>
                  </h3>
                  <ul
                    className={clsx(
                      "space-y-2.5 pb-2 pt-3 sm:block sm:pb-0 sm:pt-4",
                      isOpen ? "block" : "hidden"
                    )}
                  >
                    {col.items.map((item) => (
                      <li key={item.url}>
                        <Link
                          href={item.url}
                          className="text-sm transition-colors hover:text-primary"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border-t border-line py-6">
          <ul className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2">
            {LEGAL_POLICIES.map((policy) => (
              <li key={policy.slug}>
                <Link
                  href={`/legal/${policy.slug}`}
                  className="rounded text-xs font-medium transition-colors hover:text-primary"
                >
                  {policy.footerLabel}
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-4 rounded-2xl bg-background/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-semibold text-txt">{SITE.copyright}</p>
              <p className="max-w-xl text-[11.5px] leading-relaxed">
                {SITE.riskNotice} By using {SITE.name} you agree to our{" "}
                <Link href="/legal/terms-of-service" className="font-semibold text-primary hover:underline">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/legal/privacy-notice" className="font-semibold text-primary hover:underline">
                  Privacy Notice
                </Link>
                .
              </p>
            </div>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="group inline-flex min-h-10 w-fit shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 text-xs font-bold text-txt transition hover:border-primary/40 hover:text-primary cursor-pointer"
            >
              Back to top
              <ArrowUp className="size-3.5 transition-transform group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Signature giant Greenland watermark */}
      <div className="pointer-events-none relative select-none overflow-hidden" aria-hidden="true">
        <p className="mx-auto max-w-[1280px] whitespace-nowrap bg-gradient-to-b from-primary/25 to-transparent bg-clip-text px-4 text-center text-[clamp(3.5rem,17vw,14rem)] font-extrabold leading-[0.85] tracking-tighter text-transparent sm:px-8">
          {SITE.name}
        </p>
      </div>
    </footer>
  );
}
