import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { orderDeliveryFiles, orders } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { canManageOrderDelivery, isWebsiteTemplateOrder } from "@/lib/order-delivery";
import { createOrderDeliveryStorageKey, resolveOrderDeliveryStoragePath } from "@/lib/order-delivery-storage";
import { isUuid } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_COUNT = 5;
const MAX_TOTAL_SIZE = 100 * 1024 * 1024;
const PRIVATE_DELIVERY_DIRECTORY = path.join(process.cwd(), ".private", "order-deliveries");

class UploadError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { id: orderId } = await params;
  if (!isUuid(orderId)) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (!canManageOrderDelivery(order, user)) {
    return NextResponse.json({ error: "Only the seller can upload delivery files." }, { status: 403 });
  }
  if (!isWebsiteTemplateOrder(order.listingCategory, order.listingSnapshot?.category)) {
    return NextResponse.json({ error: "File delivery is only available for website-template orders." }, { status: 400 });
  }
  if (order.status !== "paid") {
    return NextResponse.json({ error: "Files can only be uploaded while the order is awaiting delivery." }, { status: 409 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_TOTAL_SIZE + 1024 * 1024) {
    return NextResponse.json({ error: "The total upload must be no larger than 100 MB." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid file upload request." }, { status: 400 });
  }

  const uploaded = formData.getAll("files");
  if (uploaded.length === 0 || uploaded.length > MAX_FILE_COUNT || uploaded.some((file) => !(file instanceof File))) {
    return NextResponse.json({ error: "Choose between 1 and 5 ZIP or PDF files." }, { status: 400 });
  }

  let totalSize = 0;
  const files: Array<{
    id: string;
    originalName: string;
    storageKey: string;
    mimeType: string;
    sizeBytes: number;
    bytes: Buffer;
  }> = [];

  for (const upload of uploaded) {
    if (!(upload instanceof File)) continue;
    const extension = path.extname(upload.name).toLowerCase();
    if (![".zip", ".pdf"].includes(extension) || upload.size < 1) {
      return NextResponse.json({ error: "Upload website source files as ZIP archives or PDF documents." }, { status: 400 });
    }

    totalSize += upload.size;
    if (totalSize > MAX_TOTAL_SIZE) {
      return NextResponse.json({ error: "The total upload must be no larger than 100 MB." }, { status: 413 });
    }

    let bytes: Buffer;
    try {
      bytes = Buffer.from(await upload.arrayBuffer());
    } catch {
      return NextResponse.json({ error: "An uploaded file could not be read." }, { status: 400 });
    }

    const isZip = extension === ".zip" && bytes.length >= 4 &&
      bytes[0] === 0x50 && bytes[1] === 0x4b &&
      [0x03, 0x05, 0x07].includes(bytes[2]) &&
      [0x04, 0x06, 0x08].includes(bytes[3]);
    const isPdf = extension === ".pdf" && bytes.subarray(0, 5).toString("ascii") === "%PDF-";
    if (!isZip && !isPdf) {
      return NextResponse.json({ error: "The file contents do not match a valid ZIP archive or PDF." }, { status: 400 });
    }

    const submittedName = upload.name.split(/[\\/]/).pop() ?? "";
    const baseName = submittedName
      .slice(0, -extension.length)
      .replace(/[^\w .()-]/g, "_")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140) || "website-template";
    const fileId = randomUUID();
    files.push({
      id: fileId,
      originalName: `${baseName}${extension}`,
      storageKey: createOrderDeliveryStorageKey(orderId, fileId, extension),
      mimeType: isZip ? "application/zip" : "application/pdf",
      sizeBytes: bytes.length,
      bytes,
    });
  }

  const savedPaths: string[] = [];
  try {
    for (const file of files) {
      const filePath = resolveOrderDeliveryStoragePath(file.storageKey, orderId, file.id, file.originalName);
      if (!filePath) throw new Error("Generated an invalid delivery file path.");
      await mkdir(path.dirname(filePath), { recursive: true });
      await writeFile(filePath, file.bytes, { flag: "wx" });
      savedPaths.push(filePath);
    }

    const inserted = await db.transaction(async (tx) => {
      const [lockedOrder] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
      if (!lockedOrder) throw new UploadError("Order not found.", 404);
      if (!canManageOrderDelivery(lockedOrder, user)) {
        throw new UploadError("Only the seller can upload delivery files.", 403);
      }
      if (!isWebsiteTemplateOrder(lockedOrder.listingCategory, lockedOrder.listingSnapshot?.category)) {
        throw new UploadError("File delivery is only available for website-template orders.", 400);
      }
      if (lockedOrder.status !== "paid") {
        throw new UploadError("Files can only be uploaded while the order is awaiting delivery.", 409);
      }

      const existingFiles = await tx
        .select({ sizeBytes: orderDeliveryFiles.sizeBytes })
        .from(orderDeliveryFiles)
        .where(eq(orderDeliveryFiles.orderId, orderId));
      const existingSize = existingFiles.reduce((total, file) => total + file.sizeBytes, 0);
      if (existingFiles.length + files.length > MAX_FILE_COUNT || existingSize + totalSize > MAX_TOTAL_SIZE) {
        throw new UploadError("An order can have up to 5 delivery files and 100 MB total.", 413);
      }

      return tx.insert(orderDeliveryFiles).values(
        files.map(({ id, originalName, storageKey, mimeType, sizeBytes }) => ({
          id,
          orderId,
          originalName,
          storageKey,
          mimeType,
          sizeBytes,
        })),
      ).returning({
        id: orderDeliveryFiles.id,
        originalName: orderDeliveryFiles.originalName,
        sizeBytes: orderDeliveryFiles.sizeBytes,
        createdAt: orderDeliveryFiles.createdAt,
      });
    });

    return NextResponse.json({
      files: inserted.map((file) => ({ ...file, createdAt: file.createdAt.toISOString() })),
    }, { status: 201 });
  } catch (error) {
    for (const filePath of savedPaths) {
      try {
        await unlink(filePath);
      } catch (cleanupError) {
        console.error("Could not remove an unreferenced order delivery upload.", cleanupError);
      }
    }
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Could not save order delivery files.", error);
    return NextResponse.json({ error: "The delivery files could not be saved." }, { status: 500 });
  }
}
