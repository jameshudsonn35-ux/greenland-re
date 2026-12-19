import { asc, desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { orderMessages, orders, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { MessagesInbox } from "@/components/dashboard/messages-inbox";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = (await getCurrentUser())!;
  const myOrders = await db
    .select()
    .from(orders)
    .where(or(eq(orders.buyerId, user.id), eq(orders.sellerId, user.id)))
    .orderBy(desc(orders.updatedAt))
    .limit(20);

  const threads = await Promise.all(
    myOrders.map(async (o) => {
      const otherId = o.buyerId === user.id ? o.sellerId : o.buyerId;
      const otherQuery = otherId
        ? db.select().from(users).where(eq(users.id, otherId)).limit(1)
        : Promise.resolve([]);
      const [[other], msgs] = await Promise.all([
        otherQuery,
        db
          .select({
            id: orderMessages.id,
            senderId: orderMessages.senderId,
            senderRole: orderMessages.senderRole,
            body: orderMessages.body,
            createdAt: orderMessages.createdAt,
            senderName: users.name,
          })
          .from(orderMessages)
          .innerJoin(users, eq(orderMessages.senderId, users.id))
          .where(eq(orderMessages.orderId, o.id))
          .orderBy(asc(orderMessages.createdAt)),
      ]);
      return {
        orderId: o.id,
        orderNumber: o.orderNumber,
        title: o.listingTitle,
        counterparty: other?.storeName ?? other?.name ?? "Deleted account",
        counterpartyAvatarPicture: other?.avatarPicture ?? null,
        counterpartyAvatarColor: other?.avatarColor,
        status: o.status,
        messages: msgs.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })),
      };
    })
  );

  return <MessagesInbox threads={threads} currentUserId={user.id} heading="Messages" />;
}
