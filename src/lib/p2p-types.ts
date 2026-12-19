export interface P2pAssetOption {
  symbol: string;
  name: string;
  logoUrl: string;
  color: string;
  networks: Array<{ code: string; name: string }>;
}
