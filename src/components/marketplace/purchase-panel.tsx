"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Minus, Plus, ShieldCheck, ShoppingBag, Wallet } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/components/ui/toast";

interface PurchasePanelProps {
  listingId: string;
  listingSlug: string;
  priceCents: number;
  compareAtCents: number | null;
  unitLabel: string;
  stock: number | null;
  minQuantity: number;
  maxQuantity: number | null;
  deliveryEstimate: string;
  isOwner: boolean;
  purchaseDisabledReason?: string;
  user: {
    balanceCents: number;
    currency: string;
  } | null;
}

export function PurchasePanel({
  listingId,
  listingSlug,
  priceCents,
  compareAtCents,
  unitLabel,
  stock,
  minQuantity,
  maxQuantity,
  deliveryEstimate,
  isOwner,
  purchaseDisabledReason,
  user,
}: PurchasePanelProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [quantity, setQuantity] = useState(minQuantity);
  const [buyerNote, setBuyerNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const currency = user?.currency ?? "USD";
  const maxQty = Math.min(stock ?? 100, maxQuantity ?? 100, 100);
  const soldOut = stock !== null && stock <= 0;
  const unavailable = soldOut || maxQty < minQuantity;
  const totalCents = priceCents * quantity;
  const canAfford = user ? user.balanceCents >= totalCents : false;

  const handleBuy = async () => {
    setError("");
    if (!user) {
      router.push(`/login?next=/marketplace/${listingSlug}`);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId, quantity, buyerNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not place order.");
        return;
      }
      toast(`Order #${data.order.orderNumber} placed!`, "success");
      router.push(
        typeof data.order.projectReference === "string"
          ? `/dashboard/websites/projects/${data.order.projectReference}`
          : `/dashboard/orders/${data.order.id}`,
      );
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6 lg:sticky lg:top-24">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <p className="text-3xl font-extrabold tracking-tight text-txt tabular-nums">
            {formatMoney(priceCents, currency)}
            {unitLabel && <span className="ml-1 text-sm font-semibold text-muted">{unitLabel}</span>}
          </p>
          {compareAtCents && compareAtCents > priceCents && (
            <p className="mt-0.5 text-xs font-medium text-muted line-through tabular-nums">
              {formatMoney(compareAtCents, currency)}
            </p>
          )}
        </div>
        <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold text-muted">
          {stock === null ? "In stock" : stock > 0 ? `${stock} left` : "Sold out"}
        </span>
      </div>

      <div className="mt-5 space-y-3 border-t border-line pt-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-muted">Quantity</span>
          <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface-2 p-1">
            <button
              type="button"
              disabled={quantity <= minQuantity}
              onClick={() => setQuantity((q) => Math.max(minQuantity, q - 1))}
              className="grid size-7 place-items-center rounded-lg text-txt transition hover:bg-surface disabled:opacity-40 cursor-pointer"
              aria-label="Decrease quantity"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="w-8 text-center text-sm font-extrabold tabular-nums">{quantity}</span>
            <button
              type="button"
              disabled={quantity >= maxQty || unavailable}
              onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              className="grid size-7 place-items-center rounded-lg text-txt transition hover:bg-surface disabled:opacity-40 cursor-pointer"
              aria-label="Increase quantity"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="grid gap-1.5">
          <label htmlFor="buyer-note" className="text-xs font-bold text-txt">
            Order note / target (optional)
          </label>
          <textarea
            id="buyer-note"
            rows={2}
            maxLength={500}
            value={buyerNote}
            onChange={(e) => setBuyerNote(e.target.value)}
            placeholder="Describe the service you need, such as a target profile or project..."
            className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs font-medium text-txt focus:border-primary focus:bg-surface focus:outline-none"
          />
          <p className="text-[11px] leading-relaxed text-muted">
            Don’t include passwords, recovery codes, or other account credentials.
          </p>
        </div>

        <div className="space-y-1.5 rounded-2xl bg-surface-2 p-3.5 text-xs">
          <div className="flex justify-between text-muted">
            <span>Delivery</span>
            <span className="font-bold text-txt">{deliveryEstimate}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>Buyer protection fee</span>
            <span className="font-bold text-success-ink">Free</span>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-sm font-extrabold text-txt">
            <span>Total</span>
            <span className="tabular-nums">{formatMoney(totalCents, currency)}</span>
          </div>
        </div>

        {user && (
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="size-3.5 text-primary" />
              Wallet balance
            </span>
            <span className="font-bold text-txt tabular-nums">
              {formatMoney(user.balanceCents, currency)}
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-semibold text-danger-ink">
            {error}
          </div>
        )}

        {isOwner ? (
          <Link
            href="/dashboard/seller"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line bg-surface-2 text-sm font-bold text-txt"
          >
            Manage your listing
          </Link>
        ) : purchaseDisabledReason ? (
          <div role="status" className="rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-xs font-semibold text-warning-ink">
            {purchaseDisabledReason}
          </div>
        ) : unavailable ? (
          <button
            type="button"
            disabled
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-surface-2 text-sm font-bold text-muted"
          >
            Unavailable
          </button>
        ) : user && !canAfford ? (
          <Link
            href="/dashboard/wallet"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-warning text-sm font-bold text-white transition hover:brightness-95"
          >
            <Wallet className="size-4" />
            Top up wallet to buy
          </Link>
        ) : (
          <button
            type="button"
            disabled={loading}
            onClick={handleBuy}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                <ShoppingBag className="size-4" />
                {user ? "Pay with wallet" : "Sign in to buy"}
              </>
            )}
          </button>
        )}
      </div>

      <div className="mt-5 space-y-2 border-t border-line pt-4 text-xs text-muted">
        <p className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>Your payment is held in escrow and only released when you confirm delivery.</span>
        </p>
        <p className="flex items-start gap-2">
          <Lock className="mt-0.5 size-4 shrink-0 text-info" />
          <span>Every order opens a private chat room linked directly to dispute support.</span>
        </p>
      </div>
    </aside>
  );
}
