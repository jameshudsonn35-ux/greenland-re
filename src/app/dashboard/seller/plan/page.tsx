"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Check, Loader2 } from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { SELLER_PLANS } from "@/lib/greenland-config";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

export default function SellerPlanPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [current, setCurrent] = useState("none");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setCurrent(d.user?.sellerPlan ?? "none"));
  }, []);

  const choose = async (slug: string) => {
    setBusy(slug);
    try {
      const res = await fetch("/api/seller/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planSlug: slug, billing: "monthly" }),
      });
      const data = await res.json();
      if (!res.ok) { toast(data.error || "Failed", "error"); return; }
      setCurrent(slug);
      toast(`Switched to ${slug} plan!`, "success");
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="Subscription"
        icon="badge-check"
        title="Seller plan & limits"
        description="Compare your current plan, commission rate and listing capacity. Switch anytime using your wallet balance."
      />
      <div className="grid gap-4 md:grid-cols-3">
        {SELLER_PLANS.map((p) => {
          const isCurrent = current === p.slug;
          return (
            <article key={p.slug} className={clsx("flex flex-col rounded-3xl border bg-surface p-6 shadow-soft", isCurrent ? "border-primary ring-2 ring-primary/20" : "border-line")}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-txt">{p.name}</h2>
                {isCurrent && <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-extrabold text-white"><BadgeCheck className="size-3" /> Active</span>}
              </div>
              <p className="mt-1 text-xs text-muted">{p.description}</p>
              <p className="mt-4 text-3xl font-extrabold text-txt tabular-nums">{formatMoney(p.monthlyCents)} <span className="text-xs font-semibold text-muted">/ mo</span></p>
              <p className="text-xs font-bold text-primary">{p.commissionRate}% commission</p>
              <ul className="mt-4 flex-1 space-y-2 border-t border-line pt-4 text-xs">
                {p.features.filter((f) => f.included).map((f) => (
                  <li key={f.label} className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-txt"><Check className="size-3.5 text-primary" /> {f.label}</span><span className="text-muted">{f.value}</span></li>
                ))}
              </ul>
              <button
                type="button"
                disabled={isCurrent || busy !== null}
                onClick={() => choose(p.slug)}
                className={clsx("mt-6 inline-flex h-10 w-full items-center justify-center rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50", isCurrent ? "bg-surface-2 text-muted" : "bg-primary text-primary-foreground hover:bg-primary-hover")}
              >
                {busy === p.slug ? <Loader2 className="size-4 animate-spin" /> : isCurrent ? "Current plan" : `Switch to ${p.name}`}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
