import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { numberOrders, serviceOrders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import {
  cancelExpiredNumberOrder,
  getNumberOrder,
  NumberOrderError,
  refreshNumberOrder,
} from "@/lib/numbers/orders";
import { NumberProviderError } from "@/lib/numbers/provider";

const actionSchema = z.object({ action: z.literal("cancel") });

function errorResponse(error: unknown) {
  if (error instanceof NumberOrderError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof NumberProviderError) {
    if (error.kind !== "not_configured") console.error("Number order refresh failed:", error.message);
    return NextResponse.json({
      error: error.message,
      retryable: error.kind === "transport" || error.uncertain,
    }, { status: error.kind === "not_configured" ? 503 : 502 });
  }
  console.error("Number order update failed:", error);
  return NextResponse.json({ error: "Could not update the number order." }, { status: 500 });
}

async function findOwnedOrder(id: string, userId: string) {
  const [row] = await db
    .select({ id: serviceOrders.id, status: numberOrders.status })
    .from(serviceOrders)
    .innerJoin(numberOrders, eq(numberOrders.serviceOrderId, serviceOrders.id))
    .where(and(eq(serviceOrders.id, id), eq(serviceOrders.userId, userId)))
    .limit(1);
  if (!row) return { status: 404 as const };
  return { status: 200 as const, orderStatus: row.status };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Number order not found." }, { status: 404 });

  const owned = await findOwnedOrder(id, user.id);
  if (owned.status !== 200) return NextResponse.json({ error: "Number order not found." }, { status: 404 });
  try {
    const order = owned.orderStatus === "completed" || owned.orderStatus === "refunded"
      ? await getNumberOrder(id, user.id)
      : await refreshNumberOrder(id);
    if (!order) return NextResponse.json({ error: "Number order not found." }, { status: 404 });
    return NextResponse.json({ order });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Number order not found." }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid number order action." }, { status: 400 });
  }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Unsupported number order action." }, { status: 400 });

  try {
    const order = await cancelExpiredNumberOrder(id, user.id);
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof NumberOrderError && error.status === 409) {
      try {
        const order = await getNumberOrder(id, user.id);
        return NextResponse.json({ error: error.message, order }, { status: error.status });
      } catch (readError) {
        return errorResponse(readError);
      }
    }
    return errorResponse(error);
  }
}
