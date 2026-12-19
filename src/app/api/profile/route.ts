import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  giftDeliveryEvents,
  orders,
  passwordResetTokens,
  p2pOffers,
  premiumOrderEvents,
  referrals,
  supportTickets,
  users,
  waitlistEntries,
  wallets,
  walletTransactions,
} from "@/db/schema";
import { destroySession, getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { removeStoredAvatarsForUser } from "@/lib/avatar-storage";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  country: z.string().trim().min(2).max(80).optional(),
  preferredCurrency: z.enum(["USD", "EUR", "GBP", "NGN", "CAD", "GHS"]).optional(),
  bio: z.string().trim().max(400).optional(),
  storeName: z.string().trim().min(2).max(60).optional(),
  p2pDisplayName: z.string().trim().min(2).max(60).optional(),
  p2pBio: z.string().trim().max(400).optional(),
  vacationMode: z.boolean().optional(),
  autoReply: z.string().trim().max(400).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid data" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.name) updates.name = parsed.data.name;
  if (parsed.data.country) updates.country = parsed.data.country;
  if (parsed.data.preferredCurrency) updates.preferredCurrency = parsed.data.preferredCurrency;
  if (parsed.data.bio !== undefined) updates.bio = parsed.data.bio;
  if (parsed.data.storeName) updates.storeName = parsed.data.storeName;
  if (parsed.data.p2pDisplayName) updates.p2pDisplayName = parsed.data.p2pDisplayName;
  if (parsed.data.p2pBio !== undefined) updates.p2pBio = parsed.data.p2pBio;
  if (parsed.data.vacationMode !== undefined) updates.vacationMode = parsed.data.vacationMode;
  if (parsed.data.autoReply !== undefined) updates.autoReply = parsed.data.autoReply;

  if (parsed.data.newPassword) {
    const [dbUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    if (!dbUser || !parsed.data.currentPassword) {
      return NextResponse.json({ error: "Current password is required." }, { status: 400 });
    }
    const valid = await verifyPassword(parsed.data.currentPassword, dbUser.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }
    updates.passwordHash = await hashPassword(parsed.data.newPassword);
  }

  if (Object.keys(updates).length > 0) {
    await db.update(users).set(updates).where(eq(users.id, user.id));
  }
  return NextResponse.json({ ok: true });
}

class AccountDeletionBlockedError extends Error {}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const [dbUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  if (!dbUser || typeof body.password !== "string" || !(await verifyPassword(body.password, dbUser.passwordHash))) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 400 });
  }
  if (user.email === "demo@greenland.market" || user.email === "vino@greenland.market") {
    return NextResponse.json({ error: "Demo accounts cannot be deleted." }, { status: 400 });
  }

  try {
    await db.transaction(async (tx) => {
      const [wallet] = await tx
        .select({
          balanceCents: wallets.balanceCents,
          pendingCents: wallets.pendingCents,
        })
        .from(wallets)
        .where(eq(wallets.userId, user.id))
        .limit(1)
        .for("update");
      if (wallet && wallet.balanceCents > 0) {
        throw new AccountDeletionBlockedError("Withdraw or spend your wallet balance before deleting your account.");
      }
      if (wallet && wallet.pendingCents > 0) {
        throw new AccountDeletionBlockedError("Resolve your pending wallet balance before deleting your account.");
      }

      const [pendingTransaction] = await tx
        .select({ id: walletTransactions.id })
        .from(walletTransactions)
        .where(and(eq(walletTransactions.userId, user.id), eq(walletTransactions.status, "pending")))
        .limit(1)
        .for("update");
      if (pendingTransaction) {
        throw new AccountDeletionBlockedError("Complete or cancel your pending wallet transactions before deleting your account.");
      }

      await tx
        .update(orders)
        .set({
          buyerId: sql`CASE WHEN ${orders.buyerId} = ${user.id} THEN NULL ELSE ${orders.buyerId} END`,
          sellerId: sql`CASE WHEN ${orders.sellerId} = ${user.id} THEN NULL ELSE ${orders.sellerId} END`,
          buyerNote: sql`CASE WHEN ${orders.buyerId} = ${user.id} THEN '' ELSE ${orders.buyerNote} END`,
          listingSnapshot: sql`CASE WHEN ${orders.sellerId} = ${user.id} THEN jsonb_set(${orders.listingSnapshot}, '{sellerName}', to_jsonb('Deleted account'::text), true) ELSE ${orders.listingSnapshot} END`,
        })
        .where(or(eq(orders.buyerId, user.id), eq(orders.sellerId, user.id)));

      await tx.update(walletTransactions).set({ userId: null }).where(eq(walletTransactions.userId, user.id));
      await tx
        .update(referrals)
        .set({ referredUserId: null, referredName: "Deleted user" })
        .where(eq(referrals.referredUserId, user.id));
      await tx
        .update(premiumOrderEvents)
        .set({ actorUserId: null, message: "Account deleted" })
        .where(eq(premiumOrderEvents.actorUserId, user.id));
      await tx
        .update(giftDeliveryEvents)
        .set({ actorId: null, note: "Account deleted" })
        .where(eq(giftDeliveryEvents.actorId, user.id));
      await tx.update(users).set({ referredById: null }).where(eq(users.referredById, user.id));
      await tx.delete(supportTickets).where(eq(supportTickets.userId, user.id));
      await tx.delete(p2pOffers).where(eq(p2pOffers.sellerId, user.id));
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.email, dbUser.email));
      await tx.delete(waitlistEntries).where(eq(waitlistEntries.email, dbUser.email));

      const [deleted] = await tx.delete(users).where(eq(users.id, user.id)).returning({ id: users.id });
      if (!deleted) throw new Error("The account was not found during deletion.");
    });
  } catch (error) {
    if (error instanceof AccountDeletionBlockedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Could not delete the user's account data.", error);
    return NextResponse.json({ error: "Your account could not be deleted. Please try again." }, { status: 500 });
  }

  let avatarCleanupFailed = false;
  try {
    await removeStoredAvatarsForUser(user.id);
  } catch (error) {
    console.error("The account was deleted, but its avatar files could not be removed.", error);
    avatarCleanupFailed = true;
  }

  await destroySession();
  if (avatarCleanupFailed) {
    return NextResponse.json(
      { error: "Your account was deleted, but your profile photos could not be removed. Please contact support." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true });
}
