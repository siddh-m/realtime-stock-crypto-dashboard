// Normalized API response types for the BFF layer

export interface NormalizedQuote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  volume: number;
  timestamp: number;
}

export interface SearchResult {
  symbol: string;
  name: string;
  type: 'stock' | 'crypto';
  exchange?: string;
}

export interface OHLCVCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface AssetDetail {
  symbol: string;
  name: string;
  type: 'stock' | 'crypto';
  price: number;
  change: number;
  changePercent: number;
  high24h: number;
  low24h: number;
  volume: number;
  marketCap: number;
  /** Stocks: 52-week high. Crypto: all-time high. */
  yearHighOrAth: number;
  /** Stocks: 52-week low. Crypto: all-time low. */
  yearLowOrAtl: number;
  /** Logo/image URL */
  logoUrl?: string;
  /** Exchange (stocks) */
  exchange?: string;
  /** Industry (stocks) */
  industry?: string;
}

export interface WatchlistAsset {
  id: string;
  symbol: string;
  name: string;
  type: 'STOCK' | 'CRYPTO';
  currentPrice: number;
}

export interface WatchlistItemData {
  id: string;
  watchlistId: string;
  assetId: string;
  addedAt: string;
  asset: WatchlistAsset;
}

export interface WatchlistData {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
  items: WatchlistItemData[];
}

export interface AlertData {
  id: string;
  assetId: string;
  symbol: string;
  name: string;
  type: 'stock' | 'crypto';
  targetPrice: number;
  condition: 'ABOVE' | 'BELOW';
  isTriggered: boolean;
  isActive: boolean;
  currentPrice: number;
  createdAt: string;
  triggeredAt: string | null;
}
