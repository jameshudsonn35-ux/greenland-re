import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orderMessages, orders, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { MessagesInbox } from "@/components/dashboard/messages-inbox";

export const dynamic = "force-dynamic";

export default async function SellerConversationsPage() {
  const user = (await getCurrentUser())!;
  const myOrders = await db.select().from(orders).where(eq(orders.sellerId, user.id)).orderBy(desc(orders.updatedAt)).limit(20);

  const threads = await Promise.all(
    myOrders.map(async (o) => {
      const buyerQuery = o.buyerId
        ? db.select().from(users).where(eq(users.id, o.buyerId)).limit(1)
        : Promise.resolve([]);
      const [[buyer], msgs] = await Promise.all([
        buyerQuery,
        db
          .select({ id: orderMessages.id, senderId: orderMessages.senderId, senderRole: orderMessages.senderRole, body: orderMessages.body, createdAt: orderMessages.createdAt, senderName: users.name })
          .from(orderMessages)
          .innerJoin(users, eq(orderMessages.senderId, users.id))
          .where(eq(orderMessages.orderId, o.id))
          .orderBy(asc(orderMessages.createdAt)),
      ]);
      return {
        orderId: o.id,
        orderNumber: o.orderNumber,
        title: o.listingTitle,
        counterparty: buyer?.name ?? "Deleted account",
        counterpartyAvatarPicture: buyer?.avatarPicture ?? null,
        counterpartyAvatarColor: buyer?.avatarColor,
        status: o.status,
        messages: msgs.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })),
      };
    })
  );

  return <MessagesInbox threads={threads} currentUserId={user.id} heading="Customer messages" />;
}
