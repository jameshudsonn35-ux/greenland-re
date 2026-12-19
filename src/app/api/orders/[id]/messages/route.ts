import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orderMessages, orders, websiteProjectRequests } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import { isWebsiteTemplateOrder } from "@/lib/order-delivery";
import { containsSensitiveOrderContent, sensitiveOrderContentMessage } from "@/lib/order-safety";

const msgSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(1500)
    .refine((value) => !containsSensitiveOrderContent(value), sensitiveOrderContentMessage),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.buyerId !== user.id && order.sellerId !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (isWebsiteTemplateOrder(order.listingCategory, order.listingSnapshot?.category)) {
    const [project] = await db
      .select({ reference: websiteProjectRequests.reference })
      .from(websiteProjectRequests)
      .where(eq(websiteProjectRequests.orderId, order.id))
      .limit(1);
    return NextResponse.json(
      {
        error: "Website-template conversations are managed in the project workspace.",
        ...(project ? { projectUrl: `/dashboard/websites/projects/${project.reference}` } : {}),
      },
      { status: 409 },
    );
  }
  if (!["paid", "delivered", "disputed"].includes(order.status)) {
    return NextResponse.json({ error: "This order is closed and can no longer receive messages." }, { status: 409 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid message request." }, { status: 400 });
  }
  const parsed = msgSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid message" }, { status: 400 });
  }

  const senderRole = order.buyerId === user.id ? "buyer" : "seller";
  const [created] = await db
    .insert(orderMessages)
    .values({
      orderId: order.id,
      senderId: user.id,
      senderRole,
      body: parsed.data.body,
    })
    .returning();

  return NextResponse.json(
    { message: { ...created, senderName: user.name } },
    { status: 201 }
  );
}
