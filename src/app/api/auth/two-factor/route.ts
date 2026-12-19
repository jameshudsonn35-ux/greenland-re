import crypto from "crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const enable = Boolean(body.enable);

  if (enable) {
    const codes = Array.from({ length: 8 }, () =>
      `${crypto.randomBytes(2).toString("hex").toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`
    );
    await db.update(users).set({ twoFactorEnabled: true, twoFactorRecoveryCodes: codes }).where(eq(users.id, user.id));
    return NextResponse.json({ enabled: true, recoveryCodes: codes });
  }

  await db.update(users).set({ twoFactorEnabled: false, twoFactorRecoveryCodes: [] }).where(eq(users.id, user.id));
  return NextResponse.json({ enabled: false, recoveryCodes: [] });
}
