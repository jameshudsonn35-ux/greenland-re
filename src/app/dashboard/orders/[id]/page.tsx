import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { orderDeliveryFiles, orderMessages, orders, reviews, users, websiteProjectRequests } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import { canViewOrderDeliveryFiles, isWebsiteTemplateOrder } from "@/lib/order-delivery";
import { OrderRoom } from "@/components/dashboard/order-room";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = (await getCurrentUser())!;
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) notFound();
  if (order.buyerId !== user.id && order.sellerId !== user.id && user.role !== "admin") {
    notFound();
  }
  const isTemplateOrder = isWebsiteTemplateOrder(order.listingCategory, order.listingSnapshot?.category);
  const [linkedProject] = await db
    .select({ reference: websiteProjectRequests.reference })
    .from(websiteProjectRequests)
    .where(eq(websiteProjectRequests.orderId, order.id))
    .limit(1);

  const counterpartyId = order.buyerId === user.id ? order.sellerId : order.buyerId;
  const counterpartyQuery = counterpartyId
    ? db.select().from(users).where(eq(users.id, counterpartyId)).limit(1)
    : Promise.resolve([]);
  const [[counterparty], msgs, existingReview, files] = await Promise.all([
    counterpartyQuery,
    isTemplateOrder
      ? Promise.resolve([])
      : db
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
          .where(eq(orderMessages.orderId, order.id))
          .orderBy(asc(orderMessages.createdAt)),
    db.select({ id: reviews.id }).from(reviews).where(eq(reviews.orderId, order.id)).limit(1),
    db
      .select({
        id: orderDeliveryFiles.id,
        originalName: orderDeliveryFiles.originalName,
        sizeBytes: orderDeliveryFiles.sizeBytes,
        createdAt: orderDeliveryFiles.createdAt,
      })
      .from(orderDeliveryFiles)
      .where(eq(orderDeliveryFiles.orderId, order.id))
      .orderBy(asc(orderDeliveryFiles.createdAt)),
  ]);
  const visibleFiles =
    isTemplateOrder &&
    canViewOrderDeliveryFiles(order, user)
      ? files.map((file) => ({ ...file, createdAt: file.createdAt.toISOString() }))
      : [];

  return (
    <div className="space-y-4">
      <Link href="/dashboard/orders" className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-primary">
        <ArrowLeft className="size-3.5" /> Back to orders
      </Link>
      <OrderRoom
        initialOrder={{
          ...order,
          projectReference: linkedProject?.reference ?? null,
          createdAt: order.createdAt.toISOString(),
        }}
        initialMessages={msgs.map((m) => ({
          ...m,
          createdAt: m.createdAt.toISOString(),
        }))}
        initialDeliveryFiles={visibleFiles}
        currentUserId={user.id}
        currentUserRole={user.role}
        currency={user.preferredCurrency}
        hasReviewed={existingReview.length > 0}
        counterpartyName={counterparty?.storeName ?? counterparty?.name ?? "Deleted account"}
      />
    </div>
  );
}
