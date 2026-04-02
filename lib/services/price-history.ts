import { prisma } from '@/lib/prisma';
import { getCandles } from '@/lib/services/finnhub';
import { getCoinOHLC, resolveTickerToCoinId } from '@/lib/services/coingecko';
import type { CandleResolution } from '@/types/finnhub';
import type { OHLCDays } from '@/types/coingecko';
import type { Result } from '@/types/finnhub';
import type { OHLCVCandle } from '@/types/api';

/** One day in seconds */
const DAY_S = 86400;

/** Staleness threshold: re-fetch if last DB entry is older than this (1 day for daily resolution) */
const STALE_THRESHOLD_S = DAY_S;

/** Map a from/to range to CoinGecko days parameter */
function rangeToCoingeckoDays(fromTs: number, toTs: number): OHLCDays {
  const diffDays = Math.ceil((toTs - fromTs) / DAY_S);
  if (diffDays <= 1) return 1;
  if (diffDays <= 7) return 7;
  if (diffDays <= 14) return 14;
  if (diffDays <= 30) return 30;
  if (diffDays <= 90) return 90;
  if (diffDays <= 180) return 180;
  return 365;
}

/**
 * Fetch OHLCV candles from external API (Finnhub for stocks, CoinGecko for crypto).
 * Returns normalized OHLCVCandle array.
 */
async function fetchFromApi(
  symbol: string,
  type: 'stock' | 'crypto',
  fromTs: number,
  toTs: number,
  resolution: CandleResolution,
): Promise<Result<OHLCVCandle[]>> {
  if (type === 'stock') {
    const result = await getCandles(symbol, resolution, fromTs, toTs);
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Failed to fetch stock candle data' };
    }
    const candles: OHLCVCandle[] = result.data.t.map((t, i) => ({
      time: t,
      open: result.data!.o[i]!,
      high: result.data!.h[i]!,
      low: result.data!.l[i]!,
      close: result.data!.c[i]!,
      volume: result.data!.v[i]!,
    }));
    return { success: true, data: candles };
  }

  // Crypto
  const coinIdResult = await resolveTickerToCoinId(symbol);
  if (!coinIdResult.success || !coinIdResult.data) {
    return { success: false, error: coinIdResult.error ?? 'Failed to resolve coin ID' };
  }
  const days = rangeToCoingeckoDays(fromTs, toTs);
  const result = await getCoinOHLC(coinIdResult.data, days);
  if (!result.success || !result.data) {
    return { success: false, error: result.error ?? 'Failed to fetch crypto OHLC data' };
  }
  const candles: OHLCVCandle[] = result.data.map(([timestamp, open, high, low, close]) => ({
    time: Math.floor(timestamp / 1000),
    open,
    high,
    low,
    close,
  }));
  return { success: true, data: candles };
}

/**
 * Store OHLCV candles in the PriceHistory table.
 * Uses createMany with skipDuplicates for efficient bulk inserts.
 */
async function storeCandles(assetId: string, candles: OHLCVCandle[]): Promise<void> {
  if (candles.length === 0) return;

  await prisma.priceHistory.createMany({
    data: candles.map((c) => ({
      assetId,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: BigInt(Math.floor(c.volume ?? 0)),
      timestamp: new Date(c.time * 1000),
    })),
    skipDuplicates: true,
  });
}

/**
 * Find the asset record by symbol. Returns the asset ID and type, or null if not found.
 */
async function findAsset(symbol: string): Promise<{ id: string; type: 'stock' | 'crypto' } | null> {
  const asset = await prisma.asset.findUnique({
    where: { symbol: symbol.toUpperCase() },
    select: { id: true, type: true },
  });
  if (!asset) return null;
  return { id: asset.id, type: asset.type === 'STOCK' ? 'stock' : 'crypto' };
}

/**
 * Get cached price history from DB for a given asset and time range.
 */
