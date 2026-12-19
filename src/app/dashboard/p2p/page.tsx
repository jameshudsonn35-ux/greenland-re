import { and, asc, desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { p2pOffers, serviceOrders, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { P2pAppClient } from "@/components/dashboard/p2p-app-client";
import { getActiveP2pAssets } from "@/lib/p2p-assets";
import { isPaidSellerPlan } from "@/lib/p2p-config";
import { expirePendingP2pOrders } from "@/lib/p2p-trades";
import { getCountries } from "@/lib/geo-data";

export const dynamic = "force-dynamic";

export default async function DashboardP2pPage() {
  const user = (await getCurrentUser())!;
  await expirePendingP2pOrders();
  const [offers, orders, assets, countries] = await Promise.all([
    db
      .select({
        offer: p2pOffers,
        merchantAvatarPicture: users.avatarPicture,
        profileAvatarColor: users.avatarColor,
      })
      .from(p2pOffers)
      .leftJoin(users, eq(p2pOffers.sellerId, users.id))
      .where(eq(p2pOffers.status, "active"))
      .orderBy(asc(p2pOffers.pricePerUnit)),
    db
      .select()
      .from(serviceOrders)
      .where(
        and(
          eq(serviceOrders.serviceType, "p2p"),
          or(eq(serviceOrders.userId, user.id), eq(serviceOrders.merchantId, user.id))
        )
      )
      .orderBy(desc(serviceOrders.createdAt)),
    getActiveP2pAssets(),
    getCountries(),
  ]);
  const activeAssets = new Map(assets.map((asset) => [asset.symbol, new Set(asset.networks.map((network) => network.code))]));
  const boardOffers = offers
    .filter(({ offer }) => offer.sellerId !== user.id && activeAssets.has(offer.asset))
    .map(({ offer, merchantAvatarPicture, profileAvatarColor }) => {
      const { paymentInstructions, receiveAddress, ...visibleOffer } = offer;
      return {
        ...visibleOffer,
        merchantAvatarPicture,
        merchantColor: profileAvatarColor ?? offer.merchantColor,
        canTrade:
          (activeAssets.get(offer.asset)?.has(offer.network) ?? false) &&
          (offer.side === "sell"
            ? paymentInstructions.trim().length >= 5
            : offer.side === "buy" && /^[A-Za-z0-9:_-]{10,128}$/.test(receiveAddress?.trim() ?? "")),
      };
    });

  return (
    <P2pAppClient
      offers={boardOffers}
      assets={assets}
      countries={countries}
      initialOrders={orders.map((o) => ({ ...o, details: (o.details ?? {}) as Record<string, unknown>, createdAt: o.createdAt.toISOString() }))}
      canPostOffers={isPaidSellerPlan(user.sellerPlan)}
    />
  );
}
