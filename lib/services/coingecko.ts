import type {
  CoinGeckoSimplePrice,
  CoinGeckoSearchResult,
  CoinGeckoSearchCoin,
  CoinGeckoMarketData,
  CoinGeckoOHLC,
  OHLCDays,
} from '@/types/coingecko';
import type { Result } from '@/types/finnhub';

const COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3';
const MAX_REQUESTS_PER_MINUTE = 30;

// Rate limiter: sliding window of request timestamps
const requestTimestamps: number[] = [];

function checkRateLimit(): boolean {
  const now = Date.now();
  while (requestTimestamps.length > 0 && requestTimestamps[0]! <= now - 60_000) {
    requestTimestamps.shift();
  }
  if (requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    return false;
  }
  requestTimestamps.push(now);
  return true;
}

function getApiKey(): string {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) {
    throw new Error('COINGECKO_API_KEY environment variable is not set');
  }
  return key;
}

async function coingeckoFetch<T>(endpoint: string, params?: Record<string, string>): Promise<Result<T>> {
  if (!checkRateLimit()) {
    return { success: false, error: 'Rate limit exceeded: max 30 requests per minute' };
  }

  const url = new URL(`${COINGECKO_BASE_URL}${endpoint}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }

  try {
    const response = await fetch(url.toString(), {
      headers: { 'x-cg-demo-api-key': getApiKey() },
    });

    if (!response.ok) {
      return { success: false, error: `CoinGecko API error: ${response.status} ${response.statusText}` };
    }

    const data = (await response.json()) as T;
    return { success: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: `CoinGecko request failed: ${message}` };
  }
}

/**
 * Mapping of common ticker symbols to CoinGecko coin IDs.
 * CoinGecko uses slugified names (e.g., "bitcoin") instead of ticker symbols (e.g., "BTC").
 */
export const TICKER_TO_COINGECKO_ID: Record<string, string> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  BNB: 'binancecoin',
  XRP: 'ripple',
  ADA: 'cardano',
  SOL: 'solana',
  DOGE: 'dogecoin',
  DOT: 'polkadot',
  MATIC: 'matic-network',
  SHIB: 'shiba-inu',
  TRX: 'tron',
  DAI: 'dai',
  UNI: 'uniswap',
  AVAX: 'avalanche-2',
  LINK: 'chainlink',
  ATOM: 'cosmos',
  LTC: 'litecoin',
  ETC: 'ethereum-classic',
  XLM: 'stellar',
  BCH: 'bitcoin-cash',
  ALGO: 'algorand',
  FIL: 'filecoin',
  VET: 'vechain',
  ICP: 'internet-computer',
  NEAR: 'near',
  APT: 'aptos',
  ARB: 'arbitrum',
  OP: 'optimism',
  USDT: 'tether',
  USDC: 'usd-coin',
  BUSD: 'binance-usd',
  AAVE: 'aave',
  GRT: 'the-graph',
  MKR: 'maker',
  SNX: 'havven',
  CRV: 'curve-dao-token',
  SAND: 'the-sandbox',
  MANA: 'decentraland',
  AXS: 'axie-infinity',
  FTM: 'fantom',
  HBAR: 'hedera-hashgraph',
  XTZ: 'tezos',
  THETA: 'theta-token',
  EOS: 'eos',
  RUNE: 'thorchain',
  FLOW: 'flow',
  ZEC: 'zcash',
  NEO: 'neo',
  CAKE: 'pancakeswap-token',
  CRO: 'crypto-com-chain',
  PEPE: 'pepe',
};

/**
 * Resolve a ticker symbol to a CoinGecko coin ID.
 * Checks the static mapping first, falls back to search API.
 */
export async function resolveTickerToCoinId(ticker: string): Promise<Result<string>> {
  const upper = ticker.toUpperCase();
  const mapped = TICKER_TO_COINGECKO_ID[upper];
  if (mapped) {
    return { success: true, data: mapped };
  }

  // Fallback: search CoinGecko for the ticker
  const searchResult = await searchCoins(upper);
  if (!searchResult.success || !searchResult.data || searchResult.data.length === 0) {
    return { success: false, error: `Could not resolve ticker "${ticker}" to a CoinGecko coin ID` };
  }

  // Find exact symbol match (case-insensitive)
  const exactMatch = searchResult.data.find(
    (coin) => coin.symbol.toUpperCase() === upper,
  );
  const coinId = exactMatch ? exactMatch.id : searchResult.data[0]!.id;
  return { success: true, data: coinId };
}

/**
 * Get current price for one or more coins by CoinGecko ID.
 * Includes 24h change, volume, and market cap.
 */
export async function getCoinPrice(
  coinIds: string | string[],
): Promise<Result<CoinGeckoSimplePrice>> {
  const ids = Array.isArray(coinIds) ? coinIds.join(',') : coinIds;
  return coingeckoFetch<CoinGeckoSimplePrice>('/simple/price', {
    ids,
    vs_currencies: 'usd',
    include_24hr_change: 'true',
    include_24hr_vol: 'true',
    include_market_cap: 'true',
  });
}

/**
 * Search for coins by query string.
 * Returns a flat array of search results.
 */
export async function searchCoins(query: string): Promise<Result<CoinGeckoSearchCoin[]>> {
  const result = await coingeckoFetch<CoinGeckoSearchResult>('/search', { query });
  if (!result.success || !result.data) {
    return { success: false, error: result.error };
  }
  return { success: true, data: result.data.coins };
}

/**
 * Get detailed market data for a coin by CoinGecko ID.
 */
export async function getCoinMarketData(coinId: string): Promise<Result<CoinGeckoMarketData>> {
  return coingeckoFetch<CoinGeckoMarketData>(`/coins/${coinId}`, {
    localization: 'false',
    tickers: 'false',
    market_data: 'true',
    community_data: 'false',
    developer_data: 'false',
    sparkline: 'false',
  });
}

/**
 * Get OHLC candle data for a coin by CoinGecko ID.
 * @param coinId - CoinGecko coin ID (e.g., "bitcoin")
 * @param days - Number of days (1, 7, 14, 30, 90, 180, 365)
 * @returns Array of [timestamp, open, high, low, close] tuples
 */
export async function getCoinOHLC(
  coinId: string,
  days: OHLCDays,
): Promise<Result<CoinGeckoOHLC>> {
  return coingeckoFetch<CoinGeckoOHLC>(`/coins/${coinId}/ohlc`, {
    vs_currency: 'usd',
    days: days.toString(),
  });
}
