export function isWebsiteTemplateOrder(listingCategory: string, snapshotCategory?: string | null): boolean {
  const category = `${listingCategory} ${snapshotCategory ?? ""}`.toLowerCase();
  return category.includes("website") && category.includes("template");
}

export function canManageOrderDelivery(
  order: { sellerId: string | null },
  user: { id: string; role: string },
): boolean {
  return order.sellerId === user.id || user.role === "admin";
}

export function canViewOrderDeliveryFiles(
  order: { buyerId: string | null; sellerId: string | null; status: string },
  user: { id: string; role: string },
): boolean {
  return (
    canManageOrderDelivery(order, user) ||
    (order.buyerId === user.id && ["delivered", "completed", "disputed"].includes(order.status))
  );
}
