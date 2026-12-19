import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categoryAttributes, listings, listingAttributeValues } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/format";
import { ProductForm } from "@/components/dashboard/product-form";
import { getActiveMarketplaceCategories } from "@/lib/categories";

export const dynamic = "force-dynamic";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const user = (await getCurrentUser())!;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [item] = await db.select().from(listings).where(eq(listings.id, id)).limit(1);
  if (!item || (item.sellerId !== user.id && user.role !== "admin")) notFound();
  const [categories, values] = await Promise.all([
    getActiveMarketplaceCategories(),
    db
      .select({
        key: categoryAttributes.key,
        value: listingAttributeValues.value,
      })
      .from(listingAttributeValues)
      .innerJoin(categoryAttributes, eq(listingAttributeValues.categoryAttributeId, categoryAttributes.id))
      .where(eq(listingAttributeValues.listingId, item.id)),
  ]);
  return (
    <ProductForm
      initial={item}
      initialAttributes={Object.fromEntries(values.map((value) => [value.key, value.value ?? ""]))}
      categories={categories}
    />
  );
}
