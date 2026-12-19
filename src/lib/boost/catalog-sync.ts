import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { boostProviders, boostServiceMappings } from "@/db/schema";
import { fetchProviderCatalog, getBoostPriceMarginPercent } from "@/lib/boost/provider";

const PLATFORM_CODES = ["instagram", "tiktok", "youtube", "facebook", "x", "telegram", "linkedin"] as const;
const SERVICE_TYPES = ["followers", "likes", "views", "comments", "subscribers", "shares", "other"] as const;

function classifyService(name: string, category: string) {
  const text = `${name} ${category}`.toLowerCase();
  const platformCode = /\b(instagram|insta|ig)\b/.test(text) ? "instagram"
    : /\btiktok\b/.test(text) ? "tiktok"
      : /\b(youtube|yt)\b/.test(text) ? "youtube"
        : /\bfacebook\b/.test(text) ? "facebook"
          : /\b(x|twitter|tweet)\b/.test(text) ? "x"
            : /\btelegram\b/.test(text) ? "telegram"
              : /\blinkedin\b/.test(text) ? "linkedin"
                : "unclassified";
  const serviceType = SERVICE_TYPES.find((type) => type !== "other" && text.includes(type)) ?? "other";
  return { platformCode, serviceType };
}

export async function syncBoostCatalog() {
  const marginPercent = getBoostPriceMarginPercent();
  const [provider] = await db
    .select()
    .from(boostProviders)
    .where(eq(boostProviders.slug, "justanotherpanel"))
    .limit(1);
  if (!provider || !provider.isEnabled) {
    throw new Error("The JustAnotherPanel provider record is missing or disabled. Run the boost seed first.");
  }

  const [catalog, currentRows] = await Promise.all([
    fetchProviderCatalog(),
    db.select().from(boostServiceMappings).where(eq(boostServiceMappings.providerId, provider.id)),
  ]);
  const existingByCode = new Map(currentRows.map((row) => [row.providerProductCode, row]));
  const serviceCodes = new Set(catalog.services.map((service) => service.id));
  const activeRows = currentRows.filter((row) => row.isActive);
  const vanishedActive = activeRows.filter((row) => !serviceCodes.has(row.providerProductCode));
  if (activeRows.length >= 10 && vanishedActive.length > activeRows.length / 2) {
    throw new Error("More than half of the active services disappeared. No catalogue changes were made; review the provider response first.");
  }

  const now = new Date();
  const stats = { imported: 0, updated: 0, unchanged: 0, deactivated: vanishedActive.length };
  await db.transaction(async (tx) => {
    for (const service of catalog.services) {
      const previous = existingByCode.get(service.id);
      const classification = classifyService(service.name, service.category);
      const identityChanged = previous !== undefined && (
        previous.providerServiceName !== service.name
        || previous.minQuantity !== service.minQuantity
        || previous.maxQuantity !== service.maxQuantity
      );
      const oldRate = previous ? Number(previous.providerRate) : 0;
      const newRate = Number(service.ratePerThousand);
      const suspiciousPriceChange = previous !== undefined && oldRate > 0
        && (newRate > oldRate * 2 || newRate < oldRate / 2);

      const values = {
        providerId: provider.id,
        providerProductCode: service.id,
        providerServiceName: service.name,
        providerCategory: service.category,
        platformCode: classification.platformCode,
        serviceType: classification.serviceType,
        providerRate: service.ratePerThousand,
        currencyCode: catalog.currency,
        minQuantity: service.minQuantity,
        maxQuantity: service.maxQuantity,
        refillSupported: service.refillSupported,
        cancelSupported: service.cancelSupported,
        lastSyncedAt: now,
        updatedAt: now,
      };

      if (!previous) {
        await tx.insert(boostServiceMappings).values(values).onConflictDoNothing({
          target: [boostServiceMappings.providerId, boostServiceMappings.providerProductCode],
        });
        stats.imported++;
        continue;
      }

      const needsReview = identityChanged || suspiciousPriceChange;
      await tx
        .update(boostServiceMappings)
        .set({
          providerServiceName: values.providerServiceName,
          providerCategory: values.providerCategory,
          providerRate: values.providerRate,
          currencyCode: values.currencyCode,
          minQuantity: values.minQuantity,
          maxQuantity: values.maxQuantity,
          refillSupported: values.refillSupported,
          cancelSupported: values.cancelSupported,
          ...(needsReview ? {
            isActive: false,
            policyStatus: "pending_review",
            testStatus: "untested",
          } : {}),
          lastSyncedAt: now,
          updatedAt: now,
        })
        .where(and(
          eq(boostServiceMappings.providerId, provider.id),
          eq(boostServiceMappings.providerProductCode, service.id),
        ));
      if (needsReview) stats.updated++;
      else stats.unchanged++;
    }

    for (const missing of vanishedActive) {
      await tx
        .update(boostServiceMappings)
        .set({ isActive: false, updatedAt: now })
        .where(eq(boostServiceMappings.id, missing.id));
    }
  });

  return {
    ...stats,
    provider: provider.name,
    currency: catalog.currency,
    sellMarginPercent: marginPercent,
  };
}

export function inferBoostServiceClassification(name: string, category: string) {
  return classifyService(name, category);
}
