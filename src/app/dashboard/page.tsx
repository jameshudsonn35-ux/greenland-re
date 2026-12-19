import Link from "next/link";
import Image from "next/image";
import { and, asc, desc, eq, gt, isNull, lte, or, sql } from "drizzle-orm";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CircleCheck,
  PackageCheck,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Wallet,
} from "lucide-react";
import { db } from "@/db";
import { announcements, listings, orders, reviews, sellerStories, users } from "@/db/schema";
import { getCurrentUser, getInitials } from "@/lib/auth";
import { formatMoney, formatRelativeTime } from "@/lib/format";
import { AnnouncementCard } from "@/components/dashboard/announcement-card";
import { SectionHead } from "@/components/dashboard/section-head";
import { StoryViewer } from "@/components/dashboard/story-viewer";
import { ListingCard } from "@/components/marketplace/listing-card";
import { Avatar } from "@/components/ui/avatar";
import { queryRecommendations } from "@/lib/queries";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-info-soft text-info-ink",
  delivered: "bg-warning-soft text-warning-ink",
  completed: "bg-success-soft text-success-ink",
  disputed: "bg-danger-soft text-danger-ink",
  refunded: "bg-surface-2 text-muted",
};

const QUICK_ACTIONS = [
  { label: "Marketplace", href: "/marketplace", image: "/images/service/bookmark.png" },
  { label: "Gift cards", href: "/dashboard/gift-cards", image: "/images/service/gift-card.png" },
  { label: "Get a number", href: "/dashboard/numbers", image: "/images/service/number.png" },
  { label: "Airtime & data", href: "/dashboard/top-ups", image: "/images/service/internet.png" },
  { label: "Social boost", href: "/dashboard/boost", image: "/images/service/rocket.png" },
  { label: "P2P crypto", href: "/dashboard/domains", image: "/images/service/p2p-exchange.png" },
];

