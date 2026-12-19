import type { ReactNode } from "react";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications, orders } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard/app-shell";

export async function DashboardShellLayout({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  let recentNotifs: {
    id: string;
    category: string;
    title: string;
    body: string;
    url: string;
    isRead: boolean;
    createdAt: string;
  }[] = [];
  let unreadNotifs = 0;
  let activeConvoCount = 0;

  try {
    const [notifRows, [unreadAgg], [orderAgg]] = await Promise.all([
      db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, user.id))
        .orderBy(desc(notifications.createdAt))
        .limit(8),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(notifications)
        .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false))),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(orders)
        .where(
          and(
            or(eq(orders.buyerId, user.id), eq(orders.sellerId, user.id)),
            or(eq(orders.status, "paid"), eq(orders.status, "delivered"))
          )
        ),
    ]);
    recentNotifs = notifRows.map((notification) => ({
      ...notification,
      createdAt: notification.createdAt.toISOString(),
    }));
    unreadNotifs = unreadAgg?.count ?? 0;
    activeConvoCount = orderAgg?.count ?? 0;
  } catch {
    // Keep the dashboard shell available during database bootstrap.
  }

  return (
    <DashboardShell
      user={user}
      initialNotifications={recentNotifs}
      unreadNotificationsCount={unreadNotifs}
      unreadMessagesCount={activeConvoCount}
    >
      {children}
    </DashboardShell>
  );
}
