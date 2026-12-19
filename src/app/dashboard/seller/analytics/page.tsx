import { desc, eq } from "drizzle-orm";
import { BadgeCheck, PackageCheck, Star, Store, Wallet } from "lucide-react";
import { db } from "@/db";
import { listings, orders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { PageHero } from "@/components/dashboard/page-hero";
import { EmptyState } from "@/components/dashboard/empty-state";

export const dynamic = "force-dynamic";

const BARS = [
  { day: "Mon", pct: 42 },
  { day: "Tue", pct: 64 },
  { day: "Wed", pct: 51 },
  { day: "Thu", pct: 78 },
  { day: "Fri", pct: 92 },
  { day: "Sat", pct: 69 },
  { day: "Sun", pct: 85 },
];

export default async function SellerAnalyticsPage() {
  const user = (await getCurrentUser())!;
  const [myListings, myOrders] = await Promise.all([
    db.select().from(listings).where(eq(listings.sellerId, user.id)).orderBy(desc(listings.salesCount)),
    db.select().from(orders).where(eq(orders.sellerId, user.id)),
  ]);

  const completed = myOrders.filter((o) => o.status === "completed");
  const net = completed.reduce((s, o) => s + (o.totalCents - o.feeCents), 0);

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="Business workspace"
        icon="chart-no-axes-combined"
        title="Business analytics"
        description="Follow completed marketplace sales, order activity, listing reach and customer feedback across your storefront."
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { icon: Wallet, label: "Net earnings", value: formatMoney(net + user.wallet.balanceCents, user.preferredCurrency), sub: "Completed + available", tone: "bg-success-soft text-success-ink" },
          { icon: PackageCheck, label: "Total orders", value: String(myOrders.length), sub: `${completed.length} completed`, tone: "bg-primary-soft text-primary" },
          { icon: BadgeCheck, label: "Lifetime sales", value: user.sellerSalesCount.toLocaleString(), sub: `${myListings.length} active listings`, tone: "bg-info-soft text-info-ink" },
          { icon: Star, label: "Seller rating", value: `${user.sellerRating.toFixed(1)} ★`, sub: "Verified buyer feedback", tone: "bg-warning-soft text-warning-ink" },
        ].map((k) => (
          <article key={k.label} className="rounded-2xl border border-line bg-surface p-4 shadow-soft">
            <span className={`grid size-10 place-items-center rounded-xl ${k.tone}`}><k.icon className="size-5" /></span>
            <p className="mt-4 text-[10px] font-extrabold uppercase tracking-wider text-muted">{k.label}</p>
            <p className="mt-1 text-2xl font-extrabold text-txt tabular-nums">{k.value}</p>
            <p className="mt-1 text-xs text-muted">{k.sub}</p>
          </article>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <h2 className="text-sm font-extrabold text-txt">7-day sales velocity (illustrative)</h2>
          <div className="mt-6 flex h-48 items-end gap-3">
            {BARS.map((b) => (
              <div key={b.day} className="flex flex-1 flex-col items-center gap-2">
                <div className="w-full rounded-t-xl bg-primary/85 transition hover:bg-primary" style={{ height: `${b.pct}%` }} />
                <span className="text-[10px] font-bold text-muted">{b.day}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <h2 className="text-sm font-extrabold text-txt">Top listings</h2>
          {myListings.length === 0 ? (
            <EmptyState
              variant="inline"
              icon={Store}
              title="No listings to rank yet"
              description="Create a product or service to start tracking its performance."
              action={{ href: "/dashboard/seller/products/create", label: "Create a listing" }}
              className="mt-3"
            />
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {myListings.slice(0, 5).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 py-3">
                  <span className="truncate text-xs font-extrabold text-txt">{l.title}</span>
                  <span className="shrink-0 text-xs font-bold text-muted tabular-nums">{l.salesCount} sold</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