async function getCachedHistory(
  assetId: string,
  fromTs: number,
  toTs: number,
): Promise<OHLCVCandle[]> {
  const records = await prisma.priceHistory.findMany({
    where: {
      assetId,
      timestamp: {
        gte: new Date(fromTs * 1000),
        lte: new Date(toTs * 1000),
      },
    },
    orderBy: { timestamp: 'asc' },
  });

  return records.map((r) => ({
    time: Math.floor(r.timestamp.getTime() / 1000),
    open: Number(r.open),
    high: Number(r.high),
    low: Number(r.low),
    close: Number(r.close),
    volume: Number(r.volume),
  }));
}

/**
 * Get the timestamp of the latest cached entry for an asset, or null if none.
 */
async function getLatestCachedTimestamp(assetId: string): Promise<number | null> {
  const latest = await prisma.priceHistory.findFirst({
    where: { assetId },
    orderBy: { timestamp: 'desc' },
    select: { timestamp: true },
  });
  return latest ? Math.floor(latest.timestamp.getTime() / 1000) : null;
}

/**
 * Get or fetch historical OHLCV data.
 *
 * Strategy:
 * 1. Look up the asset in the DB
 * 2. Check if we have cached data covering the requested range
 * 3. If cache is stale or missing, fetch the gap from the external API and store it
 * 4. Return the full range from DB
 */
export async function getOrFetchHistory(
  symbol: string,
  type: 'stock' | 'crypto',
  fromTs: number,
  toTs: number,
  resolution: CandleResolution = 'D',
): Promise<Result<OHLCVCandle[]>> {
  // Find or skip asset lookup (for sync, asset may not exist yet in DB)
  const asset = await findAsset(symbol);

  if (!asset) {
    // Asset not in DB — fetch directly from API without caching
    return fetchFromApi(symbol, type, fromTs, toTs, resolution);
  }

  // Check staleness: if latest cached entry is recent enough, serve from DB
  const latestTs = await getLatestCachedTimestamp(asset.id);
  const nowTs = Math.floor(Date.now() / 1000);

  if (latestTs !== null) {
    const isStale = (nowTs - latestTs) > STALE_THRESHOLD_S;

    if (isStale) {
      // Fetch only the gap (from latest cached + 1 day to now)
      const gapFrom = latestTs + DAY_S;
      const gapTo = toTs;
      if (gapFrom < gapTo) {
        const gapResult = await fetchFromApi(symbol, type, gapFrom, gapTo, resolution);
        if (gapResult.success && gapResult.data) {
          await storeCandles(asset.id, gapResult.data);
        }
      }
    }
  } else {
    // No cached data at all — fetch the full range
    const apiResult = await fetchFromApi(symbol, type, fromTs, toTs, resolution);
    if (apiResult.success && apiResult.data) {
      await storeCandles(asset.id, apiResult.data);
    } else {
      return apiResult;
    }
  }

  // Return from DB
  const candles = await getCachedHistory(asset.id, fromTs, toTs);
  return { success: true, data: candles };
}

/**
 * Sync historical price data for an asset: fetch from API and store in DB.
 * Creates the asset record if it doesn't exist.
 */
export async function syncPriceHistory(
  symbol: string,
  type: 'stock' | 'crypto',
  fromTs: number,
  toTs: number,
  resolution: CandleResolution = 'D',
): Promise<Result<{ synced: number }>> {
  // Upsert asset record
  const upperSymbol = symbol.toUpperCase();
  const asset = await prisma.asset.upsert({
    where: { symbol: upperSymbol },
    update: {},
    create: {
      symbol: upperSymbol,
      name: upperSymbol,
      type: type === 'stock' ? 'STOCK' : 'CRYPTO',
    },
    select: { id: true },
  });

  // Check what range we already have
  const latestTs = await getLatestCachedTimestamp(asset.id);
  const fetchFrom = latestTs !== null ? Math.max(latestTs + DAY_S, fromTs) : fromTs;

  if (fetchFrom >= toTs) {
    return { success: true, data: { synced: 0 } };
  }

  const apiResult = await fetchFromApi(symbol, type, fetchFrom, toTs, resolution);
  if (!apiResult.success || !apiResult.data) {
    return { success: false, error: apiResult.error ?? 'Failed to fetch data from API' };
  }

  await storeCandles(asset.id, apiResult.data);
  return { success: true, data: { synced: apiResult.data.length } };
}
