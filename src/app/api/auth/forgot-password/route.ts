import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { hashToken } from "@/lib/auth";

const schema = z.object({ email: z.string().trim().email() });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);

  let previewUrl: string | null = null;
  if (user) {
    const raw = crypto.randomBytes(24).toString("hex");
    await db.insert(passwordResetTokens).values({
      email,
      tokenHash: hashToken(raw),
      expiresAt: new Date(Date.now() + 1000 * 60 * 30),
    });
    previewUrl = `/reset-password?token=${raw}&email=${encodeURIComponent(email)}`;
  }

  return NextResponse.json({
    ok: true,
    message: "If that email exists, a password reset link has been generated.",
    previewUrl,
  });
}
