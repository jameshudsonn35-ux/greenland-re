import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DynamicIcon } from "@/components/ui/icon";

interface PageHeroProps {
  eyebrow: string;
  icon: string;
  title: string;
  description: string;
  actions?: ReactNode;
  backHref?: string;
  backLabel?: string;
}

/**
 * Matches the exact Greenland Livewire hub header:
 * rounded-[2rem] bg-gradient-to-br from-primary-deep via-primary to-primary-hover
 * with concentric translucent white rings.
 */
export function PageHero({
  eyebrow,
  icon,
  title,
  description,
  actions,
  backHref,
  backLabel,
}: PageHeroProps) {
  return (
    <header className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary-deep via-primary to-primary-hover px-5 py-7 text-white shadow-soft sm:px-8 sm:py-9 lg:px-10">
      <div
        className="pointer-events-none absolute -right-28 top-1/2 size-80 -translate-y-1/2 rounded-full border border-white/12"
        aria-hidden="true"
      >
        <div className="absolute inset-8 rounded-full border border-white/12" />
        <div className="absolute inset-16 rounded-full border border-white/12" />
        <div className="absolute inset-24 rounded-full border border-white/12" />
      </div>
      <div
        className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-emerald-300/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl">
          {backHref && backLabel && (
            <Link
              href={backHref}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-white/80 transition hover:text-white"
            >
              <ArrowLeft className="size-3.5" />
              {backLabel}
            </Link>
          )}
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-white backdrop-blur-xs">
            <DynamicIcon name={icon} className="size-3.5" />
            {eyebrow}
          </p>
          <h1 className="mt-4 text-balance text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
            {title}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">
            {description}
          </p>
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