export default async function DashboardPage() {
  const user = (await getCurrentUser())!;
  const firstName = user.name.split(" ")[0];
  const now = new Date();
  const audience = user.role === "seller" ? "sellers" : "customers";

  const [recentOrders, topMerchants, rawStories, activeAnnouncement, recommendations] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(eq(orders.buyerId, user.id))
      .orderBy(desc(orders.createdAt))
      .limit(5),
    db
      .select({
        merchant: users,
        reviewCount: sql<number>`count(${reviews.id})::int`,
        averageRating: sql<number>`coalesce(avg(${reviews.rating}), ${users.sellerRating})::real`,
      })
      .from(users)
      .leftJoin(listings, eq(listings.sellerId, users.id))
      .leftJoin(reviews, eq(reviews.listingId, listings.id))
      .where(or(eq(users.role, "seller"), eq(users.role, "admin")))
      .groupBy(users.id)
      .orderBy(
        desc(sql<number>`coalesce(avg(${reviews.rating}), ${users.sellerRating})`),
        desc(sql<number>`count(${reviews.id})`),
        desc(users.sellerSalesCount)
      )
      .limit(4),
    db
      .select({
        story: sellerStories,
        sellerName: users.storeName,
        userName: users.name,
      })
      .from(sellerStories)
      .innerJoin(users, eq(sellerStories.sellerId, users.id))
      .orderBy(desc(sellerStories.createdAt))
      .limit(8),
    db
      .select({
        id: announcements.id,
        title: announcements.title,
        body: announcements.body,
        type: announcements.type,
        ctaLabel: announcements.ctaLabel,
        ctaUrl: announcements.ctaUrl,
        isDismissible: announcements.isDismissible,
        updatedAt: announcements.updatedAt,
      })
      .from(announcements)
      .where(
        and(
          eq(announcements.isActive, true),
          or(isNull(announcements.startsAt), lte(announcements.startsAt, now)),
          or(isNull(announcements.endsAt), gt(announcements.endsAt, now)),
          or(eq(announcements.audience, "all"), eq(announcements.audience, audience))
        )
      )
      .orderBy(asc(announcements.sortOrder), desc(announcements.updatedAt))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    queryRecommendations(user.id),
  ]);

  const stories = rawStories.map((r) => {
    const name = r.sellerName ?? r.userName;
    return {
      id: r.story.id,
      title: r.story.title,
      caption: r.story.caption,
      imageUrl: r.story.imageUrl,
      tone: r.story.tone,
      ctaLabel: r.story.ctaLabel,
      ctaUrl: r.story.ctaUrl,
      sellerName: name,
      sellerInitials: getInitials(name),
    };
  });

  return (
    <div className="space-y-8">
      {/* Welcome hero + wallet summary */}
      <section className="relative isolate overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="bg-glow pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full bg-primary/10 blur-3xl" />

        <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-stretch lg:gap-10 lg:p-8">
          <div className="flex min-w-0 flex-col justify-center">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-primary-ink">
              <Sparkles className="size-3.5" />
              Your Greenland dashboard
            </span>
            <h1 className="mt-4 text-balance text-2xl font-extrabold leading-tight tracking-tight text-txt sm:text-3xl lg:text-[2rem]">
              Welcome back, {firstName}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
              Pick up where you left off, follow your orders and discover services from verified sellers on Greenland.
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-2xl bg-brand-dark p-5 text-white shadow-lg">
            <div className="flex items-center justify-between text-xs text-white/75">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <Wallet className="size-3.5" /> Available balance
              </span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-extrabold">
                {user.preferredCurrency}
              </span>
            </div>
            <p className="my-3 text-3xl font-extrabold tracking-tight tabular-nums">
              {formatMoney(user.wallet.balanceCents, user.preferredCurrency)}
            </p>
            {user.wallet.pendingCents > 0 && (
              <p className="mb-3 text-[11px] text-white/75 tabular-nums">
                + {formatMoney(user.wallet.pendingCents, user.preferredCurrency)} in pending escrow
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/dashboard/wallet/deposits"
                className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-white text-xs font-extrabold text-primary-deep transition hover:bg-white/90"
              >
                <Plus className="size-3.5" /> Deposit
              </Link>
              <Link
                href="/dashboard/wallet"
                className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-white/25 bg-white/10 text-xs font-extrabold text-white transition hover:bg-white/20"
              >
                Ledger <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <AnnouncementCard
        announcement={
          activeAnnouncement
            ? { ...activeAnnouncement, updatedAt: activeAnnouncement.updatedAt.getTime() }
            : null
        }
      />

      {/* Quick actions */}
      <section aria-labelledby="quick-actions-title">
        <SectionHead
          id="quick-actions-title"
          title="Quick actions"
          subtitle="The services and account tools you may need first."
        />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {QUICK_ACTIONS.map((a) => {
            return (
              <Link
                key={a.label}
                href={a.href}
                className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-line bg-surface px-2 py-4 text-center transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-soft"
              >
                <span className="grid size-11 place-items-center rounded-2xl bg-surface-2 transition-transform group-hover:scale-110">
                  <Image
                    src={a.image}
                    alt=""
                    width={28}
                    height={28}
                    className="size-7 object-contain"
                  />
                </span>
                <span className="truncate text-[11px] font-bold text-txt group-hover:text-primary sm:text-xs">
                  {a.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Seller stories */}
      <StoryViewer stories={stories} />

      {/* Recent orders + top merchants */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3 xl:gap-8">
        <section className="min-w-0 xl:col-span-2" aria-labelledby="recent-orders-title">
          <SectionHead
            id="recent-orders-title"
            title="Recent orders"
            subtitle="A quick look at your latest purchases."
            href="/dashboard/orders"
            link="View all"
          />

          {recentOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface px-4 py-10 text-center sm:px-6 sm:py-12">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-ink">
                <ShoppingBag className="size-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-bold text-txt">No orders yet</p>
              <p className="mb-4 mt-1 text-xs text-muted">Your first purchase will appear here.</p>
              <Link
                href="/marketplace"
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                Start shopping
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
              {recentOrders.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/dashboard/orders/${order.id}`}
                    className="group flex min-w-0 items-center gap-3.5 px-4 py-3.5 transition hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 sm:px-5"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink">
                      <PackageCheck className="size-5" aria-hidden="true" />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold text-txt group-hover:text-primary-ink">
                        {order.listingTitle}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted">
                        Order #{order.orderNumber} · {order.quantity} {order.quantity === 1 ? "item" : "items"}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted">
                        {formatRelativeTime(order.createdAt, now)}
                      </span>
                    </span>

                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-extrabold tabular-nums text-txt">
                        {formatMoney(order.totalCents, user.preferredCurrency)}
                      </span>
                      <span className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${STATUS_STYLE[order.status] ?? "bg-surface-2 text-muted"}`}>
                        {order.status === "paid" ? "Awaiting seller" : order.status}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="top-merchants-title">
          <SectionHead
            id="top-merchants-title"
            title="Top merchants"
            subtitle="Highest rated sellers"
            href="/marketplace"
            link="Explore"
          />
          {topMerchants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface px-4 py-10 text-center">
              <p className="text-xs leading-relaxed text-muted">The merchant leaderboard appears once stores are live.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
              {topMerchants.map(({ merchant, reviewCount, averageRating }) => {
                const name = merchant.storeName ?? merchant.name;
                return (
                  <li key={merchant.id}>
                    <Link
                      href={merchant.storeSlug ? `/store/${merchant.storeSlug}` : "/marketplace"}
                      className="group flex min-w-0 items-center gap-3 px-4 py-3.5 transition hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40"
                    >
                      <Avatar name={name} avatarPicture={merchant.avatarPicture} avatarColor={merchant.avatarColor} size="md" className="rounded-xl" />

                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-txt group-hover:text-primary-ink">{name}</span>
                          {merchant.isVerified && <BadgeCheck className="size-3.5 shrink-0 text-primary" aria-label="Verified merchant" />}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted">{merchant.storeName ?? "Greenland store"}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted">
                          {merchant.country || "Greenland"} · {merchant.sellerSalesCount.toLocaleString()} {merchant.sellerSalesCount === 1 ? "sale" : "sales"}
                        </span>
                      </span>

                      <span className="shrink-0 text-right">
                        {reviewCount > 0 ? (
                          <>
                            <span className="inline-flex items-center gap-1 text-sm font-bold text-txt">
                              <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                              {averageRating.toFixed(1)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-muted">
                              {reviewCount} {reviewCount === 1 ? "review" : "reviews"}
                            </span>
                          </>
                        ) : (
                          <span className="text-xs font-semibold text-muted">New store</span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {recommendations.length > 0 && (
        <section aria-labelledby="recommendations-title">
          <SectionHead
            id="recommendations-title"
            title="Popular marketplace picks"
            subtitle="Selected from categories and sellers connected to your orders and saved listings."
            href="/marketplace"
            link="Visit marketplace"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {recommendations.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                currency={user.preferredCurrency}
              />
            ))}
          </div>
        </section>
      )}

      {user.role !== "seller" && (
        <section
          className="relative isolate overflow-hidden rounded-3xl bg-primary-deep bg-brand-dark p-5 text-white shadow-lift sm:p-8"
          aria-labelledby="merchant-cta-title"
        >
          <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full border border-white/10" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-6 -top-10 size-44 rounded-full border border-white/10" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 size-56 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />

          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/90">
                <Store className="size-3.5" aria-hidden="true" />
                Merchant program
              </span>

              <h2 id="merchant-cta-title" className="mt-3 text-balance text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">
                Turn your digital skills into a Greenland store
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">
                Reach buyers, manage orders and grow your business with a dedicated merchant workspace.
              </p>

              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-white/85">
                {["Public storefront", "Order management", "Seller tools"].map((benefit) => (
                  <li key={benefit} className="inline-flex items-center gap-1.5">
                    <CircleCheck className="size-4 text-white" aria-hidden="true" />
                    {benefit}
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/dashboard/seller/onboarding"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-extrabold text-primary-deep transition hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              Become a merchant
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
