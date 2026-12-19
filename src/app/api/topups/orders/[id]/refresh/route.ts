import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { serviceOrders, topupOrders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { TopupProviderError } from "@/lib/topups/provider";
import { syncTopupOrder } from "@/lib/topups/order-sync";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;

  const [record] = await db
    .select({ topup: topupOrders })
    .from(serviceOrders)
    .innerJoin(topupOrders, eq(topupOrders.serviceOrderId, serviceOrders.id))
    .where(and(
      eq(serviceOrders.id, id),
      eq(serviceOrders.userId, user.id),
      eq(serviceOrders.serviceType, "topup"),
    ))
    .limit(1);
  if (!record) return NextResponse.json({ error: "Top-up order not found." }, { status: 404 });

  if (["completed", "failed"].includes(record.topup.status)) {
    return NextResponse.json({ status: record.topup.status });
  }

  try {
    const status = await syncTopupOrder(id);
    return NextResponse.json({ status });
  } catch (error) {
    if (error instanceof TopupProviderError) {
      return NextResponse.json({ error: "Could not refresh the provider status. Try again later." }, { status: 502 });
    }
    console.error("Top-up status refresh failed:", error);
    return NextResponse.json({ error: "Could not refresh this top-up order." }, { status: 500 });
  }
}
