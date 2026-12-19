import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { payoutAccounts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/format";

export const dynamic = "force-dynamic";

const schema = z.object({
  label: z.string().trim().min(2).max(60),
  method: z.enum(["bank", "wise", "mobile_money", "crypto"]),
  accountName: z.string().trim().min(2).max(80),
  accountNumber: z.string().trim().min(4).max(80),
  bankName: z.string().trim().min(2).max(80),
  currency: z.enum(["USD", "EUR", "GBP", "NGN", "CAD", "GHS"]).default("USD"),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await db
    .select()
    .from(payoutAccounts)
    .where(eq(payoutAccounts.userId, user.id))
    .orderBy(desc(payoutAccounts.isDefault), desc(payoutAccounts.createdAt));
  return NextResponse.json({ accounts: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid data" }, { status: 400 });

  const existing = await db.select({ id: payoutAccounts.id }).from(payoutAccounts).where(eq(payoutAccounts.userId, user.id));
  const [created] = await db
    .insert(payoutAccounts)
    .values({
      userId: user.id,
      ...parsed.data,
      isDefault: existing.length === 0,
    })
    .returning();
  return NextResponse.json({ account: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  if (typeof body.id !== "string" || !isUuid(body.id)) {
    return NextResponse.json({ error: "Invalid account" }, { status: 400 });
  }
  await db.update(payoutAccounts).set({ isDefault: false }).where(eq(payoutAccounts.userId, user.id));
  await db
    .update(payoutAccounts)
    .set({ isDefault: true })
    .where(and(eq(payoutAccounts.id, body.id), eq(payoutAccounts.userId, user.id)));
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !isUuid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await db.delete(payoutAccounts).where(and(eq(payoutAccounts.id, id), eq(payoutAccounts.userId, user.id)));
  return NextResponse.json({ ok: true });
}
