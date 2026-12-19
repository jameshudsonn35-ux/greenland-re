import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ArrowRight, ArrowUpRight, Store, Wallet } from "lucide-react";
import { db } from "@/db";
import { listings, orders } from "@/db/schema";
import { getCurrentUser, isSellerUser } from "@/lib/auth";
import { formatDate, formatMoney } from "@/lib/format";
import { DynamicIcon } from "@/components/ui/icon";
import { EmptyState } from "@/components/dashboard/empty-state";

export const dynamic = "force-dynamic";

const BUSINESS_TOOLS = [
  { href: "/dashboard/seller/products", label: "Products and services", desc: "Create and manage your listings.", icon: "shopping-bag" },
  { href: "/dashboard/seller/orders", label: "Customer orders", desc: "Review orders and fulfillment.", icon: "package-check" },
  { href: "/dashboard/seller/conversations", label: "Customer messages", desc: "Keep conversations moving.", icon: "messages-square" },
  { href: "/dashboard/seller/reviews", label: "Customer reviews", desc: "Read feedback and ratings.", icon: "star" },
  { href: "/dashboard/seller/analytics", label: "Business analytics", desc: "Track storefront performance.", icon: "chart-no-axes-combined" },
  { href: "/dashboard/seller/stories", label: "Stories & promotions", desc: "Share updates and promos.", icon: "megaphone" },
  { href: "/dashboard/seller/wallet", label: "Business wallet", desc: "Earnings, holds and settlements.", icon: "wallet" },
  { href: "/dashboard/seller/profile", label: "Store profile", desc: "Preview and edit your store.", icon: "store" },
];

const OTHER_CHANNELS = [
  { href: "/dashboard/seller/p2p/orders", label: "P2P order desk", desc: "Manage your P2P trades.", icon: "arrow-left-right" },
  { href: "/dashboard/seller/p2p/ads", label: "P2P advertisements", desc: "Manage active P2P offers.", icon: "tag" },
  { href: "/dashboard/seller/gift-cards/offers", label: "Gift card offers", desc: "Manage gift-card offers.", icon: "gift" },
  { href: "/dashboard/seller/gift-cards/orders", label: "Gift-card orders", desc: "Deliver cards & track buyers.", icon: "gift" },
];

export default async function SellerDashboardPage() {
  const user = (await getCurrentUser())!;
  if (!isSellerUser(user)) redirect("/dashboard/seller/onboarding");

  const [myListings, recentOrders] = await Promise.all([
    db.select().from(listings).where(eq(listings.sellerId, user.id)),
    db.select().from(orders).where(eq(orders.sellerId, user.id)).orderBy(desc(orders.createdAt)).limit(5),
  ]);

  const activeCount = myListings.filter((l) => l.status === "active").length;

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="bg-glow pointer-events-none absolute inset-0" />
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-stretch">
          <div className="flex flex-col justify-center">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-primary">
              <Store className="size-3.5" /> Business workspace · {user.sellerPlan}
            </span>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">
              Welcome back, {user.name.split(" ")[0]}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-muted sm:text-base">
              Manage <b className="text-txt">{user.storeName ?? "your store"}</b>, follow customer orders, and keep your business moving.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/dashboard/seller/products/create" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover">
                + New product
              </Link>
              {user.storeSlug && (
                <Link href={`/store/${user.storeSlug}`} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-4 text-xs font-extrabold text-txt hover:border-primary">
                  View storefront <ArrowUpRight className="size-3.5" />
                </Link>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
            <div className="flex items-center justify-between text-xs text-emerald-200/80">
              <span className="font-extrabold uppercase tracking-wider">Available earnings</span>
              <Wallet className="size-4 text-emerald-300" />
            </div>
            <p className="my-3 text-3xl font-extrabold tabular-nums">{formatMoney(user.wallet.balanceCents, user.preferredCurrency)}</p>
            <p className="text-[11px] text-white/70 tabular-nums">
              Pending escrow: {formatMoney(user.wallet.pendingCents, user.preferredCurrency)} · {activeCount} active listings
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link href="/dashboard/seller/payouts" className="inline-flex h-9 items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-white">Request payout</Link>
              <Link href="/dashboard/seller/wallet" className="inline-flex h-9 items-center justify-center rounded-xl bg-white/10 text-xs font-extrabold text-white">Earnings</Link>
            </div>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-base font-extrabold text-txt">Business tools</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BUSINESS_TOOLS.map((t) => (
            <Link key={t.href} href={t.href} className="group rounded-2xl border border-line bg-surface p-4 shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40">
              <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary-ink transition group-hover:scale-105">
                <DynamicIcon name={t.icon} className="size-4.5" />
              </span>
              <h3 className="mt-3 text-sm font-extrabold text-txt group-hover:text-primary">{t.label}</h3>
              <p className="mt-0.5 text-xs text-muted">{t.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-base font-extrabold text-txt">Other selling channels</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {OTHER_CHANNELS.map((c) => (
            <Link key={c.href} href={c.href} className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-soft transition hover:border-primary/40">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-primary">
                <DynamicIcon name={c.icon} className="size-4.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-txt group-hover:text-primary">{c.label}</p>
                <p className="truncate text-[11px] text-muted">{c.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-sm font-extrabold text-txt">Recent customer orders</h2>
          <Link href="/dashboard/seller/orders" className="inline-flex items-center gap-1 text-xs font-extrabold text-primary hover:underline">
            View all <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {recentOrders.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Store}
            title="No customer orders yet"
            description="Orders placed on your listings will appear here."
            action={{ href: "/dashboard/seller/products", label: "View your listings" }}
          />
        ) : (
          <ul className="divide-y divide-line">
            {recentOrders.map((o) => (
              <li key={o.id}>
                <Link href={`/dashboard/orders/${o.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-2/70">
                  <div>
                    <p className="text-sm font-extrabold text-txt">{o.listingTitle}</p>
                    <p className="text-xs text-muted">#{o.orderNumber} · {formatDate(o.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[10px] font-extrabold capitalize text-txt">
                      {o.status === "paid" ? "Needs delivery" : o.status}
                    </span>
                    <span className="text-sm font-extrabold text-txt tabular-nums">{formatMoney(o.totalCents, user.preferredCurrency)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
