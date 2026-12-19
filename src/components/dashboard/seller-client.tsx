"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  ExternalLink,
  Loader2,
  Pause,
  Play,
  Plus,
  Store,
  Trash2,
  X,
} from "lucide-react";
import clsx from "clsx";
import { HOME_SERVICES, SELLER_PLANS } from "@/lib/greenland-config";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";

interface SellerListing {
  id: string;
  slug: string;
  title: string;
  category: string;
  categoryLabel: string;
  priceCents: number;
  status: string;
  salesCount: number;
  deliveryEstimate: string;
  isInstant: boolean;
}

export function SellerClient({
  isSeller,
  sellerPlan,
  storeName,
  storeSlug,
  balanceCents,
  pendingCents,
  salesCount,
  currency,
  initialListings,
  openOrdersCount,
}: {
  isSeller: boolean;
  sellerPlan: string;
  storeName: string | null;
  storeSlug: string | null;
  balanceCents: number;
  pendingCents: number;
  salesCount: number;
  currency: string;
  initialListings: SellerListing[];
  openOrdersCount: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [items, setItems] = useState(initialListings);
  const [newStoreName, setNewStoreName] = useState(storeName ?? "");
  const [planBusy, setPlanBusy] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);

  // Create form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("gift-cards");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [priceUsd, setPriceUsd] = useState("15.00");
  const [deliveryEstimate, setDeliveryEstimate] = useState("Instant");
  const [isInstant, setIsInstant] = useState(true);

  const activatePlan = async (slug: string) => {
    setPlanBusy(slug);
    try {
      const res = await fetch("/api/seller/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planSlug: slug, billing: "monthly", storeName: newStoreName || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not activate plan", "error");
        return;
      }
      toast(`${slug.toUpperCase()} seller plan activated!`, "success");
      router.refresh();
    } finally {
      setPlanBusy(null);
    }
  };

  const createListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          summary,
          description,
          priceCents: Math.round(Number(priceUsd) * 100),
          deliveryEstimate,
          isInstant,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not publish listing", "error");
        return;
      }
      setItems((prev) => [data.listing, ...prev]);
      setShowCreate(false);
      setTitle("");
      setSummary("");
      setDescription("");
      toast("Listing published to marketplace!", "success");
      router.refresh();
    } finally {
      setCreating(false);
    }
  };

  const toggleStatus = async (item: SellerListing) => {
    const next = item.status === "active" ? "paused" : "active";
    const res = await fetch(`/api/listings/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: next } : x)));
      toast(`Listing ${next}`, "info");
    }
  };

  const removeListing = async (id: string) => {
    const res = await fetch(`/api/listings/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x.id !== id));
      toast("Listing deleted", "success");
    }
  };

  if (!isSeller) {
    return (
      <div className="space-y-8">
        <section className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-10">
          <div className="bg-glow pointer-events-none absolute inset-0" />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-extrabold text-primary-ink">
              <Store className="size-3.5" /> Greenland for business
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-txt sm:text-4xl">
              Build a trusted business on Greenland.
            </h1>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Choose a seller plan below to unlock your public storefront, publish listings and receive escrow-protected payouts. Charged from your wallet ({formatMoney(balanceCents, currency)} available).
            </p>
            <div className="mt-5 max-w-sm">
              <label className="text-xs font-bold text-txt">Store name</label>
              <input
                type="text"
                value={newStoreName}
                onChange={(e) => setNewStoreName(e.target.value)}
                placeholder="e.g. Nordic Digital"
                className="mt-1.5 h-11 w-full rounded-xl border border-line bg-surface-2 px-3.5 text-sm font-medium text-txt focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          {SELLER_PLANS.map((plan) => (
            <div
              key={plan.slug}
              className={clsx(
                "flex flex-col rounded-3xl border bg-surface p-6 shadow-soft",
                plan.isPopular ? "border-primary ring-2 ring-primary/20" : "border-line"
              )}
            >
              <h2 className="text-lg font-extrabold text-txt">{plan.name}</h2>
              <p className="mt-1 text-xs text-muted">{plan.description}</p>
              <p className="mt-4 text-3xl font-extrabold text-txt tabular-nums">
                {formatMoney(plan.monthlyCents)} <span className="text-xs font-semibold text-muted">/ mo</span>
              </p>
              <p className="mt-1 text-xs font-bold text-primary">{plan.commissionRate}% commission</p>
              <button
                type="button"
                disabled={planBusy !== null}
                onClick={() => activatePlan(plan.slug)}
                className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
              >
                {planBusy === plan.slug ? <Loader2 className="size-4 animate-spin" /> : `Activate ${plan.name}`}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">
              {storeName ?? "Seller workspace"}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-extrabold capitalize text-primary-ink">
              <BadgeCheck className="size-3.5" /> {sellerPlan}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Publish offers, manage your catalog, and fulfill incoming customer orders.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {storeSlug && (
            <Link
              href={`/store/${storeSlug}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-xs font-extrabold text-txt hover:border-primary"
            >
              <ExternalLink className="size-3.5" /> View store
            </Link>
          )}
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer"
          >
            <Plus className="size-4" /> New listing
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Available balance", value: formatMoney(balanceCents, currency) },
          { label: "Pending escrow", value: formatMoney(pendingCents, currency) },
          { label: "Active listings", value: String(items.filter((i) => i.status === "active").length) },
          { label: "Completed sales", value: salesCount.toLocaleString() },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-line bg-surface p-5 shadow-soft">
            <p className="text-xs font-semibold text-muted">{k.label}</p>
            <p className="mt-1.5 text-2xl font-extrabold text-txt tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      {openOrdersCount > 0 && (
        <Link
          href="/dashboard/orders?scope=seller"
          className="flex items-center justify-between rounded-2xl border border-warning/30 bg-warning-soft px-5 py-3.5 text-sm font-bold text-warning-ink"
        >
          <span>You have {openOrdersCount} open customer {openOrdersCount === 1 ? "order" : "orders"} awaiting action.</span>
          <span className="underline">Open sales →</span>
        </Link>
      )}

      {/* Listings table */}
      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-6 py-4">
          <h2 className="text-sm font-extrabold text-txt">Your listings ({items.length})</h2>
        </div>
        {items.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Store}
            title="Your storefront is ready for its first listing"
            description="Publish a product or service to start welcoming customers."
            action={{ href: "/dashboard/seller/products/create", label: "Create a listing" }}
          />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                <div className="min-w-0">
                  <Link href={`/marketplace/${item.slug}`} className="truncate text-sm font-extrabold text-txt hover:text-primary">
                    {item.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted">
                    {item.categoryLabel} · {item.deliveryEstimate} · {item.salesCount} sold
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-extrabold text-txt tabular-nums">
                    {formatMoney(item.priceCents, currency)}
                  </span>
                  <span
                    className={clsx(
                      "rounded-full px-2.5 py-0.5 text-[10px] font-extrabold capitalize",
                      item.status === "active" ? "bg-success-soft text-success-ink" : "bg-surface-2 text-muted"
                    )}
                  >
                    {item.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleStatus(item)}
                    title={item.status === "active" ? "Pause" : "Activate"}
                    className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:text-txt cursor-pointer"
                  >
                    {item.status === "active" ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeListing(item.id)}
                    title="Delete"
                    className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:border-danger hover:text-danger cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-line bg-surface p-6 shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-txt">Publish new listing</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-muted hover:text-txt cursor-pointer">
                <X className="size-5" />
              </button>
            </div>
            <form onSubmit={createListing} className="mt-5 space-y-3.5">
              <div className="grid gap-1">
                <label className="text-xs font-bold text-txt">Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. PlayStation Store $50 — US"
                  className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt focus:border-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <label className="text-xs font-bold text-txt">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt focus:border-primary focus:outline-none"
                  >
                    {HOME_SERVICES.map((s) => (
                      <option key={s.slug} value={s.slug}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-1">
                  <label className="text-xs font-bold text-txt">Price (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.10"
                    required
                    value={priceUsd}
                    onChange={(e) => setPriceUsd(e.target.value)}
                    className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt tabular-nums focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid gap-1">
                <label className="text-xs font-bold text-txt">Short summary</label>
                <input
                  required
                  minLength={10}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="One crisp line shown on the listing page"
                  className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt focus:border-primary focus:outline-none"
                />
              </div>
              <div className="grid gap-1">
                <label className="text-xs font-bold text-txt">Full description</label>
                <textarea
                  required
                  minLength={20}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explain what the buyer gets, region compatibility, and delivery instructions..."
                  className="rounded-xl border border-line bg-surface-2 p-3 text-sm text-txt focus:border-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <label className="text-xs font-bold text-txt">Delivery estimate</label>
                  <input
                    required
                    value={deliveryEstimate}
                    onChange={(e) => setDeliveryEstimate(e.target.value)}
                    className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt focus:border-primary focus:outline-none"
                  />
                </div>
                <label className="mt-5 flex items-center gap-2 text-xs font-bold text-txt cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInstant}
                    onChange={(e) => setIsInstant(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  Instant auto-delivery
                </label>
              </div>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary-hover cursor-pointer"
              >
                {creating ? <Loader2 className="size-4 animate-spin" /> : "Publish listing"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
