// CoinGecko API response types

/** Response from /simple/price endpoint */
export interface CoinGeckoSimplePrice {
  [coinId: string]: {
    usd: number;
    usd_24h_change?: number;
    usd_24h_vol?: number;
    usd_market_cap?: number;
  };
}

/** Single search result from /search endpoint */
export interface CoinGeckoSearchCoin {
  id: string;
  name: string;
  api_symbol: string;
  symbol: string;
  market_cap_rank: number | null;
  thumb: string;
  large: string;
}

/** Response from /search endpoint */
export interface CoinGeckoSearchResult {
  coins: CoinGeckoSearchCoin[];
}

/** Response from /coins/{id} (market_data subset) */
export interface CoinGeckoMarketData {
  id: string;
  symbol: string;
  name: string;
  image: {
    thumb: string;
    small: string;
    large: string;
  };
  market_data: {
    current_price: { usd: number };
    market_cap: { usd: number };
    total_volume: { usd: number };
    high_24h: { usd: number };
    low_24h: { usd: number };
    price_change_24h: number;
    price_change_percentage_24h: number;
    ath: { usd: number };
    ath_date: { usd: string };
    atl: { usd: number };
    atl_date: { usd: string };
    circulating_supply: number;
    total_supply: number | null;
    max_supply: number | null;
  };
}

/**
 * Response from /coins/{id}/ohlc endpoint.
 * Each entry is a tuple: [timestamp, open, high, low, close]
 */
export type CoinGeckoOHLC = [number, number, number, number, number][];

/** Valid day ranges for CoinGecko OHLC endpoint */
export type OHLCDays = 1 | 7 | 14 | 30 | 90 | 180 | 365;
