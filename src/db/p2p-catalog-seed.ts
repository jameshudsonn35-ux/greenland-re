export const p2pAssetSeeds = [
  { symbol: "USDT", name: "Tether", logoUrl: "/images/crypto/usdt.svg", color: "#26a17b", isActive: true, sortOrder: 10 },
  { symbol: "BTC", name: "Bitcoin", logoUrl: "/images/crypto/btc.svg", color: "#f7931a", isActive: true, sortOrder: 20 },
  { symbol: "ETH", name: "Ethereum", logoUrl: "/images/crypto/eth.svg", color: "#627eea", isActive: true, sortOrder: 30 },
] as const;

export const p2pNetworkSeeds = [
  { code: "TRC20", name: "Tron (TRC20)", nativeToken: "TRX", isActive: true, sortOrder: 10 },
  { code: "ERC20", name: "Ethereum (ERC20)", nativeToken: "ETH", isActive: true, sortOrder: 20 },
  { code: "Polygon", name: "Polygon", nativeToken: "POL", isActive: true, sortOrder: 30 },
  { code: "BEP20", name: "BNB Smart Chain (BEP20)", nativeToken: "BNB", isActive: true, sortOrder: 40 },
  { code: "Bitcoin", name: "Bitcoin", nativeToken: "BTC", isActive: true, sortOrder: 50 },
  { code: "Ethereum", name: "Ethereum", nativeToken: "ETH", isActive: true, sortOrder: 60 },
  { code: "Arbitrum", name: "Arbitrum One", nativeToken: "ETH", isActive: true, sortOrder: 70 },
  { code: "Optimism", name: "Optimism", nativeToken: "ETH", isActive: true, sortOrder: 80 },
  { code: "Base", name: "Base", nativeToken: "ETH", isActive: true, sortOrder: 90 },
] as const;

export const p2pAssetNetworkSeeds = [
  { assetSymbol: "USDT", networkCode: "TRC20", isActive: true, sortOrder: 10 },
  { assetSymbol: "USDT", networkCode: "ERC20", isActive: true, sortOrder: 20 },
  { assetSymbol: "USDT", networkCode: "Polygon", isActive: true, sortOrder: 30 },
  { assetSymbol: "USDT", networkCode: "BEP20", isActive: true, sortOrder: 40 },
  { assetSymbol: "BTC", networkCode: "Bitcoin", isActive: true, sortOrder: 10 },
  { assetSymbol: "ETH", networkCode: "Ethereum", isActive: true, sortOrder: 10 },
  { assetSymbol: "ETH", networkCode: "Arbitrum", isActive: true, sortOrder: 20 },
  { assetSymbol: "ETH", networkCode: "Optimism", isActive: true, sortOrder: 30 },
  { assetSymbol: "ETH", networkCode: "Base", isActive: true, sortOrder: 40 },
] as const;
