import { desc, eq, sql } from "drizzle-orm";
import { BadgeCheck, Clock3, PackageCheck, RefreshCw, Wallet } from "lucide-react";
import { redirect } from "next/navigation";
import { PageHero } from "@/components/dashboard/page-hero";
import { db } from "@/db";
import { numberOrders, serviceOrders, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { calculateNumberGrossMarginCents } from "@/lib/numbers/earnings";

export const dynamic = "force-dynamic";

function parseAggregateInteger(value: string, label: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new Error(`The number earnings report returned an invalid ${label}.`);
  }
  return parsed;
}

function getOrderStatusTone(status: string, refundedCents: number): string {
  if (refundedCents > 0) return "bg-surface-2 text-muted";
  if (status === "completed") return "bg-success-soft text-success-ink";
  if (status === "failed") return "bg-danger-soft text-danger-ink";
  if (status === "expired") return "bg-warning-soft text-warning-ink";
  return "bg-info-soft text-info-ink";
}

export default async function AdminNumberEarningsPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/dashboard");

  const [aggregate] = await db
    .select({
      completedOrders: sql<string>`count(*) filter (where ${numberOrders.status} = 'completed')::text`,
      awaitingOrders: sql<string>`count(*) filter (where ${numberOrders.status} in ('provisioning', 'active', 'needs_review'))::text`,
      customerChargesCents: sql<string>`coalesce(sum(case when ${numberOrders.status} = 'completed' then ${serviceOrders.amountCents} - ${numberOrders.refundedCents} else 0 end), 0)::text`,
      providerCostsCents: sql<string>`coalesce(sum(case when ${numberOrders.status} = 'completed' then ${numberOrders.providerPriceCents} else 0 end), 0)::text`,
      refundsCents: sql<string>`coalesce(sum(${numberOrders.refundedCents}), 0)::text`,
    })
    .from(serviceOrders)
    .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
    .where(eq(serviceOrders.serviceType, "number"));

  if (!aggregate) throw new Error("Could not load number earnings totals.");

  const completedOrders = parseAggregateInteger(aggregate.completedOrders, "completed-order count");
  const awaitingOrders = parseAggregateInteger(aggregate.awaitingOrders, "awaiting-order count");
  const customerChargesCents = parseAggregateInteger(aggregate.customerChargesCents, "customer charges");
  const providerCostsCents = parseAggregateInteger(aggregate.providerCostsCents, "provider costs");
  const refundsCents = parseAggregateInteger(aggregate.refundsCents, "refund total");
  const grossMarginCents = customerChargesCents - providerCostsCents;

  const recentOrders = await db
    .select({
      reference: serviceOrders.reference,
      customerName: users.name,
      customerEmail: users.email,
      serviceName: numberOrders.serviceName,
      countryCode: numberOrders.countryCode,
      status: numberOrders.status,
      amountCents: serviceOrders.amountCents,
      providerPriceCents: numberOrders.providerPriceCents,
      refundedCents: numberOrders.refundedCents,
      createdAt: serviceOrders.createdAt,
    })
    .from(serviceOrders)
    .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
    .innerJoin(users, eq(users.id, serviceOrders.userId))
    .where(eq(serviceOrders.serviceType, "number"))
    .orderBy(desc(serviceOrders.createdAt))
    .limit(100);

  const metrics = [
    { label: "Completed activations", value: completedOrders.toLocaleString(), detail: "Code received", Icon: PackageCheck, tone: "bg-success-soft text-success-ink" },
    { label: "Customer charges", value: formatMoney(customerChargesCents), detail: "Completed orders, after refunds", Icon: Wallet, tone: "bg-primary-soft text-primary" },
    { label: "Provider costs", value: formatMoney(providerCostsCents), detail: "Completed orders", Icon: PackageCheck, tone: "bg-info-soft text-info-ink" },
    { label: "Gross margin", value: formatMoney(grossMarginCents), detail: "Before fees, tax, and overhead", Icon: BadgeCheck, tone: "bg-primary-soft text-primary" },
    { label: "Refunds issued", value: formatMoney(refundsCents), detail: "All number orders", Icon: RefreshCw, tone: "bg-surface-2 text-muted" },
    { label: "Awaiting outcome", value: awaitingOrders.toLocaleString(), detail: "Still active or checking", Icon: Clock3, tone: "bg-warning-soft text-warning-ink" },
  ];

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Admin · numbers"
        icon="chart-no-axes-combined"
        title="Number earnings"
        description="Track completed number sales, provider costs, refunds, and Greenland's gross margin."
      />

      <p className="rounded-2xl border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-muted">
        Earnings are counted only after a verification code is received. Customer prices and provider costs are recorded on each order; gross margin excludes payment fees, taxes, and operating costs. All values are in USD.
      </p>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {metrics.map(({ label, value, detail, Icon, tone }) => (
          <article key={label} className="rounded-2xl border border-line bg-surface p-4 shadow-soft">
            <span className={`grid size-10 place-items-center rounded-xl ${tone}`}>
              <Icon className="size-5" />
            </span>
            <p className="mt-4 text-[10px] font-extrabold uppercase tracking-wider text-muted">{label}</p>
            <p className="mt-1 break-words text-xl font-extrabold tabular-nums text-txt">{value}</p>
            <p className="mt-1 text-[11px] leading-4 text-muted">{detail}</p>
          </article>
        ))}
      </section>

      <section className="space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-soft sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-txt">Recent number orders</h2>
            <p className="mt-1 text-xs text-muted">Latest {recentOrders.length} of up to 100 orders</p>
          </div>
        </div>

        {recentOrders.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
            Number orders will appear here after the first purchase.
          </p>
        ) : (
          <div className="space-y-3">
            {recentOrders.map((order) => {
              const marginCents = calculateNumberGrossMarginCents({
                status: order.status,
                amountCents: order.amountCents,
                providerPriceCents: order.providerPriceCents,
                refundedCents: order.refundedCents,
              });
              const statusLabel = order.refundedCents > 0
                ? "Refunded"
                : order.status.replaceAll("_", " ");

              return (
                <article key={order.reference} className="rounded-2xl border border-line bg-surface-2/40 p-3 sm:p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-extrabold text-txt">{order.serviceName} · {order.countryCode}</h3>
                      <p className="mono mt-1 break-all text-[11px] text-muted">{order.reference}</p>
                      <p className="mt-1 break-all text-xs text-muted">{order.customerName} · {order.customerEmail}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${getOrderStatusTone(order.status, order.refundedCents)}`}>
                      {statusLabel}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 sm:grid-cols-4">
                    <div>
                      <dt className="text-[10px] font-bold text-muted">Customer price</dt>
                      <dd className="mt-1 text-xs font-extrabold tabular-nums text-txt">{formatMoney(order.amountCents)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold text-muted">Provider price</dt>
                      <dd className="mt-1 text-xs font-extrabold tabular-nums text-txt">{formatMoney(order.providerPriceCents)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold text-muted">Refunded</dt>
                      <dd className="mt-1 text-xs font-extrabold tabular-nums text-txt">{formatMoney(order.refundedCents)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold text-muted">Gross margin</dt>
                      <dd className="mt-1 text-xs font-extrabold tabular-nums text-txt">
                        {marginCents === null ? "Not earned" : formatMoney(marginCents)}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-[10px] text-muted">
                    {order.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
