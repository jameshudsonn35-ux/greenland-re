import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, categoryAttributes, listings } from "@/db/schema";

export type CategoryAttributeField = {
  key: string;
  label: string;
  inputType: string;
  options: string[] | Record<string, string> | null;
  isRequired: boolean;
};

export type MarketplaceCategory = {
  id: number;
  parentId: number | null;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  imageUrl: string | null;
  bannerImage: string | null;
  listingCount: number;
  attributes: CategoryAttributeField[];
};

export async function getActiveMarketplaceCategories(): Promise<MarketplaceCategory[]> {
  const rows = await db
    .select({
      id: categories.id,
      parentId: categories.parentId,
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
      icon: categories.icon,
      imageUrl: categories.imageUrl,
      bannerImage: categories.bannerImage,
      attributeId: categoryAttributes.id,
      attributeKey: categoryAttributes.key,
      attributeLabel: categoryAttributes.label,
      attributeInputType: categoryAttributes.inputType,
      attributeOptions: categoryAttributes.options,
      attributeRequired: categoryAttributes.isRequired,
    })
    .from(categories)
    .leftJoin(categoryAttributes, eq(categoryAttributes.categoryId, categories.id))
    .where(and(eq(categories.isActive, true), isNull(categories.deletedAt)))
    .orderBy(asc(categories.sortOrder), asc(categoryAttributes.sortOrder));

  const categoryMap = new Map<number, MarketplaceCategory>();
  for (const row of rows) {
    let category = categoryMap.get(row.id);
    if (!category) {
      category = {
        id: row.id,
        parentId: row.parentId,
        slug: row.slug,
        name: row.name,
        description: row.description,
        icon: row.icon,
        imageUrl: row.imageUrl,
        bannerImage: row.bannerImage,
        listingCount: 0,
        attributes: [],
      };
      categoryMap.set(row.id, category);
    }

    if (row.attributeId !== null) {
      category.attributes.push({
        key: row.attributeKey!,
        label: row.attributeLabel!,
        inputType: row.attributeInputType!,
        options: row.attributeOptions,
        isRequired: row.attributeRequired!,
      });
    }
  }

  const categoriesList = [...categoryMap.values()];
  const counts = await db
    .select({
      categoryId: listings.categoryId,
      count: sql<number>`count(*)::int`,
    })
    .from(listings)
    .where(and(
      eq(listings.status, "active"),
      isNull(listings.deletedAt)
    ))
    .groupBy(listings.categoryId);
  const directCounts = new Map(counts.map((row) => [row.categoryId, row.count]));
  for (const category of categoriesList) {
    category.listingCount = directCounts.get(category.id) ?? 0;
  }
  for (const category of categoriesList) {
    let parentId = category.parentId;
    while (parentId !== null) {
      const parent = categoryMap.get(parentId);
      if (!parent) break;
      parent.listingCount += directCounts.get(category.id) ?? 0;
      parentId = parent.parentId;
    }
  }

  return categoriesList;
}

export async function getActiveMarketplacePlatforms(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ platform: listings.platform })
    .from(listings)
    .innerJoin(categories, eq(listings.categoryId, categories.id))
    .where(and(
      eq(listings.status, "active"),
      eq(categories.isActive, true),
      isNull(categories.deletedAt),
      isNull(listings.deletedAt)
    ))
    .orderBy(asc(listings.platform));

  return rows.flatMap((row) => row.platform ? [row.platform] : []);
}
