import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { p2pOffers } from "@/db/schema";
import { PublicShell } from "@/components/layout/public-shell";
import { CryptoP2pClient, type P2pOfferRow } from "@/components/crypto/crypto-p2p-client";
import { getActiveP2pAssets } from "@/lib/p2p-assets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Crypto P2P Preview",
  description: "Preview Greenland's peer-to-peer crypto trade flow. Crypto transfers happen directly between traders; Greenland does not provide custodial escrow.",
};

export default async function CryptoP2pPage() {
  const [rows, assets] = await Promise.all([
    db
      .select({
        id: p2pOffers.id,
        merchantName: p2pOffers.merchantName,
        merchantInitials: p2pOffers.merchantInitials,
        merchantColor: p2pOffers.merchantColor,
        side: p2pOffers.side,
        asset: p2pOffers.asset,
        fiatCurrency: p2pOffers.fiatCurrency,
        pricePerUnit: p2pOffers.pricePerUnit,
        minAmount: p2pOffers.minAmount,
        maxAmount: p2pOffers.maxAmount,
        availableAmount: p2pOffers.availableAmount,
        paymentMethod: p2pOffers.paymentMethod,
        completionRate: p2pOffers.completionRate,
        tradesCount: p2pOffers.tradesCount,
        isVerified: p2pOffers.isVerified,
        terms: p2pOffers.terms,
        network: p2pOffers.network,
        paymentInstructions: p2pOffers.paymentInstructions,
        receiveAddress: p2pOffers.receiveAddress,
      })
      .from(p2pOffers)
      .where(eq(p2pOffers.status, "active"))
      .orderBy(asc(p2pOffers.pricePerUnit)),
    getActiveP2pAssets(),
  ]);
  const activeAssets = new Map(
    assets.map((asset) => [asset.symbol, { ...asset, networkCodes: new Set(asset.networks.map((network) => network.code)) }])
  );

  const offers: P2pOfferRow[] = rows.flatMap(
    ({ paymentInstructions: _paymentInstructions, receiveAddress, network, ...offer }) => {
      const asset = activeAssets.get(offer.asset);
      if (!asset || !asset.networkCodes.has(network)) return [];
      if (offer.side === "sell" && _paymentInstructions.trim().length < 5) return [];
      if (offer.side !== "sell" && (offer.side !== "buy" || !receiveAddress?.trim())) return [];
      return [{ ...offer, assetName: asset.name, assetLogoUrl: asset.logoUrl }];
    }
  );

  return (
    <PublicShell>
      <CryptoP2pClient offers={offers} assets={assets} />
    </PublicShell>
  );
}
