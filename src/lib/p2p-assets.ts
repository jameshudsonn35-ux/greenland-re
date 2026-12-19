import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { p2pAssetNetworks, p2pAssets, p2pNetworks } from "@/db/schema";
import type { P2pAssetOption } from "@/lib/p2p-types";

type P2pQueryExecutor = Pick<typeof db, "select">;

export async function getActiveP2pAssets(): Promise<P2pAssetOption[]> {
  const rows = await db
    .select({
      symbol: p2pAssets.symbol,
      name: p2pAssets.name,
      logoUrl: p2pAssets.logoUrl,
      color: p2pAssets.color,
      networkCode: p2pNetworks.code,
      networkName: p2pNetworks.name,
    })
    .from(p2pAssets)
    .innerJoin(
      p2pAssetNetworks,
      and(eq(p2pAssetNetworks.assetSymbol, p2pAssets.symbol), eq(p2pAssetNetworks.isActive, true))
    )
    .innerJoin(
      p2pNetworks,
      and(eq(p2pNetworks.code, p2pAssetNetworks.networkCode), eq(p2pNetworks.isActive, true))
    )
    .where(eq(p2pAssets.isActive, true))
    .orderBy(asc(p2pAssets.sortOrder), asc(p2pAssetNetworks.sortOrder), asc(p2pNetworks.sortOrder));

  const assets = new Map<string, P2pAssetOption>();
  for (const row of rows) {
    const asset = assets.get(row.symbol) ?? {
      symbol: row.symbol,
      name: row.name,
      logoUrl: row.logoUrl,
      color: row.color,
      networks: [],
    };
    asset.networks.push({ code: row.networkCode, name: row.networkName });
    assets.set(row.symbol, asset);
  }
  return [...assets.values()];
}

export async function isP2pNetworkValid(
  asset: string,
  network: string,
  executor: P2pQueryExecutor = db
): Promise<boolean> {
  const [match] = await executor
    .select({ symbol: p2pAssets.symbol })
    .from(p2pAssets)
    .innerJoin(
      p2pAssetNetworks,
      and(eq(p2pAssetNetworks.assetSymbol, p2pAssets.symbol), eq(p2pAssetNetworks.isActive, true))
    )
    .innerJoin(
      p2pNetworks,
      and(eq(p2pNetworks.code, p2pAssetNetworks.networkCode), eq(p2pNetworks.isActive, true))
    )
    .where(and(eq(p2pAssets.symbol, asset), eq(p2pAssets.isActive, true), eq(p2pNetworks.code, network)))
    .limit(1);

  return Boolean(match);
}
