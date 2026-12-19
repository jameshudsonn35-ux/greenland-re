import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowDownLeft, ArrowUpRight, Clock, Wallet } from "lucide-react";
import { db } from "@/db";
import { walletTransactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";
import { EmptyState } from "@/components/dashboard/empty-state";

export const dynamic = "force-dynamic";

export default async function SellerWalletPage() {
  const user = (await getCurrentUser())!;
  const txs = await db.select().from(walletTransactions).where(eq(walletTransactions.userId, user.id)).orderBy(desc(walletTransactions.createdAt)).limit(40);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-txt sm:text-3xl">Business wallet</h1>
          <p className="mt-1 text-sm text-muted">Review available earnings, pending escrow holds and settlements.</p>
        </div>
        <Link href="/dashboard/seller/payouts" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground hover:bg-primary-hover">
          <ArrowUpRight className="size-4" /> Request payout
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl bg-slate-950 p-6 text-white shadow-lift">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200/80"><Wallet className="size-4" /> Available earnings</p>
          <p className="mt-2 text-4xl font-extrabold tabular-nums">{formatMoney(user.wallet.balanceCents, user.preferredCurrency)}</p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-6 shadow-soft">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-muted"><Clock className="size-4 text-info" /> Pending escrow</p>
          <p className="mt-2 text-4xl font-extrabold text-txt tabular-nums">{formatMoney(user.wallet.pendingCents, user.preferredCurrency)}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-extrabold text-txt">Settlement ledger</h2></div>
        {txs.length === 0 ? (
          <EmptyState
            variant="inline"
            icon={Wallet}
            title="No wallet activity yet"
            description="Sales, earnings and payouts will be recorded in this ledger."
          />
        ) : (
          <ul className="divide-y divide-line">
            {txs.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
              <div className="flex items-center gap-3">
                <span className={`grid size-9 place-items-center rounded-xl ${t.amountCents >= 0 ? "bg-success-soft text-success-ink" : "bg-surface-2 text-txt"}`}>
                  {t.amountCents >= 0 ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                </span>
                <div>
                  <p className="text-xs font-extrabold text-txt">{t.description}</p>
                  <p className="mono text-[11px] text-muted">{t.reference} · {formatDateTime(t.createdAt)}</p>
                </div>
              </div>
              <span className={`text-sm font-extrabold tabular-nums ${t.amountCents >= 0 ? "text-success-ink" : "text-txt"}`}>
                {t.amountCents >= 0 ? "+" : "−"}{formatMoney(Math.abs(t.amountCents), user.preferredCurrency)}
              </span>
            </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
