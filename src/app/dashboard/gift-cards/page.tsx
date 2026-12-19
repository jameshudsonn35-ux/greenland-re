import { and, asc, desc, eq, gt } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { giftCardBrands, giftCardOffers, serviceOrders, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { GiftCardsClient } from "@/components/dashboard/gift-cards-client";
import { getCountries } from "@/lib/geo-data";

export const dynamic = "force-dynamic";

export default async function DashboardGiftCardsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/gift-cards");

  const [offerRows, orderRows, brands, countries] = await Promise.all([
    db
      .select({
        offer: giftCardOffers,
        storeName: users.storeName,
        name: users.name,
        avatarPicture: users.avatarPicture,
        avatarColor: users.avatarColor,
        brandSlug: giftCardBrands.slug,
        imageUrl: giftCardBrands.imageUrl,
      })
      .from(giftCardOffers)
      .innerJoin(users, eq(giftCardOffers.sellerId, users.id))
      .innerJoin(giftCardBrands, eq(giftCardOffers.brandId, giftCardBrands.id))
      .where(and(eq(giftCardOffers.status, "active"), eq(giftCardBrands.isActive, true), gt(giftCardOffers.stock, 0)))
      .orderBy(desc(giftCardOffers.createdAt)),
    db
      .select()
      .from(serviceOrders)
      .where(and(eq(serviceOrders.userId, user.id), eq(serviceOrders.serviceType, "giftcard")))
      .orderBy(desc(serviceOrders.createdAt)),
    db
      .select({ slug: giftCardBrands.slug, name: giftCardBrands.name, category: giftCardBrands.category, imageUrl: giftCardBrands.imageUrl })
      .from(giftCardBrands)
      .where(eq(giftCardBrands.isActive, true))
      .orderBy(asc(giftCardBrands.sortOrder), asc(giftCardBrands.name)),
    getCountries(),
  ]);

  return (
    <GiftCardsClient
      offers={offerRows.map((r) => ({
        ...r.offer,
        brandSlug: r.brandSlug,
        imageUrl: r.imageUrl,
        sellerName: r.storeName ?? r.name,
        sellerAvatarName: r.name,
        sellerAvatarPicture: r.avatarPicture,
        sellerAvatarColor: r.avatarColor,
      }))}
      brands={brands}
      countries={countries}
      initialOrders={orderRows.map((o) => {
        const details = (o.details ?? {}) as Record<string, unknown>;
        return {
          ...o,
          details,
          deliveryPayload: details.revealed === true ? o.deliveryPayload : "",
          createdAt: o.createdAt.toISOString(),
        };
      })}
    />
  );
}
