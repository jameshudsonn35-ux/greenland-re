import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";
import { EmptyState } from "@/components/dashboard/empty-state";

export const dynamic = "force-dynamic";

export default async function SellerOrdersPage() {
  const user = (await getCurrentUser())!;
  const rows = await db.select().from(orders).where(eq(orders.sellerId, user.id)).orderBy(desc(orders.createdAt));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">Customer orders</h1>
        <p className="mt-1 text-sm text-muted">Fulfill incoming orders and track escrow releases.</p>
      </div>
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        {rows.length === 0 ? (
          <EmptyState
            variant="inline"
            title="No customer orders yet"
            description="Incoming purchases and their fulfillment status will appear here."
            action={{ href: "/dashboard/seller/products", label: "Review your listings" }}
          />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((o) => (
              <li key={o.id}>
                <Link href={`/dashboard/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-surface-2/70">
                  <div>
                    <span className="mono text-xs font-extrabold text-primary">#{o.orderNumber}</span>
                    <p className="text-sm font-extrabold text-txt">{o.listingTitle}</p>
                    <p className="text-xs text-muted">Qty {o.quantity} · {formatDateTime(o.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[10px] font-extrabold capitalize text-txt">
                      {o.status === "paid" ? "Needs delivery" : o.status}
                    </span>
                    <span className="text-sm font-extrabold text-txt tabular-nums">{formatMoney(o.totalCents - o.feeCents, user.preferredCurrency)}</span>
                    <ArrowRight className="size-4 text-muted" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
