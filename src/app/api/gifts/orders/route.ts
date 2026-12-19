import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { giftDeliveryEvents, giftOrders, serviceOrders, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  decryptGiftSecret,
  decryptGiftRecipient,
  GiftRecipientEncryptionConfigError,
} from "@/lib/gift-recipient-crypto";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isAdmin = user.role === "admin";

  try {
    const orders = await db
      .select({
        giftOrder: giftOrders,
        order: serviceOrders,
        buyerName: users.name,
        buyerEmail: users.email,
      })
      .from(giftOrders)
      .innerJoin(serviceOrders, eq(giftOrders.serviceOrderId, serviceOrders.id))
      .innerJoin(users, eq(serviceOrders.userId, users.id))
      .where(isAdmin ? undefined : eq(giftOrders.buyerId, user.id))
      .orderBy(desc(giftOrders.createdAt))
      .limit(isAdmin ? 100 : 60);

    const events = orders.length
      ? await db
          .select()
          .from(giftDeliveryEvents)
          .where(inArray(giftDeliveryEvents.giftOrderId, orders.map(({ giftOrder }) => giftOrder.id)))
          .orderBy(asc(giftDeliveryEvents.createdAt))
      : [];
    const eventsByOrder = new Map<string, typeof events>();
    for (const event of events) {
      const current = eventsByOrder.get(event.giftOrderId) ?? [];
      current.push(event);
      eventsByOrder.set(event.giftOrderId, current);
    }

    return NextResponse.json({
      isAdmin,
      orders: orders.map(({ giftOrder, order, buyerName, buyerEmail }) => {
        const recipient = decryptGiftRecipient(giftOrder.recipientCiphertext);
        return {
          id: giftOrder.id,
          serviceOrderId: order.id,
          reference: order.reference,
          title: giftOrder.productNameSnapshot,
          imageUrl: giftOrder.imageUrlSnapshot,
          amountCents: order.amountCents,
          status: giftOrder.status,
          fulfillmentMode: giftOrder.fulfillmentModeSnapshot,
          createdAt: order.createdAt.toISOString(),
          trackingNumber: giftOrder.trackingNumber,
          trackingUrl: giftOrder.trackingUrl,
          deliveryPayload: giftOrder.status === "delivered" && giftOrder.deliveryPayloadCiphertext
            ? decryptGiftSecret(giftOrder.deliveryPayloadCiphertext)
            : null,
          recipient: isAdmin
            ? recipient
            : {
                recipientName: recipient.recipientName,
                countryCode: recipient.countryCode,
                state: recipient.state,
                city: recipient.city,
              },
          ...(isAdmin ? { buyerName, buyerEmail } : {}),
          events: (eventsByOrder.get(giftOrder.id) ?? []).map((event) => ({
            id: event.id,
            previousStatus: event.previousStatus,
            status: event.status,
            note: event.note,
            createdAt: event.createdAt.toISOString(),
          })),
        };
      }),
    });
  } catch (error) {
    if (error instanceof GiftRecipientEncryptionConfigError) {
      return NextResponse.json({ error: "Secure gift-order access is not configured. Please contact support." }, { status: 503 });
    }
    console.error("gift orders GET error:", error);
    return NextResponse.json({ error: "Could not load gift orders." }, { status: 500 });
  }
}
