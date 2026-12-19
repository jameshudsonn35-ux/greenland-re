"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Sparkles, X } from "lucide-react";
import clsx from "clsx";
import { SELLER_PLANS } from "@/lib/greenland-config";
import { formatMoney } from "@/lib/format";
import { DynamicIcon } from "@/components/ui/icon";

export function PricingPlans({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");

  return (
    <div>
      <div className="mt-6 flex justify-center">
        <div className="inline-flex items-center rounded-2xl border border-line bg-surface p-1 shadow-soft">
          <button
            type="button"
            onClick={() => setBilling("monthly")}
            className={clsx(
              "rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer",
              billing === "monthly" ? "bg-primary text-primary-foreground" : "text-muted hover:text-txt"
            )}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling("yearly")}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer",
              billing === "yearly" ? "bg-primary text-primary-foreground" : "text-muted hover:text-txt"
            )}
          >
            Yearly
            <span className="rounded-full bg-success-soft px-1.5 py-0.5 text-[10px] text-success-ink">
              Save 20%
            </span>
          </button>
        </div>
      </div>

      <div className="mt-8 grid items-stretch gap-5 md:grid-cols-3">
        {SELLER_PLANS.map((plan) => {
          const price = billing === "yearly" ? plan.yearlyCents : plan.monthlyCents;
          return (
            <article
              key={plan.slug}
              className={clsx(
                "relative flex flex-col rounded-3xl border bg-surface p-6 shadow-soft transition hover:-translate-y-1",
                plan.isPopular ? "border-primary ring-2 ring-primary/20" : "border-line"
              )}
            >
              {plan.isPopular && (
                <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-extrabold text-primary-foreground shadow-sm">
                  <Sparkles className="size-3" /> Most popular
                </span>
              )}

              <div className="flex items-center gap-3">
                <span
                  className="grid size-11 place-items-center rounded-2xl"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${plan.color} 15%, var(--surface))`,
                    color: plan.color,
                  }}
                >
                  <DynamicIcon name={plan.icon} className="size-5" />
                </span>
                <div>
                  <h3 className="text-lg font-extrabold text-txt">{plan.name}</h3>
                  <p className="text-xs font-semibold text-muted">{plan.commissionRate}% seller fee</p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-muted">{plan.description}</p>

              <div className="mt-5 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold tracking-tight text-txt tabular-nums">
                  {formatMoney(price)}
                </span>
                <span className="text-xs font-semibold text-muted">
                  / {billing === "yearly" ? "year" : "month"}
                </span>
              </div>

              <ul className="mt-6 flex-1 space-y-2.5 border-t border-line pt-5 text-sm">
                {plan.features.map((f) => (
                  <li key={f.label} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-txt">
                      {f.included ? (
                        <Check className="size-4 shrink-0 text-primary" strokeWidth={2.5} />
                      ) : (
                        <X className="size-4 shrink-0 text-muted/60" />
                      )}
                      <span className={clsx(!f.included && "text-muted")}>{f.label}</span>
                    </span>
                    <span className="text-xs font-bold text-muted">{f.value}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={isAuthenticated ? `/dashboard/seller?plan=${plan.slug}` : "/register"}
                className={clsx(
                  "mt-7 inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-bold transition",
                  plan.isPopular
                    ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                    : "border border-line bg-surface-2 text-txt hover:border-primary hover:text-primary"
                )}
              >
                {isAuthenticated ? `Choose ${plan.name}` : "Get started"}
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
