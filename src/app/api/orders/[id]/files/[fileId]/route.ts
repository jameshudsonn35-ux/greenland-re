import { readFile, unlink } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { orderDeliveryFiles, orders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  canManageOrderDelivery,
  canViewOrderDeliveryFiles,
  isWebsiteTemplateOrder,
} from "@/lib/order-delivery";
import { resolveOrderDeliveryStoragePath } from "@/lib/order-delivery-storage";
import { isUuid } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

class FileActionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { id: orderId, fileId } = await params;
  if (!isUuid(orderId) || !isUuid(fileId)) {
    return NextResponse.json({ error: "Delivery file not found." }, { status: 404 });
  }

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order || !canViewOrderDeliveryFiles(order, user)) {
    return NextResponse.json({ error: "Delivery file not found." }, { status: 404 });
  }
  if (!isWebsiteTemplateOrder(order.listingCategory, order.listingSnapshot?.category)) {
    return NextResponse.json({ error: "Delivery file not found." }, { status: 404 });
  }

  const [file] = await db
    .select()
    .from(orderDeliveryFiles)
    .where(and(eq(orderDeliveryFiles.id, fileId), eq(orderDeliveryFiles.orderId, order.id)))
    .limit(1);
  if (!file) return NextResponse.json({ error: "Delivery file not found." }, { status: 404 });

  const filePath = resolveOrderDeliveryStoragePath(file.storageKey, order.id, file.id, file.originalName);
  if (!filePath) {
    console.error("Order delivery file has an invalid storage key.", { orderId, fileId });
    return NextResponse.json({ error: "Delivery file is unavailable." }, { status: 500 });
  }

  try {
    const bytes = await readFile(filePath);
    const safeName = file.originalName.replace(/[\r\n"\\]/g, "_");
    return new Response(bytes, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return NextResponse.json({ error: "Delivery file not found." }, { status: 404 });
    }
    console.error("Could not read an order delivery file.", error);
    return NextResponse.json({ error: "Delivery file could not be downloaded." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { id: orderId, fileId } = await params;
  if (!isUuid(orderId) || !isUuid(fileId)) {
    return NextResponse.json({ error: "Delivery file not found." }, { status: 404 });
  }

  try {
    const deletedFile = await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
      if (!order) throw new FileActionError("Order not found.", 404);
      if (!canManageOrderDelivery(order, user)) {
        throw new FileActionError("Only the seller can remove delivery files.", 403);
      }
      if (!isWebsiteTemplateOrder(order.listingCategory, order.listingSnapshot?.category)) {
        throw new FileActionError("File delivery is only available for website-template orders.", 400);
      }
      if (order.status !== "paid") {
        throw new FileActionError("Files can only be removed before the order is delivered.", 409);
      }

      const [file] = await tx
        .select()
        .from(orderDeliveryFiles)
        .where(and(eq(orderDeliveryFiles.id, fileId), eq(orderDeliveryFiles.orderId, order.id)))
        .limit(1);
      if (!file) throw new FileActionError("Delivery file not found.", 404);
      if (!resolveOrderDeliveryStoragePath(file.storageKey, order.id, file.id, file.originalName)) {
        throw new FileActionError("Delivery file is unavailable.", 500);
      }

      await tx.delete(orderDeliveryFiles).where(eq(orderDeliveryFiles.id, file.id));
      return file;
    });

    const filePath = resolveOrderDeliveryStoragePath(
      deletedFile.storageKey,
      orderId,
      deletedFile.id,
      deletedFile.originalName,
    );
    if (!filePath) throw new Error("Deleted delivery file has an invalid storage key.");
    try {
      await unlink(filePath);
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
    }

    return NextResponse.json({ deletedFileId: deletedFile.id });
  } catch (error) {
    if (error instanceof FileActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Could not remove an order delivery file.", error);
    return NextResponse.json({ error: "The delivery file could not be removed." }, { status: 500 });
  }
}
