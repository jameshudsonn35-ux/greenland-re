import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { sellerStories } from "@/db/schema";
import { getCurrentUser, isSellerUser } from "@/lib/auth";
import { isUuid } from "@/lib/format";

const schema = z.object({
  title: z.string().trim().min(3).max(80),
  caption: z.string().trim().min(6).max(240),
  tone: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#16a34a"),
  imageUrl: z.string().trim().min(1).default("/images/hero-social.jpg"),
  ctaLabel: z.string().trim().min(2).max(30).default("View offer"),
  ctaUrl: z.string().trim().min(1).max(200).default("/marketplace"),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await db.select().from(sellerStories).where(eq(sellerStories.sellerId, user.id)).orderBy(desc(sellerStories.createdAt));
  return NextResponse.json({ stories: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || !isSellerUser(user)) return NextResponse.json({ error: "Seller account required" }, { status: 403 });
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid story" }, { status: 400 });

  const [created] = await db.insert(sellerStories).values({ sellerId: user.id, ...parsed.data }).returning();
  return NextResponse.json({ story: created }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !isUuid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await db.delete(sellerStories).where(and(eq(sellerStories.id, id), eq(sellerStories.sellerId, user.id)));
  return NextResponse.json({ ok: true });
}
