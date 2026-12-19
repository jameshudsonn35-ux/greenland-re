import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { referrals, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { ReferralsClient } from "@/components/dashboard/referrals-client";
import { createReferralCode, getReferralSettings } from "@/lib/referral-config";

export const dynamic = "force-dynamic";

export default async function ReferralsPage() {
  const user = (await getCurrentUser())!;
  let code = user.referralCode;
  if (!code) {
    const [updated] = await db
      .update(users)
      .set({ referralCode: createReferralCode() })
      .where(and(eq(users.id, user.id), isNull(users.referralCode)))
      .returning({ referralCode: users.referralCode });
    if (updated?.referralCode) {
      code = updated.referralCode;
    } else {
      const [current] = await db
        .select({ referralCode: users.referralCode })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);
      code = current?.referralCode ?? null;
    }
  }
  if (!code) throw new Error(`Could not create a referral code for user ${user.id}.`);

  const rows = await db
    .select()
    .from(referrals)
    .where(and(eq(referrals.referrerId, user.id), isNotNull(referrals.referredUserId)))
    .orderBy(desc(referrals.createdAt));
  const settings = getReferralSettings();
  return (
    <ReferralsClient
      code={code}
      currency={user.preferredCurrency}
      enabled={settings.enabled}
      rewardCents={settings.rewardCents}
      holdDays={settings.holdDays}
      rows={rows.map((r) => ({
        id: r.id,
        referredName: maskName(r.referredName),
        event: r.event,
        rewardCents: r.rewardCents,
        status: r.status,
        qualifiedAt: r.qualifiedAt?.toISOString() ?? null,
        payoutAt: r.payoutAt?.toISOString() ?? null,
        reversedAt: r.reversedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}

function maskName(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  if (!first) return "Friend";
  if (rest.length === 0) return `${first.slice(0, 1)}***`;
  return `${first} ${rest[0].slice(0, 1)}.`;
}
