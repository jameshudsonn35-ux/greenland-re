import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowRight, Gift, LayoutTemplate, Megaphone, PackageCheck, Smartphone } from "lucide-react";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";
import { EmptyState } from "@/components/dashboard/empty-state";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-info-soft text-info-ink",
  delivered: "bg-warning-soft text-warning-ink",
  completed: "bg-success-soft text-success-ink",
  disputed: "bg-danger-soft text-danger-ink",
  refunded: "bg-surface-2 text-muted",
};

function getOrderCategoryIcon(category: string) {
  const normalized = category.toLowerCase();
  if (normalized.includes("website") || normalized.includes("template")) return LayoutTemplate;
  if (normalized.includes("social")) return Megaphone;
  if (normalized.includes("esim") || normalized.includes("data")) return Smartphone;
  if (normalized.includes("gift")) return Gift;
  return PackageCheck;
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  const user = (await getCurrentUser())!;
  const sp = await searchParams;
  const isSellerScope = sp.scope === "seller";

  const rows = await db
    .select()
    .from(orders)
    .where(isSellerScope ? eq(orders.sellerId, user.id) : eq(orders.buyerId, user.id))
    .orderBy(desc(orders.createdAt));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">
            {isSellerScope ? "Customer orders" : "My orders"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Track deliveries, open order chats, and manage escrow confirmations.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-line bg-surface p-1">
          <Link
            href="/dashboard/orders"
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold ${!isSellerScope ? "bg-primary text-primary-foreground" : "text-muted"}`}
          >
            Purchases
          </Link>
          <Link
            href="/dashboard/orders?scope=seller"
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold ${isSellerScope ? "bg-primary text-primary-foreground" : "text-muted"}`}
          >
            Sales
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="No orders here yet"
          description={
            isSellerScope
              ? "Customer orders on your listings will appear here."
              : "Explore the marketplace to place your first protected order."
          }
          action={{
            href: isSellerScope ? "/dashboard/seller" : "/marketplace",
            label: isSellerScope ? "Manage listings" : "Browse marketplace",
          }}
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
          {rows.map((o) => {
            const CategoryIcon = getOrderCategoryIcon(o.listingCategory);
            return (
              <li key={o.id}>
                <Link
                  href={`/dashboard/orders/${o.id}`}
                  className="flex items-start gap-3 px-3 py-3 transition hover:bg-surface-2/70 sm:items-center sm:gap-4 sm:px-5 sm:py-4"
                >
                  <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary sm:mt-0 sm:size-11 sm:rounded-2xl">
                    <CategoryIcon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="mono shrink-0 text-xs font-extrabold text-primary">#{o.orderNumber}</span>
                      <span className="max-w-[9rem] truncate rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-muted">
                        {o.listingCategory}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm font-extrabold text-txt sm:truncate">{o.listingTitle}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Qty {o.quantity} · {formatDateTime(o.createdAt)}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 sm:hidden">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold capitalize ${STATUS_STYLE[o.status] ?? "bg-surface-2 text-muted"}`}>
                        {o.status === "paid" ? (isSellerScope ? "Needs delivery" : "Awaiting seller") : o.status}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="text-sm font-extrabold tabular-nums text-txt">
                          {formatMoney(o.totalCents, user.preferredCurrency)}
                        </span>
                        <ArrowRight className="size-4 text-muted" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                  <div className="hidden shrink-0 items-center gap-4 sm:flex">
                    <span className={`rounded-full px-3 py-1 text-xs font-extrabold capitalize ${STATUS_STYLE[o.status] ?? "bg-surface-2 text-muted"}`}>
                      {o.status === "paid" ? (isSellerScope ? "Needs delivery" : "Awaiting seller") : o.status}
                    </span>
                    <span className="text-sm font-extrabold tabular-nums text-txt">
                      {formatMoney(o.totalCents, user.preferredCurrency)}
                    </span>
                    <ArrowRight className="size-4 text-muted" aria-hidden="true" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
