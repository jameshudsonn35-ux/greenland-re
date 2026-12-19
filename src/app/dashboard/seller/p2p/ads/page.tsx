"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Loader2, Pause, Pencil, Play, Plus, ShieldAlert, Trash2, X } from "lucide-react";
import clsx from "clsx";
import { PageHero } from "@/components/dashboard/page-hero";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/dashboard/empty-state";
import type { P2pAssetOption } from "@/lib/p2p-types";

interface Ad {
  id: string;
  side: "buy" | "sell";
  asset: string;
  network: string;
  fiatCurrency: "USD" | "NGN" | "EUR" | "GBP";
  pricePerUnit: number;
  minAmount: number;
  maxAmount: number;
  availableAmount: number;
  paymentMethod: string;
  paymentInstructions: string;
  receiveAddress: string | null;
  terms: string;
  status: string;
}

interface AdForm {
  side: "buy" | "sell";
  asset: string;
  fiatCurrency: "USD" | "NGN" | "EUR" | "GBP";
  network: string;
  pricePerUnit: string;
  minAmount: string;
  maxAmount: string;
  availableAmount: string;
  paymentMethod: string;
  paymentInstructions: string;
  receiveAddress: string;
  terms: string;
}

const initialForm: AdForm = {
  side: "sell",
  asset: "USDT",
  fiatCurrency: "USD",
  network: "TRC20",
  pricePerUnit: "1.01",
  minAmount: "50",
  maxAmount: "1000",
  availableAmount: "2000",
  paymentMethod: "Bank transfer",
  paymentInstructions: "",
  receiveAddress: "",
  terms: "Same-name transfers only. I release crypto after payment is verified.",
};

