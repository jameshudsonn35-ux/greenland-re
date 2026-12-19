import { ProductForm } from "@/components/dashboard/product-form";
import { getActiveMarketplaceCategories } from "@/lib/categories";

export default async function CreateProductPage() {
  const categories = await getActiveMarketplaceCategories();
  return <ProductForm categories={categories} />;
}
