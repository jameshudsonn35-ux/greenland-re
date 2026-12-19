import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, wallets } from "@/db/schema";

const SESSION_COOKIE = "gl_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  country: string;
  preferredCurrency: string;
  avatarColor: string;
  avatarPicture: string | null;
  isVerified: boolean;
  emailVerifiedAt: string | null;
  twoFactorEnabled: boolean;
  referralCode: string | null;
  kycStatus: string;
  kycLevel: number;
  businessKycStatus: string;
  bio: string;
  storeName: string | null;
  storeSlug: string | null;
  sellerPlan: string;
  sellerRating: number;
  sellerSalesCount: number;
  p2pDisplayName: string | null;
  p2pBio: string;
  vacationMode: boolean;
  autoReply: string;
  wallet: {
    balanceCents: number;
    pendingCents: number;
    currency: string;
  };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    expires: expiresAt,
  });

  return token;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;

    const tokenHash = hashToken(token);
    const now = new Date();

    const rows = await db
      .select({
        user: users,
        wallet: wallets,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .leftJoin(wallets, eq(wallets.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);

    if (rows.length === 0) return null;
    const { user, wallet } = rows[0];

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      country: user.country,
      preferredCurrency: user.preferredCurrency,
      avatarColor: user.avatarColor,
      avatarPicture: user.avatarPicture,
      isVerified: user.isVerified,
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      twoFactorEnabled: user.twoFactorEnabled,
      referralCode: user.referralCode,
      kycStatus: user.kycStatus,
      kycLevel: user.kycLevel,
      businessKycStatus: user.businessKycStatus,
      bio: user.bio,
      storeName: user.storeName,
      storeSlug: user.storeSlug,
      sellerPlan: user.sellerPlan,
      sellerRating: user.sellerRating,
      sellerSalesCount: user.sellerSalesCount,
      p2pDisplayName: user.p2pDisplayName,
      p2pBio: user.p2pBio,
      vacationMode: user.vacationMode,
      autoReply: user.autoReply,
      wallet: {
        balanceCents: wallet?.balanceCents ?? 0,
        pendingCents: wallet?.pendingCents ?? 0,
        currency: wallet?.currency ?? "USD",
      },
    };
  } catch {
    return null;
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function isSellerUser(user: SessionUser): boolean {
  return user.role === "seller" || user.role === "admin" || user.sellerPlan !== "none";
}
