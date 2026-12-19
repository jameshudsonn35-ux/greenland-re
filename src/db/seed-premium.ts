import "dotenv/config";
import { db, pool } from "./index";
import { premiumCategories, premiumPlans, premiumServices } from "./schema";
import { PREMIUM_CATALOG_CATEGORIES } from "./premium-catalog-data";

async function seedPremiumCatalog(): Promise<void> {
  let planCount = 0;

  for (const categoryData of PREMIUM_CATALOG_CATEGORIES) {
    const [category] = await db
      .insert(premiumCategories)
      .values({
        slug: categoryData.slug,
        name: categoryData.name,
        description: categoryData.description,
        icon: categoryData.icon,
        sortOrder: categoryData.sortOrder,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: premiumCategories.slug,
        set: {
          name: categoryData.name,
          description: categoryData.description,
          icon: categoryData.icon,
          sortOrder: categoryData.sortOrder,
          updatedAt: new Date(),
        },
      })
      .returning({ id: premiumCategories.id });

    for (const serviceData of categoryData.services) {
      const [service] = await db
        .insert(premiumServices)
        .values({
          categoryId: category.id,
          code: serviceData.code,
          slug: serviceData.slug,
          name: serviceData.name,
          shortDescription: serviceData.shortDescription,
          description: serviceData.description,
          imageUrl: serviceData.imageUrl,
          icon: serviceData.icon,
          color: serviceData.color,
          recipientTypes: serviceData.recipientTypes,
          eligibilityRules: serviceData.eligibilityRules,
          restrictions: serviceData.restrictions,
          activationGuide: serviceData.activationGuide,
          fulfillmentMethod: "manual_fulfillment",
          isActive: true,
          isFeatured: serviceData.featured ?? false,
          sortOrder: serviceData.sortOrder,
        })
        .onConflictDoUpdate({
          target: premiumServices.code,
          set: {
            categoryId: category.id,
            slug: serviceData.slug,
            name: serviceData.name,
            shortDescription: serviceData.shortDescription,
            description: serviceData.description,
            imageUrl: serviceData.imageUrl,
            icon: serviceData.icon,
            color: serviceData.color,
            recipientTypes: serviceData.recipientTypes,
            eligibilityRules: serviceData.eligibilityRules,
            restrictions: serviceData.restrictions,
            activationGuide: serviceData.activationGuide,
            fulfillmentMethod: "manual_fulfillment",
            isFeatured: serviceData.featured ?? false,
            sortOrder: serviceData.sortOrder,
            updatedAt: new Date(),
          },
        })
        .returning({ id: premiumServices.id });

      for (const planData of serviceData.plans) {
        await db
          .insert(premiumPlans)
          .values({
            serviceId: service.id,
            code: planData.code,
            name: planData.name,
            durationValue: planData.durationValue,
            durationUnit: planData.durationUnit,
            durationLabel: planData.durationLabel,
            currencyCode: planData.currencyCode,
            priceCents: planData.priceCents,
            compareAtCents: planData.compareAtCents ?? null,
            serviceFeeCents: planData.serviceFeeCents ?? 0,
            recipientFields: planData.recipientFields,
            supportedRegions: planData.supportedRegions ?? [],
            instructions: planData.instructions,
            estimatedFulfillmentMinutes: planData.estimatedFulfillmentMinutes,
            maxQuantity: planData.maxQuantity ?? 1,
            isActive: true,
            isFeatured: planData.featured ?? false,
            sortOrder: planData.sortOrder,
          })
          .onConflictDoUpdate({
            target: [premiumPlans.serviceId, premiumPlans.code],
            set: {
              name: planData.name,
              durationValue: planData.durationValue,
              durationUnit: planData.durationUnit,
              durationLabel: planData.durationLabel,
              currencyCode: planData.currencyCode,
              priceCents: planData.priceCents,
              compareAtCents: planData.compareAtCents ?? null,
              serviceFeeCents: planData.serviceFeeCents ?? 0,
              recipientFields: planData.recipientFields,
              supportedRegions: planData.supportedRegions ?? [],
              instructions: planData.instructions,
              estimatedFulfillmentMinutes: planData.estimatedFulfillmentMinutes,
              maxQuantity: planData.maxQuantity ?? 1,
              isFeatured: planData.featured ?? false,
              sortOrder: planData.sortOrder,
              updatedAt: new Date(),
            },
          });
        planCount += 1;
      }
    }
  }

  console.info(`Seeded ${PREMIUM_CATALOG_CATEGORIES.length} premium categories and ${planCount} plans.`);
}

seedPremiumCatalog()
  .catch((error: unknown) => {
    console.error("Premium catalog seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
