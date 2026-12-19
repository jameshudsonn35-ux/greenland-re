"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, PackageOpen } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { BUSINESS_PACKAGES } from "@/lib/app-catalogs";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

export default function BusinessPackagesPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const buy = async (pkg: (typeof BUSINESS_PACKAGES)[number]) => {
    setBusyId(pkg.id);
    try {
      const res = await fetch("/api/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "package",
          title: pkg.name,
          subtitle: `${pkg.items.length} bundled deliverables`,
          amountCents: pkg.priceCents,
          status: "processing",
          details: { items: pkg.items },
          deliveryPayload: "Bundle queued with Greenland Studio.",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Purchase failed", "error");
        return;
      }
      toast(`${pkg.name} ordered (${data.order.reference})!`, "success");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="All-in-one bundles"
        icon="package-open"
        title="Business packages"
        description="Start faster with bundled branding, domains, websites and growth essentials at a discounted package price."
      />
      <div className="grid gap-5 lg:grid-cols-3">
        {BUSINESS_PACKAGES.map((pkg) => (
          <article key={pkg.id} className="flex flex-col rounded-3xl border border-line bg-surface p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <span className="grid size-11 place-items-center rounded-2xl bg-primary-soft text-primary-ink">
                <PackageOpen className="size-5" />
              </span>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-extrabold text-primary">{pkg.badge}</span>
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-txt">{pkg.name}</h3>
            <p className="mt-2 text-3xl font-extrabold text-txt tabular-nums">{formatMoney(pkg.priceCents)}</p>
            <ul className="mt-5 flex-1 space-y-2.5 border-t border-line pt-4 text-xs text-txt">
              {pkg.items.map((i) => (
                <li key={i} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-primary" /> {i}</li>
              ))}
            </ul>
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => buy(pkg)}
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
            >
              {busyId === pkg.id ? <Loader2 className="size-4 animate-spin" /> : "Order bundle"}
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
