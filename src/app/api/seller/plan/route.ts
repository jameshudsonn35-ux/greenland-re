import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users, wallets, walletTransactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { SELLER_PLANS } from "@/lib/greenland-config";
import { generateReference, slugify } from "@/lib/format";

const planSchema = z.object({
  planSlug: z.enum(["starter", "professional", "business"]),
  billing: z.enum(["monthly", "yearly"]).default("monthly"),
  storeName: z.string().trim().min(2).max(60).optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = planSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan selection" }, { status: 400 });
  }

  const plan = SELLER_PLANS.find((p) => p.slug === parsed.data.planSlug);
  if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

  const costCents = parsed.data.billing === "yearly" ? plan.yearlyCents : plan.monthlyCents;
  const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, user.id)).limit(1);
  if (!wallet || wallet.balanceCents < costCents) {
    return NextResponse.json({ error: "Insufficient wallet balance. Top up first." }, { status: 400 });
  }

  const storeName = parsed.data.storeName?.trim() || user.storeName || `${user.name.split(" ")[0]}'s Store`;
  let storeSlug = user.storeSlug;
  if (!storeSlug) {
    const base = slugify(storeName) || "store";
    const exists = await db.select({ id: users.id }).from(users).where(eq(users.storeSlug, base)).limit(1);
    storeSlug = exists.length > 0 ? `${base}-${Math.random().toString(36).slice(2, 6)}` : base;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(wallets)
      .set({ balanceCents: sql`${wallets.balanceCents} - ${costCents}`, updatedAt: new Date() })
      .where(eq(wallets.userId, user.id));

    await tx
      .update(users)
      .set({
        role: user.role === "admin" ? "admin" : "seller",
        sellerPlan: plan.slug,
        storeName,
        storeSlug,
        isVerified: true,
      })
      .where(eq(users.id, user.id));

    await tx.insert(walletTransactions).values({
      userId: user.id,
      type: "plan_fee",
      amountCents: -costCents,
      status: "completed",
      reference: generateReference("PLN"),
      description: `${plan.name} seller plan (${parsed.data.billing})`,
    });
  });

  return NextResponse.json({ ok: true, plan: plan.slug, storeSlug });
}
