import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { notifications, p2pMessages, serviceOrders, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ reference: string }> };

const messageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

async function findParticipantOrder(reference: string, userId: string) {
  const [order] = await db
    .select()
    .from(serviceOrders)
    .where(and(eq(serviceOrders.reference, reference), eq(serviceOrders.serviceType, "p2p")))
    .limit(1);

  if (!order) return { order: null, forbidden: false };
  if (order.userId !== userId && order.merchantId !== userId) return { order: null, forbidden: true };

  return { order, forbidden: false };
}

export async function GET(_req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reference } = await params;
  try {
    const { order, forbidden } = await findParticipantOrder(reference, user.id);
    if (forbidden) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (!order) return NextResponse.json({ error: "Trade not found." }, { status: 404 });

    const messages = await db
      .select({
        id: p2pMessages.id,
        senderId: p2pMessages.senderId,
        senderName: users.name,
        body: p2pMessages.body,
        createdAt: p2pMessages.createdAt,
      })
      .from(p2pMessages)
      .innerJoin(users, eq(p2pMessages.senderId, users.id))
      .where(eq(p2pMessages.orderId, order.id))
      .orderBy(asc(p2pMessages.createdAt))
      .limit(100);

    return NextResponse.json({ messages, viewerId: user.id });
  } catch (error) {
    console.error("P2P messages lookup failed:", error);
    return NextResponse.json({ error: "Could not load trade messages." }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reference } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid message" }, { status: 400 });
  }

  try {
    const { order, forbidden } = await findParticipantOrder(reference, user.id);
    if (forbidden) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (!order) return NextResponse.json({ error: "Trade not found." }, { status: 404 });
    if (!["pending", "processing", "delivered", "disputed"].includes(order.status)) {
      return NextResponse.json({ error: "Messages are closed for this trade." }, { status: 409 });
    }

    const details = (order.details ?? {}) as Record<string, unknown>;
    if (details.p2pVersion !== 1 || !order.merchantId) {
      return NextResponse.json({ error: "This older trade does not support messaging." }, { status: 409 });
    }

    const recipientId = order.userId === user.id ? order.merchantId : order.userId;
    const message = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(p2pMessages)
        .values({ orderId: order.id, senderId: user.id, body: parsed.data.body })
        .returning();

      if (!created) throw new Error("P2P message insert returned no row.");

      await tx.insert(notifications).values({
        userId: recipientId,
        category: "order",
        title: `New P2P message (${reference})`,
        body: `${user.name} sent a message in your trade room.`,
        url: `/dashboard/p2p/orders/${reference}`,
      });

      return created;
    });

    return NextResponse.json({ message: { ...message, senderName: user.name } }, { status: 201 });
  } catch (error) {
    console.error("P2P message send failed:", error);
    return NextResponse.json({ error: "Could not send this message." }, { status: 500 });
  }
}