export default function SellerP2pAdsPage() {
  const { toast } = useToast();
  const [ads, setAds] = useState<Ad[]>([]);
  const [assets, setAssets] = useState<P2pAssetOption[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [canPost, setCanPost] = useState(false);
  const [form, setForm] = useState<AdForm>(initialForm);
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const selectedAsset = assets.find((asset) => asset.symbol === form.asset);
  const networkOptions = useMemo(
    () => assets.find((asset) => asset.symbol === form.asset)?.networks ?? [],
    [assets, form.asset]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/seller/p2p-ads")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load P2P offers.");
        if (!active) return;
        setAds(data.offers ?? []);
        const availableAssets: P2pAssetOption[] = data.assets ?? [];
        setAssets(availableAssets);
        setCanPost(Boolean(data.canPost));
        if (availableAssets.length > 0) {
          setForm((current) => {
            const asset =
              availableAssets.find((option) => option.symbol === current.asset) ?? availableAssets[0];
            const network =
              asset.networks.find((option) => option.code === current.network)?.code ??
              asset.networks[0]?.code ??
              "";
            return { ...current, asset: asset.symbol, network };
          });
        }
      })
      .catch((error: unknown) => {
        if (active) toast(error instanceof Error ? error.message : "Could not load P2P offers.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast]);

  const setField = <K extends keyof AdForm>(key: K, value: AdForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };
  const isNetworkValid = (asset: string, network: string) =>
    assets.some((option) => option.symbol === asset && option.networks.some((entry) => entry.code === network));
  const hasIncompleteOffers = ads.some(
    (ad) =>
      !isNetworkValid(ad.asset, ad.network) ||
      (ad.side === "sell"
        ? ad.paymentInstructions.trim().length < 5
        : !/^[A-Za-z0-9:_-]{10,128}$/.test(ad.receiveAddress?.trim() ?? ""))
  );

  const openNewAd = () => {
    setEditingAdId(null);
    const asset = assets.find((option) => option.symbol === initialForm.asset) ?? assets[0];
    setForm({
      ...initialForm,
      asset: asset?.symbol ?? "",
      network: asset?.networks[0]?.code ?? "",
    });
    setOpen(true);
  };

  const openEditAd = (ad: Ad) => {
    setEditingAdId(ad.id);
    setForm({
      side: ad.side,
      asset: ad.asset,
      fiatCurrency: ad.fiatCurrency,
      network: isNetworkValid(ad.asset, ad.network) ? ad.network : "",
      pricePerUnit: String(ad.pricePerUnit),
      minAmount: String(ad.minAmount),
      maxAmount: String(ad.maxAmount),
      availableAmount: String(ad.availableAmount),
      paymentMethod: ad.paymentMethod,
      paymentInstructions: ad.paymentInstructions,
      receiveAddress: ad.receiveAddress ?? "",
      terms: ad.terms,
    });
    setOpen(true);
  };

  const closeForm = () => {
    setOpen(false);
    setEditingAdId(null);
    setForm(initialForm);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...form,
        pricePerUnit: Number(form.pricePerUnit),
        minAmount: Number(form.minAmount),
        maxAmount: Number(form.maxAmount),
        availableAmount: Number(form.availableAmount),
      };
      const response = await fetch("/api/seller/p2p-ads", {
        method: editingAdId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingAdId ? { id: editingAdId, ...payload } : payload),
      });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Could not save the offer.", "error");
        return;
      }

      if (editingAdId) {
        setAds((previous) => previous.map((offer) => (offer.id === editingAdId ? data.offer : offer)));
        toast("P2P offer updated.", "success");
      } else {
        setAds((previous) => [data.offer, ...previous]);
        toast("P2P offer published.", "success");
      }
      closeForm();
    } catch {
      toast("Could not reach the P2P service. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (ad: Ad) => {
    const status = ad.status === "active" ? "paused" : "active";
    try {
      const response = await fetch("/api/seller/p2p-ads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ad.id, status }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Could not update this offer.", "error");
        return;
      }
      setAds((previous) => previous.map((offer) => (offer.id === ad.id ? { ...offer, status } : offer)));
      toast(`Offer ${status}.`, "success");
    } catch {
      toast("Could not reach the P2P service. Please try again.", "error");
    }
  };

  const remove = async (id: string) => {
    try {
      const response = await fetch(`/api/seller/p2p-ads?id=${id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        toast(data.error || "Could not remove this offer.", "error");
        return;
      }
      setAds((previous) => previous.filter((offer) => offer.id !== id));
      toast("Offer removed.", "info");
    } catch {
      toast("Could not reach the P2P service. Please try again.", "error");
    }
  };

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="P2P merchant"
        icon="arrow-left-right"
        title="P2P advertisements"
        description="Set your price, limits, payment method, and crypto network. Offer quantity is reserved when a trade opens."
        actions={
          <button
            type="button"
            onClick={openNewAd}
            disabled={!canPost || assets.length === 0}
            title={assets.length === 0 ? "No active crypto assets are configured." : undefined}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-xs font-extrabold text-primary-deep disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus className="size-4" /> Post P2P ad
          </button>
        }
      />

      {!canPost && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-xs text-warning-ink">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <p>A paid seller plan is required to publish, update, or reactivate P2P offers.</p>
          </div>
          <Link href="/dashboard/seller/plan" className="font-extrabold underline underline-offset-2">
            View seller plans
          </Link>
        </div>
      )}

      {!loading && assets.length === 0 && (
        <div className="rounded-2xl border border-warning/30 bg-warning-soft p-4 text-xs text-warning-ink">
          No active crypto assets and networks are configured yet. Activate a supported asset/network pair before creating offers.
        </div>
      )}

      {hasIncompleteOffers && (
        <div className="rounded-2xl border border-warning/30 bg-warning-soft p-4 text-xs leading-relaxed text-warning-ink">
          Some offers need a supported network and, depending on the offer side, payment instructions or a valid receiving address before buyers can trade. Edit each offer to add the missing details.
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        {loading ? (
          <div className="flex min-h-36 items-center justify-center text-muted">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : ads.length === 0 ? (
          <EmptyState
            variant="inline"
            title="No P2P ads posted yet"
            description="Create a complete offer with a supported network and payment instructions to start receiving trade requests."
            action={canPost && assets.length > 0 ? { label: "Create your first ad", onClick: openNewAd } : undefined}
          />
        ) : (
          <ul className="divide-y divide-line">
            {ads.map((ad) => (
              <li key={ad.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold uppercase text-txt">
                    {ad.side} {ad.asset} / {ad.fiatCurrency}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {ad.network || "Network needed"} · {ad.pricePerUnit.toLocaleString()} {ad.fiatCurrency} · Limits {ad.minAmount}–{ad.maxAmount} · {ad.paymentMethod}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    Available: {ad.availableAmount.toLocaleString(undefined, { maximumFractionDigits: 8 })} {ad.asset}
                  </p>
                  {(!isNetworkValid(ad.asset, ad.network) ||
                    (ad.side === "sell"
                      ? ad.paymentInstructions.trim().length < 5
                      : !/^[A-Za-z0-9:_-]{10,128}$/.test(ad.receiveAddress?.trim() ?? ""))) && (
                    <p className="mt-1 text-[10px] font-bold text-warning-ink">Visible on the board · update details to enable trading</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={clsx(
                      "rounded-full px-2.5 py-0.5 text-[10px] font-extrabold capitalize",
                      ad.status === "active" ? "bg-success-soft text-success-ink" : "bg-surface-2 text-muted"
                    )}
                  >
                    {ad.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditAd(ad)}
                    disabled={!canPost}
                    aria-label="Edit offer"
                    title={!canPost ? "A paid seller plan is required to edit offers." : undefined}
                    className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:text-txt disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggle(ad)}
                    aria-label={`${ad.status === "active" ? "Pause" : "Activate"} offer`}
                    className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:text-txt"
                  >
                    {ad.status === "active" ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(ad.id)}
                    aria-label="Remove offer"
                    className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="p2p-ad-title"
            onSubmit={save}
            className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl border border-line bg-surface p-5 shadow-lift sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-primary">Seller offer</p>
                <h2 id="p2p-ad-title" className="mt-1 text-lg font-extrabold text-txt">
                  {editingAdId ? "Update P2P ad" : "Create a P2P ad"}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Close offer form"
                className="grid size-9 place-items-center rounded-xl border border-line text-muted hover:text-txt"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="grid gap-1 text-[11px] font-bold text-muted">
                Offer side
                <select
                  value={form.side}
                  onChange={(event) => setField("side", event.target.value as AdForm["side"])}
                  className="h-10 rounded-xl border border-line bg-surface-2 px-2.5 text-xs font-bold text-txt"
                >
                  <option value="sell">Sell crypto</option>
                  <option value="buy">Buy crypto</option>
                </select>
              </label>
              <label className="grid gap-1 text-[11px] font-bold text-muted">
                <span className="flex items-center gap-1.5">
                  {selectedAsset && (
                    <Image src={selectedAsset.logoUrl} alt="" width={18} height={18} className="size-[18px]" />
                  )}
                  Asset
                </span>
                <select
                  value={form.asset}
                  onChange={(event) => {
                    const asset = assets.find((option) => option.symbol === event.target.value);
                    if (asset) {
                      setForm((current) => ({
                        ...current,
                        asset: asset.symbol,
                        network: asset.networks[0]?.code ?? "",
                      }));
                    }
                  }}
                  className="h-10 rounded-xl border border-line bg-surface-2 px-2.5 text-xs font-bold text-txt"
                >
                  {assets.map((asset) => (
                    <option key={asset.symbol} value={asset.symbol}>
                      {asset.name} ({asset.symbol})
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-[11px] font-bold text-muted">
                Network
                <select
                  value={form.network}
                  required
                  onChange={(event) => setField("network", event.target.value)}
                  className="h-10 rounded-xl border border-line bg-surface-2 px-2.5 text-xs font-bold text-txt"
                >
                  <option value="">Select a network</option>
                  {networkOptions.map((network) => (
                    <option key={network.code} value={network.code}>
                      {network.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="grid gap-1 text-[11px] font-bold text-muted">
                Fiat currency
                <select
                  value={form.fiatCurrency}
                  onChange={(event) => setField("fiatCurrency", event.target.value as AdForm["fiatCurrency"])}
                  className="h-10 rounded-xl border border-line bg-surface-2 px-2.5 text-xs font-bold text-txt"
                >
                  {["USD", "NGN", "EUR", "GBP"].map((currency) => <option key={currency}>{currency}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-[11px] font-bold text-muted">
                Price per {form.asset}
                <input
                  type="number"
                  required
                  min="0.00000001"
                  step="any"
                  value={form.pricePerUnit}
                  onChange={(event) => setField("pricePerUnit", event.target.value)}
                  className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt"
                />
              </label>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <label className="grid gap-1 text-[11px] font-bold text-muted">
                Available crypto
                <input
                  type="number"
                  required
                  min="0.00000001"
                  step="any"
                  value={form.availableAmount}
                  onChange={(event) => setField("availableAmount", event.target.value)}
                  className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt"
                />
              </label>
              <label className="grid gap-1 text-[11px] font-bold text-muted">
                Minimum fiat
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={form.minAmount}
                  onChange={(event) => setField("minAmount", event.target.value)}
                  className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt"
                />
              </label>
              <label className="grid gap-1 text-[11px] font-bold text-muted">
                Maximum fiat
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={form.maxAmount}
                  onChange={(event) => setField("maxAmount", event.target.value)}
                  className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt"
                />
              </label>
            </div>

            <label className="grid gap-1.5 text-[11px] font-bold text-muted">
              Payment method
              <input
                required
                minLength={2}
                maxLength={60}
                value={form.paymentMethod}
                onChange={(event) => setField("paymentMethod", event.target.value)}
                placeholder="Bank transfer, Wise, ..."
                className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-xs text-txt"
              />
            </label>

            {form.side === "sell" ? (
              <label className="grid gap-1.5 text-[11px] font-bold text-muted">
                Payment instructions shown to the buyer after the order opens
                <textarea
                  required
                  minLength={5}
                  maxLength={500}
                  rows={3}
                  value={form.paymentInstructions}
                  onChange={(event) => setField("paymentInstructions", event.target.value)}
                  placeholder="Account holder name, bank, and payment reference details"
                  className="rounded-xl border border-line bg-surface-2 p-3 text-xs text-txt"
                />
                <span className="font-normal text-muted">Never include account passwords, card PINs, or one-time codes.</span>
              </label>
            ) : (
              <label className="grid gap-1.5 text-[11px] font-bold text-muted">
                Your receiving wallet address
                <input
                  required
                  minLength={10}
                  maxLength={128}
                  pattern="[A-Za-z0-9:_-]{10,128}"
                  value={form.receiveAddress}
                  onChange={(event) => setField("receiveAddress", event.target.value)}
                  placeholder="The seller will see this after the order opens"
                  className="h-10 rounded-xl border border-line bg-surface-2 px-3 font-mono text-xs text-txt"
                />
              </label>
            )}

            <label className="grid gap-1.5 text-[11px] font-bold text-muted">
              Offer terms
              <textarea
                required
                minLength={5}
                maxLength={400}
                rows={2}
                value={form.terms}
                onChange={(event) => setField("terms", event.target.value)}
                className="rounded-xl border border-line bg-surface-2 p-3 text-xs text-txt"
              />
            </label>

            <button
              type="submit"
              disabled={busy || !canPost || assets.length === 0 || networkOptions.length === 0}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-xs font-extrabold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : editingAdId ? "Save changes" : "Publish offer"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
