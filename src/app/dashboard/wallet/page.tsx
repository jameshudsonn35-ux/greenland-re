import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { walletTransactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { WalletClient } from "@/components/dashboard/wallet-client";

export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const user = (await getCurrentUser())!;
  const txs = await db
    .select()
    .from(walletTransactions)
    .where(eq(walletTransactions.userId, user.id))
    .orderBy(desc(walletTransactions.createdAt))
    .limit(50);

  return (
    <WalletClient
      initialBalanceCents={user.wallet.balanceCents}
      initialPendingCents={user.wallet.pendingCents}
      initialCurrency={user.preferredCurrency}
      initialTransactions={txs.map((t) => ({ ...t, createdAt: t.createdAt.toISOString() }))}
    />
  );
}
