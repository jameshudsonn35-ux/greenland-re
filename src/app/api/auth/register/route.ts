import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { referrals, users, wallets, walletTransactions } from "@/db/schema";
import { createSession, hashPassword } from "@/lib/auth";
import { generateReference } from "@/lib/format";
import { createReferralCode, getReferralSettings, normalizeReferralCode } from "@/lib/referral-config";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  country: z.string().trim().min(2).max(80).optional(),
  referralCode: z.string().trim().max(32).optional(),
});

const AVATAR_COLORS = ["#16a34a", "#0ea5e9", "#a855f7", "#14b8a6", "#f59e0b", "#ec4899"];

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const referralSettings = getReferralSettings();
    const referralCode = referralSettings.enabled
      ? normalizeReferralCode(parsed.data.referralCode)
      : null;
    const welcomeCents = process.env.NODE_ENV === "production" ? 0 : 25000;

    const created = await db.transaction(async (tx) => {
      const [referrer] = referralCode
        ? await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.referralCode, referralCode))
            .limit(1)
        : [];
      const [newUser] = await tx
        .insert(users)
        .values({
          name: parsed.data.name,
          email,
          passwordHash,
          country: parsed.data.country || "United States",
          avatarColor,
          role: "customer",
          referralCode: createReferralCode(),
          referredById: referrer?.id ?? null,
        })
        .returning({ id: users.id, name: users.name, email: users.email });

      await tx.insert(wallets).values({
        userId: newUser.id,
        currency: "USD",
        balanceCents: welcomeCents,
        pendingCents: 0,
      });

      if (welcomeCents > 0) {
        await tx.insert(walletTransactions).values({
          userId: newUser.id,
          type: "deposit",
          amountCents: welcomeCents,
          status: "completed",
          reference: generateReference("WEL"),
          description: "Welcome sandbox credit",
        });
      }

      if (referrer) {
        await tx.insert(referrals).values({
          referrerId: referrer.id,
          referredUserId: newUser.id,
          referredName: newUser.name,
          event: "signup",
          rewardCents: 0,
          status: "pending",
        });
      }

      return newUser;
    });

    await createSession(created.id);

    return NextResponse.json({ user: created, sandboxCreditCents: welcomeCents }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Unable to create account right now." }, { status: 500 });
  }
}
