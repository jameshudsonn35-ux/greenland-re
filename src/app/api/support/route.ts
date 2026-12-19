import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { supportTickets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, user.id))
    .orderBy(desc(supportTickets.createdAt))
    .limit(30);
  return NextResponse.json({ tickets: rows });
}

const ticketSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  subject: z.string().trim().min(3).max(140),
  category: z.string().trim().min(2).max(40).default("general"),
  message: z.string().trim().min(10).max(2000),
});

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const parsed = ticketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid ticket" }, { status: 400 });
    }

    const [created] = await db
      .insert(supportTickets)
      .values({
        userId: user?.id ?? null,
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        subject: parsed.data.subject,
        category: parsed.data.category,
        message: parsed.data.message,
      })
      .returning({ id: supportTickets.id });

    return NextResponse.json({ ok: true, ticketId: created.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit ticket." }, { status: 500 });
  }
}
