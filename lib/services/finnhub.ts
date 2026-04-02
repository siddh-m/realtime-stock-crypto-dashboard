import type {
  FinnhubQuote,
  FinnhubSearchResult,
  FinnhubSearchMatch,
  FinnhubCompanyProfile,
  FinnhubCandles,
  CandleResolution,
  Result,
} from '@/types/finnhub';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';
const MAX_REQUESTS_PER_MINUTE = 60;

// Rate limiter: sliding window of request timestamps
const requestTimestamps: number[] = [];

function checkRateLimit(): boolean {
  const now = Date.now();
  // Remove timestamps older than 60 seconds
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
  const key = process.env.FINNHUB_API_KEY;
  if (!key) {
    throw new Error('FINNHUB_API_KEY environment variable is not set');
  }
  return key;
}

async function finnhubFetch<T>(endpoint: string, params: Record<string, string>): Promise<Result<T>> {
  if (!checkRateLimit()) {
    return { success: false, error: 'Rate limit exceeded: max 60 requests per minute' };
  }

  const url = new URL(`${FINNHUB_BASE_URL}${endpoint}`);
  url.searchParams.set('token', getApiKey());
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  try {
    const response = await fetch(url.toString());

    if (!response.ok) {
      return { success: false, error: `Finnhub API error: ${response.status} ${response.statusText}` };
    }

    const data = (await response.json()) as T;
    return { success: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: `Finnhub request failed: ${message}` };
  }
}

/**
 * Get real-time quote for a stock symbol.
 */
export async function getQuote(symbol: string): Promise<Result<FinnhubQuote>> {
  return finnhubFetch<FinnhubQuote>('/quote', { symbol: symbol.toUpperCase() });
}

/**
 * Search for stock symbols by name or ticker.
 */
export async function searchSymbol(query: string): Promise<Result<FinnhubSearchMatch[]>> {
  const result = await finnhubFetch<FinnhubSearchResult>('/search', { q: query });
  if (!result.success || !result.data) {
    return { success: false, error: result.error };
  }
  return { success: true, data: result.data.result };
}

/**
 * Get company profile for a stock symbol.
 */
export async function getCompanyProfile(symbol: string): Promise<Result<FinnhubCompanyProfile>> {
  return finnhubFetch<FinnhubCompanyProfile>('/stock/profile2', { symbol: symbol.toUpperCase() });
}

/**
 * Get candlestick (OHLCV) data for a stock symbol.
 * @param symbol - Stock ticker symbol
 * @param resolution - Candle resolution: 1, 5, 15, 30, 60, D, W, M
 * @param from - UNIX timestamp for start of range
 * @param to - UNIX timestamp for end of range
 */
export async function getCandles(
  symbol: string,
  resolution: CandleResolution,
  from: number,
  to: number,
): Promise<Result<FinnhubCandles>> {
  const result = await finnhubFetch<FinnhubCandles>('/stock/candle', {
    symbol: symbol.toUpperCase(),
    resolution,
    from: from.toString(),
    to: to.toString(),
  });

  if (!result.success || !result.data) {
    return { success: false, error: result.error };
  }

  if (result.data.s === 'no_data') {
    return { success: false, error: `No candle data available for ${symbol}` };
  }

  return result;
}
