import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { db } from "@/db";
import { serviceOrders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { EmptyState } from "@/components/dashboard/empty-state";
import { expirePendingP2pOrders } from "@/lib/p2p-trades";

export const dynamic = "force-dynamic";

export default async function SellerP2pOrdersPage() {
  const user = (await getCurrentUser())!;
  await expirePendingP2pOrders();
  const rows = await db.select().from(serviceOrders).where(and(eq(serviceOrders.merchantId, user.id), eq(serviceOrders.serviceType, "p2p"))).orderBy(desc(serviceOrders.createdAt));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-txt sm:text-3xl">P2P order desk</h1>
        <p className="mt-1 text-sm text-muted">Incoming peer-to-peer trades on your posted ads.</p>
      </div>
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        {rows.length === 0 ? (
          <EmptyState
            variant="inline"
            title="No incoming P2P trades"
            description="Trades started from your ads will appear here for you to manage."
            action={{ href: "/dashboard/seller/p2p/ads", label: "Manage P2P ads" }}
          />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((o) => (
              <li key={o.id}>
                <Link href={`/dashboard/p2p/orders/${o.reference}`} className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-surface-2/70">
                  <div>
                    <span className="mono text-[11px] font-extrabold text-primary">{o.reference}</span>
                    <p className="text-sm font-extrabold text-txt">{o.title}</p>
                    <p className="text-xs text-muted">{o.subtitle} · {formatDateTime(o.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-[10px] font-extrabold capitalize text-info-ink">{o.status}</span>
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
