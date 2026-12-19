import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { wallets, walletTransactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, user.id)).limit(1);
  const transactions = await db
    .select()
    .from(walletTransactions)
    .where(eq(walletTransactions.userId, user.id))
    .orderBy(desc(walletTransactions.createdAt))
    .limit(50);

  return NextResponse.json({ wallet, transactions });
}

const txSchema = z.object({
  type: z.enum(["deposit", "withdraw"]),
  amountCents: z.number().int().min(100, "Minimum amount is $1.00").max(1000000, "Maximum is $10,000"),
  method: z.string().trim().min(2).max(60).optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = txSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid amount" }, { status: 400 });
  }

  const { type, amountCents, method } = parsed.data;
  if (type === "deposit" && process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Live wallet deposits are unavailable until a payment provider is configured." },
      { status: 503 }
    );
  }

  const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, user.id)).limit(1);
  if (!wallet) return NextResponse.json({ error: "Wallet not found" }, { status: 404 });

  if (type === "withdraw" && wallet.balanceCents < amountCents) {
    return NextResponse.json({ error: "Insufficient available balance." }, { status: 400 });
  }

  const delta = type === "deposit" ? amountCents : -amountCents;
  const [updatedWallet] = await db
    .update(wallets)
    .set({
      balanceCents: sql`${wallets.balanceCents} + ${delta}`,
      updatedAt: new Date(),
    })
    .where(eq(wallets.userId, user.id))
    .returning();

  const [tx] = await db
    .insert(walletTransactions)
    .values({
      userId: user.id,
      type,
      amountCents: delta,
      status: type === "deposit" ? "completed" : "pending",
      reference: generateReference(type === "deposit" ? "DEP" : "WDR"),
      description:
        type === "deposit"
          ? `Sandbox deposit via ${method || "Card / Bank"}`
          : `Withdrawal request to ${method || "Bank account"}`,
    })
    .returning();

  return NextResponse.json({ wallet: updatedWallet, transaction: tx }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.cancelId !== "string") return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const [txRow] = await db
    .select()
    .from(walletTransactions)
    .where(eq(walletTransactions.id, body.cancelId))
    .limit(1);
  if (!txRow || txRow.userId !== user.id || txRow.type !== "withdraw" || txRow.status !== "pending") {
    return NextResponse.json({ error: "Withdrawal cannot be cancelled." }, { status: 400 });
  }

  const refundCents = Math.abs(txRow.amountCents);
  await db.transaction(async (tx) => {
    await tx.update(walletTransactions).set({ status: "cancelled" }).where(eq(walletTransactions.id, txRow.id));
    await tx
      .update(wallets)
      .set({ balanceCents: sql`${wallets.balanceCents} + ${refundCents}`, updatedAt: new Date() })
      .where(eq(wallets.userId, user.id));
  });

  return NextResponse.json({ ok: true });
}
