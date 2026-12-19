import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { waitlistEntries } from "@/db/schema";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid email" }, { status: 400 });
    }

    await db
      .insert(waitlistEntries)
      .values({ email: parsed.data.email.toLowerCase(), topic: "crypto-p2p" })
      .onConflictDoNothing();

    return NextResponse.json({ ok: true, message: "You’re on the Crypto P2P waitlist!" }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not join waitlist." }, { status: 500 });
  }
}
