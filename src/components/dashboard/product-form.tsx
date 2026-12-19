"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import type { MarketplaceCategory } from "@/lib/categories";

interface InitialProduct {
  id: string;
  title: string;
  category: string;
  summary: string;
  description: string;
  previewUrl: string | null;
  priceCents: number;
  deliveryEstimate: string;
  isInstant: boolean;
  stock: number | null;
  status: string;
}

export function ProductForm({
  initial,
  initialAttributes = {},
  categories,
}: {
  initial?: InitialProduct;
  initialAttributes?: Record<string, string>;
  categories: MarketplaceCategory[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [category, setCategory] = useState(
    initial?.category ?? categories.find((item) => item.slug === "gift-cards")?.slug ?? categories[0]?.slug ?? ""
  );
  const [attributes, setAttributes] = useState(initialAttributes);
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [previewUrl, setPreviewUrl] = useState(initial?.previewUrl ?? "");
  const [priceUsd, setPriceUsd] = useState(initial ? (initial.priceCents / 100).toFixed(2) : "15.00");
  const [deliveryEstimate, setDeliveryEstimate] = useState(initial?.deliveryEstimate ?? "Instant");
  const [stock, setStock] = useState(initial?.stock !== null && initial?.stock !== undefined ? String(initial.stock) : "");
  const [isInstant, setIsInstant] = useState(initial?.isInstant ?? true);
  const [busy, setBusy] = useState(false);
  const selectedCategory = categories.find((item) => item.slug === category);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        title,
        category,
        attributes,
        summary,
        description,
        previewUrl: previewUrl.trim() || null,
        priceCents: Math.round(Number(priceUsd) * 100),
        deliveryEstimate,
        isInstant,
        stock: stock.trim() === "" ? null : Number(stock),
      };
      const res = await fetch(initial ? `/api/listings/${initial.id}` : "/api/listings", {
        method: initial ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) { toast(data.error || "Could not save", "error"); return; }
      toast(initial ? "Product updated!" : "Product published!", "success");
      router.push("/dashboard/seller/products");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/dashboard/seller/products" className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-primary">
        <ArrowLeft className="size-3.5" /> Back to products
      </Link>
      <h1 className="text-2xl font-extrabold text-txt">{initial ? "Edit product" : "Create new product"}</h1>
      <form onSubmit={submit} className="space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-soft">
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Title</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-txt">Category</label>
            <select
              required
              disabled={Boolean(initial)}
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setAttributes({});
              }}
              className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-xs font-bold text-txt"
            >
              {categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-txt">Price (USD)</label>
            <input type="number" step="0.01" min="0.10" required value={priceUsd} onChange={(e) => setPriceUsd(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm font-extrabold text-txt tabular-nums" />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-txt">Stock (blank = ∞)</label>
            <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="Unlimited" className="h-11 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt" />
          </div>
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Short summary</label>
          <input required minLength={10} value={summary} onChange={(e) => setSummary(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt" />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-bold text-txt">Description</label>
          <textarea required minLength={20} rows={5} value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-xl border border-line bg-surface-2 p-3.5 text-sm text-txt" />
        </div>
        {selectedCategory?.slug === "website-templates" && (
          <div className="grid gap-1.5">
            <label htmlFor="preview-url" className="text-xs font-bold text-txt">Live preview URL <span className="font-medium text-muted">(optional)</span></label>
            <input
              id="preview-url"
              type="url"
              value={previewUrl}
              onChange={(event) => setPreviewUrl(event.target.value)}
              placeholder="https://your-demo-site.com"
              className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt"
            />
            <p className="text-[11px] text-muted">Buyers can open this preview from the template details page.</p>
          </div>
        )}
        {selectedCategory && selectedCategory.attributes.length > 0 && (
          <fieldset className="grid gap-3 rounded-2xl border border-line p-4">
            <legend className="px-1 text-sm font-extrabold text-txt">Category details</legend>
            <p className="-mt-2 text-xs text-muted">Add any details that help buyers understand your listing. These are optional unless marked required.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {selectedCategory.attributes.map((field) => {
                const value = attributes[field.key] ?? "";
                const options = Array.isArray(field.options)
                  ? field.options.map((option) => ({ value: option, label: option }))
                  : Object.entries(field.options ?? {}).map(([optionValue, label]) => ({
                      value: optionValue,
                      label,
                    }));
                const update = (nextValue: string) =>
                  setAttributes((current) => ({ ...current, [field.key]: nextValue }));
                return (
                  <div key={field.key} className="grid gap-1.5">
                    <label className="text-xs font-bold text-txt" htmlFor={`attribute-${field.key}`}>
                      {field.label}
                      {field.isRequired ? " *" : <span className="ml-1 font-medium text-muted">Optional</span>}
                    </label>
                    {field.inputType === "select" ? (
                      <select
                        id={`attribute-${field.key}`}
                        required={field.isRequired}
                        value={value}
                        onChange={(event) => update(event.target.value)}
                        className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt"
                      >
                        <option value="">Select {field.label.toLowerCase()}</option>
                        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    ) : field.inputType === "boolean" ? (
                      <select
                        id={`attribute-${field.key}`}
                        required={field.isRequired}
                        value={value}
                        onChange={(event) => update(event.target.value)}
                        className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt"
                      >
                        <option value="">Choose an option</option>
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                    ) : (
                      <input
                        id={`attribute-${field.key}`}
                        type={field.inputType === "number" || field.inputType === "url" ? field.inputType : "text"}
                        required={field.isRequired}
                        value={value}
                        onChange={(event) => update(event.target.value)}
                        className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </fieldset>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-txt">Delivery estimate</label>
            <input required value={deliveryEstimate} onChange={(e) => setDeliveryEstimate(e.target.value)} className="h-11 rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-txt" />
          </div>
          <label className="mt-6 flex items-center gap-2 text-xs font-bold text-txt cursor-pointer">
            <input type="checkbox" checked={isInstant} onChange={(e) => setIsInstant(e.target.checked)} className="size-4 accent-primary" />
            Instant auto-delivery
          </label>
        </div>
        <button type="submit" disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover cursor-pointer">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <><Save className="size-4" /> {initial ? "Save changes" : "Publish product"}</>}
        </button>
      </form>
    </div>
  );
}
