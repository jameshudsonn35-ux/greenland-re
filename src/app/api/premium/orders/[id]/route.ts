import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications, premiumOrderEvents, premiumOrders, serviceOrders, walletTransactions, wallets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateReference } from "@/lib/format";

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  action: z.enum(["cancel", "start", "complete"]),
  note: z.string().trim().max(500).optional(),
}).strict();

class PremiumOrderActionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "PremiumOrderActionError";
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const parsedId = z.uuid().safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid order action." }, { status: 400 });
  }
  const parsedBody = actionSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json({ error: parsedBody.error.issues[0]?.message ?? "Invalid order action." }, { status: 400 });
  }

  const { action, note } = parsedBody.data;
  if ((action === "start" || action === "complete") && user.role !== "admin") {
    return NextResponse.json({ error: "Only administrators can update fulfilment." }, { status: 403 });
  }
  if (action === "cancel" && user.role === "admin") {
    return NextResponse.json({ error: "Administrators must use the fulfilment controls." }, { status: 400 });
  }

  try {
    const updated = await db.transaction(async (tx) => {
      const [record] = await tx
        .select({ premium: premiumOrders, order: serviceOrders })
        .from(premiumOrders)
        .innerJoin(serviceOrders, eq(premiumOrders.serviceOrderId, serviceOrders.id))
        .where(and(
          eq(premiumOrders.id, id),
          action === "cancel" ? eq(serviceOrders.userId, user.id) : sql`true`,
        ))
        .for("update")
        .limit(1);
      if (!record) throw new PremiumOrderActionError("Order not found.", 404);

      const from = record.premium.status;
      if (action === "cancel") {
        if (from !== "queued" || record.order.status !== "processing") {
          throw new PremiumOrderActionError("Only queued orders can be cancelled.", 409);
        }
        const [refundedWallet] = await tx
          .update(wallets)
          .set({ balanceCents: sql`${wallets.balanceCents} + ${record.order.amountCents}`, updatedAt: new Date() })
          .where(eq(wallets.userId, user.id))
          .returning({ id: wallets.id });
        if (!refundedWallet) throw new PremiumOrderActionError("Your wallet is unavailable. Please contact support.", 409);

        await tx
          .update(serviceOrders)
          .set({ status: "refunded", updatedAt: new Date() })
          .where(and(eq(serviceOrders.id, record.order.id), eq(serviceOrders.status, "processing")));
        await tx
          .update(premiumOrders)
          .set({ status: "cancelled", updatedAt: new Date() })
          .where(and(eq(premiumOrders.id, id), eq(premiumOrders.status, "queued")));
        await tx.insert(walletTransactions).values({
          userId: user.id,
          type: "refund",
          amountCents: record.order.amountCents,
          status: "completed",
          reference: generateReference("REF"),
          relatedReference: record.order.reference,
          description: `Premium subscription refund · ${record.order.reference}`,
        });
        await tx.insert(premiumOrderEvents).values({
          premiumOrderId: id,
          eventType: "status_changed",
          oldStatus: from,
          newStatus: "cancelled",
          actorUserId: user.id,
          message: "Order cancelled and refunded to wallet.",
          isCustomerVisible: true,
        });
        await tx.insert(notifications).values({
          userId: user.id,
          category: "order",
          title: `Subscription order cancelled · ${record.order.reference}`,
          body: "The order was cancelled and the amount was refunded to your wallet.",
          url: "/dashboard/premium",
        });
        return { status: "cancelled" };
      }

      const next = action === "start" ? "processing" : "completed";
      if ((action === "start" && from !== "queued") || (action === "complete" && from !== "processing")) {
        throw new PremiumOrderActionError("This order is not in a state that can be updated.", 409);
      }

      await tx
        .update(premiumOrders)
        .set({ status: next, updatedAt: new Date() })
        .where(eq(premiumOrders.id, id));
      await tx
        .update(serviceOrders)
        .set({ status: next, updatedAt: new Date() })
        .where(eq(serviceOrders.id, record.order.id));
      await tx.insert(premiumOrderEvents).values({
        premiumOrderId: id,
        eventType: "status_changed",
        oldStatus: from,
        newStatus: next,
        actorUserId: user.id,
        message: note || (next === "processing" ? "Fulfilment has started." : "Subscription fulfilment completed."),
        isCustomerVisible: true,
      });
      if (next === "completed") {
        await tx.insert(notifications).values({
          userId: record.order.userId,
          category: "order",
          title: `Subscription fulfilled · ${record.order.reference}`,
          body: note || "Your subscription order has been fulfilled.",
          url: "/dashboard/premium",
        });
      }
      return { status: next };
    });

    return NextResponse.json({ order: updated });
  } catch (error) {
    if (error instanceof PremiumOrderActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("premium order update error:", error);
    return NextResponse.json({ error: "Could not update the subscription order." }, { status: 500 });
  }
}
