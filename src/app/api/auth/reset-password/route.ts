import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { hashPassword, hashToken } from "@/lib/auth";

const schema = z.object({
  email: z.string().trim().email(),
  token: z.string().min(10),
  password: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const [row] = await db
    .select()
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.email, email),
        eq(passwordResetTokens.tokenHash, hashToken(parsed.data.token)),
        gt(passwordResetTokens.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!row) return NextResponse.json({ error: "Reset link is invalid or has expired." }, { status: 400 });

  const passwordHash = await hashPassword(parsed.data.password);
  await db.update(users).set({ passwordHash }).where(eq(users.email, email));
  await db.delete(passwordResetTokens).where(eq(passwordResetTokens.id, row.id));

  return NextResponse.json({ ok: true });
}
