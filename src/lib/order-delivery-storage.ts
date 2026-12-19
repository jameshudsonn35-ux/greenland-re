import path from "node:path";

const PRIVATE_DIRECTORY = path.resolve(process.cwd(), ".private");

export function createOrderDeliveryStorageKey(
  orderId: string,
  fileId: string,
  extension: string,
): string {
  return `order-deliveries/${orderId}/${fileId}${extension}`;
}

export function resolveOrderDeliveryStoragePath(
  storageKey: string,
  orderId: string,
  fileId: string,
  originalName: string,
): string | null {
  const extension = path.extname(originalName).toLowerCase();
  if (!/^order-deliveries\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(zip|pdf)$/i.test(storageKey)) {
    return null;
  }
  if (![".zip", ".pdf"].includes(extension) || storageKey !== createOrderDeliveryStorageKey(orderId, fileId, extension)) {
    return null;
  }

  const filePath = path.resolve(PRIVATE_DIRECTORY, storageKey);
  if (!filePath.startsWith(`${PRIVATE_DIRECTORY}${path.sep}`)) return null;
  return filePath;
}
