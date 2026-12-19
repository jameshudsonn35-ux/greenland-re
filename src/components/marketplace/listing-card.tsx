"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Clock, Heart, Star, Zap } from "lucide-react";
import clsx from "clsx";
import { formatMoney, getDiscountPercent } from "@/lib/format";
import { useToast } from "@/components/ui/toast";
import { Avatar } from "@/components/ui/avatar";

export interface ListingCardData {
  id: string;
  slug: string;
  title: string;
  summary?: string;
  category: string;
  categoryLabel: string;
  priceCents: number;
  compareAtCents: number | null;
  unitLabel: string;
  imageUrl: string;
  badge: string | null;
  isInstant: boolean;
  deliveryEstimate: string;
  stock: number | null;
  salesCount: number;
  rating: number;
  reviewCount: number;
  highlights?: string[];
  isFeatured?: boolean;
  sellerName: string;
  sellerAvatarPicture?: string | null;
  sellerAvatarColor?: string;
  sellerSlug: string | null;
  sellerVerified: boolean;
  isFavorited?: boolean;
}

export function ListingCard({
  listing,
  currency = "USD",
  onUnfavorite,
}: {
  listing: ListingCardData;
  currency?: string;
  onUnfavorite?: (id: string) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [favorited, setFavorited] = useState(Boolean(listing.isFavorited));
  const [busy, setBusy] = useState(false);

  const discount = getDiscountPercent(listing.priceCents, listing.compareAtCents);
  const soldOut = listing.stock !== null && listing.stock <= 0;
  const sellerShortName = listing.sellerName.trim().split(/\s+/).slice(0, 2).join(" ");

  const toggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: listing.id }),
      });
      if (res.status === 401) {
        toast("Sign in to save listings.", "info");
        router.push(`/login?next=/marketplace/${listing.slug}`);
        return;
      }
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setFavorited(data.favorited);
      if (!data.favorited && onUnfavorite) {
        onUnfavorite(listing.id);
      }
      toast(data.favorited ? "Saved to your list" : "Removed from saved", "success");
    } catch {
      toast("Could not update saved item", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-soft transition duration-300 hover:-translate-y-1 hover:border-primary/60 hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
        <img
          src={listing.imageUrl}
          alt={listing.title}
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {listing.badge && (
            <span className="rounded-full bg-primary px-2.5 py-1 text-[0.65rem] font-extrabold text-primary-foreground shadow-sm">
              {listing.badge}
            </span>
          )}
          {listing.isInstant && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface/90 px-2.5 py-1 text-[0.65rem] font-extrabold text-success-ink backdrop-blur-sm">
              <Zap className="size-3 fill-current" /> Instant
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={toggleFavorite}
          aria-label={favorited ? "Remove from saved" : "Save listing"}
          className={clsx(
            "absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full border backdrop-blur-sm transition cursor-pointer",
            favorited
              ? "border-rose-300 bg-rose-500 text-white"
              : "border-white/30 bg-black/30 text-white hover:bg-black/55"
          )}
        >
          <Heart className={clsx("size-3.5", favorited && "fill-current")} />
        </button>

        {discount && (
          <span className="absolute bottom-3 right-3 rounded-full bg-danger px-2.5 py-1 text-[0.65rem] font-extrabold text-white shadow-sm">
            −{discount}%
          </span>
        )}

        {soldOut && (
          <div className="absolute inset-0 grid place-items-center bg-background/70 backdrop-blur-sm">
            <span className="rounded-full bg-surface px-4 py-1.5 text-xs font-extrabold text-txt">
              Sold out
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <span className="w-fit rounded-full bg-surface-2 px-2.5 py-0.5 text-[0.7rem] font-bold text-muted">
          {listing.categoryLabel}
        </span>

        <h3 className="line-clamp-2 text-sm font-extrabold leading-snug text-txt">
          <Link
            href={`/marketplace/${listing.slug}`}
            className="after:absolute after:inset-0 hover:text-primary-ink"
          >
            {listing.title}
          </Link>
        </h3>

        <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
          <Avatar
            name={listing.sellerName}
            avatarPicture={listing.sellerAvatarPicture}
            avatarColor={listing.sellerAvatarColor}
            size="xs"
          />
          <span className="truncate">{sellerShortName}</span>
          {listing.sellerVerified && (
            <BadgeCheck className="size-3.5 shrink-0 text-primary" aria-label="Verified seller" />
          )}
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.7rem] text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" /> {listing.deliveryEstimate}
          </span>
          {listing.stock !== null && listing.stock > 0 && listing.stock <= 5 && (
            <span className="font-bold text-warning-ink">Only {listing.stock} left</span>
          )}
          {listing.salesCount > 0 && (
            <span>{listing.salesCount.toLocaleString("en-US")} sold</span>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
          <div>
            {listing.reviewCount > 0 && (
              <div className="mb-1 flex items-center gap-1 text-[0.7rem] text-muted">
                <Star className="size-3 fill-amber-400 text-amber-400" />
                <span className="font-bold text-txt">{listing.rating.toFixed(1)}</span>
                <span>({listing.reviewCount})</span>
              </div>
            )}
            <p className="text-lg font-extrabold leading-none text-txt tabular-nums">
              {formatMoney(listing.priceCents, currency)}
              {listing.unitLabel && (
                <span className="ml-1 text-xs font-semibold text-muted">{listing.unitLabel}</span>
              )}
            </p>
            {listing.compareAtCents && listing.compareAtCents > listing.priceCents && (
              <p className="mt-1 text-xs text-muted line-through tabular-nums">
                {formatMoney(listing.compareAtCents, currency)}
              </p>
            )}
          </div>
          <Link
            href={`/marketplace/${listing.slug}`}
            className="relative z-10 rounded-xl bg-primary-soft px-3.5 py-2 text-xs font-extrabold text-primary-ink transition hover:bg-primary hover:text-primary-foreground"
          >
            View
          </Link>
        </div>
      </div>
    </article>
  );
}
