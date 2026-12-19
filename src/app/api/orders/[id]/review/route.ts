import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { listings, orders, reviews } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/format";

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5, "Write at least a few words").max(800),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order || order.buyerId !== user.id) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (order.status !== "completed") {
    return NextResponse.json({ error: "Confirm delivery before leaving a review." }, { status: 400 });
  }
  if (!order.listingId) {
    return NextResponse.json({ error: "Listing is no longer available." }, { status: 400 });
  }

  const existing = await db.select({ id: reviews.id }).from(reviews).where(eq(reviews.orderId, order.id)).limit(1);
  if (existing.length > 0) {
    return NextResponse.json({ error: "You already reviewed this order." }, { status: 409 });
  }

  const json = await req.json();
  const parsed = reviewSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid review" }, { status: 400 });
  }

  const [created] = await db
    .insert(reviews)
    .values({
      listingId: order.listingId,
      orderId: order.id,
      authorId: user.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    })
    .returning();

  const [agg] = await db
    .select({
      avg: sql<number>`avg(${reviews.rating})::float`,
      count: sql<number>`count(*)::int`,
    })
    .from(reviews)
    .where(eq(reviews.listingId, order.listingId));

  if (agg) {
    await db
      .update(listings)
      .set({
        rating: Number(agg.avg.toFixed(1)),
        reviewCount: sql`${listings.reviewCount} + 1`,
      })
      .where(eq(listings.id, order.listingId));
  }

  return NextResponse.json({ review: created }, { status: 201 });
}
