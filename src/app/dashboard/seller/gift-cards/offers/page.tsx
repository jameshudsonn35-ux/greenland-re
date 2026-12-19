"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { BadgePercent, CheckCircle2, Clock3, Gift, Loader2, Pause, Play, Plus, SquarePen, Store, Trash2, X, Zap } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";

interface Brand {
  slug: string;
  name: string;
  category: string;
  imageUrl: string;
  color: string;
}

interface Offer {
  id: string;
  brand: string;
  brandSlug: string;
  imageUrl: string;
  category: string;
  region: string;
  faceValueCents: number;
  priceCents: number;
  stock: number;
  status: string;
  isInstant: boolean;
}

const initialForm = {
  brandSlug: "amazon",
  region: "US",
  faceUsd: "50",
  priceUsd: "48",
  stock: "10",
  isInstant: false,
};

const inputClass = "h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-txt outline-none transition focus:border-primary/50";

export default function SellerGiftCardOffersPage() {
  const { toast } = useToast();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [open, setOpen] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [editingExpectedStock, setEditingExpectedStock] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);
  const [form, setForm] = useState(initialForm);

  const selectedBrand = brands.find((brand) => brand.slug === form.brandSlug);
  const stats = useMemo(() => ({
    active: offers.filter((offer) => offer.status === "active").length,
    inventory: offers.filter((offer) => offer.status === "active").reduce((sum, offer) => sum + offer.stock, 0),
    faceValue: offers.filter((offer) => offer.status === "active").reduce((sum, offer) => sum + offer.faceValueCents * offer.stock, 0),
  }), [offers]);

  const openNewOffer = () => {
    setEditingOfferId(null);
    setEditingExpectedStock(null);
    setForm({ ...initialForm });
    setOpen(true);
  };

  const openEditOffer = (offer: Offer) => {
    setEditingOfferId(offer.id);
    setEditingExpectedStock(offer.stock);
    setForm({
      brandSlug: offer.brandSlug,
      region: offer.region,
      faceUsd: (offer.faceValueCents / 100).toFixed(2),
      priceUsd: (offer.priceCents / 100).toFixed(2),
      stock: String(offer.stock),
      isInstant: offer.isInstant,
    });
    setOpen(true);
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/seller/gift-cards"), fetch("/api/gift-card-brands")])
      .then(async ([offersResponse, brandsResponse]) => {
        const [offerData, brandData] = await Promise.all([offersResponse.json(), brandsResponse.json()]);
        if (!offersResponse.ok) throw new Error(offerData.error || "Could not load your offers.");
        if (!brandsResponse.ok) throw new Error(brandData.error || "Could not load gift-card brands.");
        if (active) {
          setOffers(offerData.offers ?? []);
          setBrands(brandData.brands ?? []);
          if (brandData.brands?.length && !brandData.brands.some((brand: Brand) => brand.slug === initialForm.brandSlug)) {
            setForm((current) => ({ ...current, brandSlug: brandData.brands[0].slug }));
          }
        }
      })
      .catch((error: unknown) => {
        if (active) toast(error instanceof Error ? error.message : "Could not load gift-card data.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [toast]);

  const create = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      const faceValueCents = Math.round(Number(form.faceUsd) * 100);
      const priceCents = Math.round(Number(form.priceUsd) * 100);
      if (priceCents > faceValueCents) {
        toast("The selling price cannot exceed the card's face value.", "error");
        return;
      }
      const response = await fetch("/api/seller/gift-cards", {
        method: editingOfferId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingOfferId ? { id: editingOfferId } : {}),
          ...(editingExpectedStock !== null ? { expectedStock: editingExpectedStock } : {}),
          brandSlug: form.brandSlug,
          region: form.region,
          faceValueCents,
          priceCents,
          stock: Number(form.stock),
          isInstant: form.isInstant,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || (editingOfferId ? "Could not save offer." : "Could not publish offer."), "error");
        return;
      }
      setOffers((previous) => editingOfferId
        ? previous.map((offer) => offer.id === editingOfferId ? data.offer : offer)
        : [data.offer, ...previous]);
      setForm({ ...initialForm });
      setOpen(false);
      setEditingOfferId(null);
      setEditingExpectedStock(null);
      toast(editingOfferId ? "Gift-card offer updated." : "Gift-card offer published.", "success");
    } catch {
      toast(editingOfferId ? "Could not save offer. Please try again." : "Could not publish offer. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (offer: Offer) => {
    setBusyOfferId(offer.id);
    try {
      const status = offer.status === "active" ? "paused" : "active";
      const response = await fetch("/api/seller/gift-cards", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: offer.id, status }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Could not update offer.", "error");
        return;
      }
      setOffers((previous) => previous.map((item) => item.id === offer.id ? { ...item, status } : item));
      toast(status === "active" ? "Offer is live again." : "Offer paused.", "success");
    } catch {
      toast("Could not update offer. Please try again.", "error");
    } finally {
      setBusyOfferId(null);
    }
  };

  const remove = async (offer: Offer) => {
    if (!window.confirm(`Remove the ${offer.brand} ${formatMoney(offer.faceValueCents)} offer?`)) return;
    setBusyOfferId(offer.id);
    try {
      const response = await fetch(`/api/seller/gift-cards?id=${offer.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Could not remove offer.", "error");
        return;
      }
      setOffers((previous) => previous.filter((item) => item.id !== offer.id));
      toast("Offer removed.", "info");
    } catch {
      toast("Could not remove offer. Please try again.", "error");
    } finally {
      setBusyOfferId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Seller workspace · Gift cards"
        icon="gift"
        title="Your gift-card offers"
        description="Publish accurate brand, region, face value and available quantity. Orders are paid from buyer wallets and held until delivery is confirmed."
        actions={
          <button type="button" onClick={openNewOffer} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-xs font-extrabold text-primary-deep shadow-sm transition hover:bg-white/90 cursor-pointer">
            <Plus className="size-4" /> Create offer
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between"><span className="text-[11px] font-bold text-muted">Active offers</span><Store className="size-4 text-primary" /></div>
          <p className="mt-2 text-2xl font-extrabold text-txt">{stats.active}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between"><span className="text-[11px] font-bold text-muted">Available cards</span><Gift className="size-4 text-primary" /></div>
          <p className="mt-2 text-2xl font-extrabold text-txt">{stats.inventory}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between"><span className="text-[11px] font-bold text-muted">Face-value inventory</span><BadgePercent className="size-4 text-primary" /></div>
          <p className="mt-2 text-2xl font-extrabold text-txt tabular-nums">{formatMoney(stats.faceValue)}</p>
        </div>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div><h2 className="text-sm font-extrabold text-txt">Offer inventory</h2><p className="mt-0.5 text-[11px] text-muted">Keep quantity current; each paid order reserves one card.</p></div>
          <span className="rounded-full bg-surface-2 px-3 py-1 text-[10px] font-bold text-muted">{offers.length} total</span>
        </div>
        {loading ? (
          <div className="flex min-h-40 items-center justify-center gap-2 text-xs font-semibold text-muted"><Loader2 className="size-4 animate-spin" /> Loading offers…</div>
        ) : offers.length === 0 ? (
          <EmptyState variant="inline" icon={Gift} title="No gift-card offers yet" description="Create an offer from the seeded brand catalog to start selling." action={{ label: "Create your first offer", onClick: openNewOffer }} />
        ) : (
          <ul className="divide-y divide-line">
            {offers.map((offer) => (
              <li key={offer.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:px-5">
                <Image src={offer.imageUrl} alt={`${offer.brand} card`} width={96} height={54} className="h-[54px] w-24 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-extrabold text-txt">{offer.brand} · {formatMoney(offer.faceValueCents)}</p>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${offer.status === "active" ? "bg-success-soft text-success-ink" : "bg-surface-2 text-muted"}`}>{offer.status}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{offer.category} · {offer.region} region · {offer.stock} cards available</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
                    <span className="font-extrabold text-txt">Selling for {formatMoney(offer.priceCents)}</span>
                    <span className="inline-flex items-center gap-1 text-muted">{offer.isInstant ? <Zap className="size-3 text-amber-500" /> : <Clock3 className="size-3" />}{offer.isInstant ? "Fast delivery target" : "Seller delivery"}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:justify-end">
                  <button type="button" disabled={busyOfferId === offer.id} onClick={() => openEditOffer(offer)} aria-label="Edit offer" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3 text-xs font-bold text-txt transition hover:border-primary/40 disabled:opacity-50 cursor-pointer">
                    <SquarePen className="size-3.5" /> Edit
                  </button>
                  <button type="button" disabled={busyOfferId === offer.id} onClick={() => toggle(offer)} aria-label={offer.status === "active" ? "Pause offer" : "Activate offer"} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3 text-xs font-bold text-txt transition hover:border-primary/40 disabled:opacity-50 cursor-pointer">
                    {busyOfferId === offer.id ? <Loader2 className="size-3.5 animate-spin" /> : offer.status === "active" ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                    {offer.status === "active" ? "Pause" : "Activate"}
                  </button>
                  <button type="button" disabled={busyOfferId === offer.id} onClick={() => remove(offer)} aria-label="Remove offer" className="grid size-9 place-items-center rounded-xl border border-line text-muted transition hover:border-danger/30 hover:text-danger disabled:opacity-50 cursor-pointer">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5" onClick={() => !busy && setOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="gift-offer-title" onClick={(event) => event.stopPropagation()} className="max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-surface shadow-lift">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-surface/95 p-5 backdrop-blur sm:p-6">
              <div><p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary">{editingOfferId ? "Offer inventory" : "New listing"}</p><h2 id="gift-offer-title" className="mt-1 text-xl font-extrabold text-txt">{editingOfferId ? "Edit gift-card offer" : "Create gift-card offer"}</h2><p className="mt-1 text-xs text-muted">List only cards you actually hold and can deliver.</p></div>
              <button type="button" disabled={busy} onClick={() => setOpen(false)} aria-label="Close dialog" className="grid size-9 place-items-center rounded-xl border border-line text-muted hover:text-txt disabled:opacity-50 cursor-pointer"><X className="size-4" /></button>
            </div>
            <form onSubmit={create} className="grid gap-5 p-5 sm:grid-cols-[1fr_0.8fr] sm:p-6">
              <div className="space-y-4">
                <label className="block space-y-1.5"><span className="text-xs font-bold text-txt">Gift-card brand</span>
                  <select required value={form.brandSlug} onChange={(event) => setForm({ ...form, brandSlug: event.target.value })} className={inputClass}>
                    {brands.map((brand) => <option key={brand.slug} value={brand.slug}>{brand.name} · {brand.category}</option>)}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5"><span className="text-xs font-bold text-txt">Card region</span><input required minLength={2} maxLength={20} value={form.region} onChange={(event) => setForm({ ...form, region: event.target.value })} placeholder="US, UK, Global" className={inputClass} /></label>
                  <label className="block space-y-1.5"><span className="text-xs font-bold text-txt">Quantity available</span><input type="number" min={editingOfferId ? "0" : "1"} max="10000" required value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} className={inputClass} /></label>
                  <label className="block space-y-1.5"><span className="text-xs font-bold text-txt">Card face value (USD)</span><input type="number" min="1" max="5000" step="0.01" required value={form.faceUsd} onChange={(event) => setForm({ ...form, faceUsd: event.target.value })} className={inputClass} /></label>
                  <label className="block space-y-1.5"><span className="text-xs font-bold text-txt">Your price (USD)</span><input type="number" min="1" max="5000" step="0.01" required value={form.priceUsd} onChange={(event) => setForm({ ...form, priceUsd: event.target.value })} className={inputClass} /></label>
                </div>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface-2/60 p-3">
                  <input type="checkbox" checked={form.isInstant} onChange={(event) => setForm({ ...form, isInstant: event.target.checked })} className="mt-0.5 accent-primary" />
                  <span><span className="block text-xs font-bold text-txt">Fast delivery target</span><span className="mt-0.5 block text-[11px] leading-relaxed text-muted">Only select this if you can promptly provide the actual code after a paid order.</span></span>
                </label>
              </div>
              <aside className="flex flex-col gap-3">
                <p className="text-xs font-extrabold text-txt">Buyer preview</p>
                <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
                  <div className="flex aspect-[1.8/1] flex-col justify-between p-3 text-white" style={{ background: `linear-gradient(135deg, ${selectedBrand?.color ?? "#f59e0b"}, color-mix(in srgb, ${selectedBrand?.color ?? "#f59e0b"}, black 38%))` }}>
                    <div className="flex justify-between"><span className="rounded-full bg-black/20 px-2.5 py-1 text-[10px] font-bold">{form.region || "REGION"} region</span>{form.isInstant && <span className="rounded-full bg-white/15 px-2 py-1 text-[10px] font-bold">Fast delivery</span>}</div>
                    <div className="flex items-end justify-between gap-2"><div><p className="text-sm font-extrabold">{selectedBrand?.name ?? "Brand"}</p><p className="text-xl font-black">${Number(form.faceUsd || 0).toFixed(2)} <span className="text-xs font-semibold text-white/70">value</span></p></div>{selectedBrand && <Image src={selectedBrand.imageUrl} alt="" width={100} height={56} className="h-11 w-20 rounded-lg object-cover" />}</div>
                  </div>
                  <div className="p-3"><p className="text-[10px] text-muted">Offer price</p><p className="text-xl font-extrabold text-txt">${Number(form.priceUsd || 0).toFixed(2)}</p></div>
                </div>
                <div className="rounded-xl border border-primary/15 bg-primary/5 p-3 text-[11px] leading-relaxed text-muted">
                  Each purchase reserves one unit. Deliver a valid code from the seller orders page; the order payment remains held until the buyer confirms.
                </div>
                <button type="submit" disabled={busy || brands.length === 0} className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover disabled:opacity-50 cursor-pointer">
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />} {editingOfferId ? "Save changes" : "Publish offer"}
                </button>
              </aside>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
