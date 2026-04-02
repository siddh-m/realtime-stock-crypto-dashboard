/**
 * Performance analytics service.
 *
 * Replays transactions against historical prices to build portfolio value
 * over time, with S&P 500 benchmark comparison and key metrics.
 */

export type PerformanceRange = '1M' | '3M' | '6M' | '1Y' | 'ALL';

export interface PerformancePoint {
  time: number; // UTC timestamp in seconds
  value: number;
}

export interface PerformanceMetrics {
  totalReturnPercent: number;
  annualizedReturnPercent: number;
  bestDay: { date: number; changePercent: number };
  worstDay: { date: number; changePercent: number };
}

export interface PerformanceData {
  portfolio: PerformancePoint[];
  benchmark: PerformancePoint[];
  metrics: PerformanceMetrics;
}

export interface TransactionRecord {
  assetId: string;
  type: 'BUY' | 'SELL';
  quantity: number;
  timestamp: number; // seconds
}

/** assetId → Map<dayTimestamp, closePrice> */
export type PriceMap = Record<string, Map<number, number>>;

const DAY_S = 86400;

/** Normalize a timestamp to the start of its UTC day */
function dayStart(ts: number): number {
  return Math.floor(ts / DAY_S) * DAY_S;
}

export function rangeToFromTimestamp(range: PerformanceRange): number {
  const now = Math.floor(Date.now() / 1000);
  switch (range) {
    case '1M':
      return now - 30 * DAY_S;
    case '3M':
      return now - 90 * DAY_S;
    case '6M':
      return now - 180 * DAY_S;
    case '1Y':
      return now - 365 * DAY_S;
    case 'ALL':
      return now - 5 * 365 * DAY_S;
  }
}

function emptyResult(): PerformanceData {
  return {
    portfolio: [],
    benchmark: [],
    metrics: {
      totalReturnPercent: 0,
      annualizedReturnPercent: 0,
      bestDay: { date: 0, changePercent: 0 },
      worstDay: { date: 0, changePercent: 0 },
    },
  };
}

/**
 * Build portfolio value over time by replaying transactions against
 * historical prices, with benchmark comparison.
 */
export function calcPerformanceData(
  transactions: TransactionRecord[],
  priceMap: PriceMap,
  benchmarkPrices: Map<number, number>,
  fromTs: number,
  toTs: number,
): PerformanceData {
  const sorted = [...transactions].sort((a, b) => a.timestamp - b.timestamp);

  // Collect all unique days where we have any price data, within range
  const fromDay = dayStart(fromTs);
  const toDay = dayStart(toTs);
  const allDays = new Set<number>();

  for (const prices of Object.values(priceMap)) {
    for (const day of prices.keys()) {
      if (day >= fromDay && day <= toDay) allDays.add(day);
    }
  }
  for (const day of benchmarkPrices.keys()) {
    if (day >= fromDay && day <= toDay) allDays.add(day);
  }

  const sortedDays = [...allDays].sort((a, b) => a - b);
  if (sortedDays.length === 0) return emptyResult();

  // Track holdings (quantity per asset) and last known prices
  const holdings: Record<string, number> = {};
  const lastPrices: Record<string, number> = {};
  let txIdx = 0;

  const portfolioSeries: PerformancePoint[] = [];

  for (const day of sortedDays) {
    // Apply all transactions up to and including this day
    while (txIdx < sorted.length && dayStart(sorted[txIdx].timestamp) <= day) {
      const tx = sorted[txIdx];
      const delta = tx.type === 'BUY' ? tx.quantity : -tx.quantity;
      holdings[tx.assetId] = (holdings[tx.assetId] ?? 0) + delta;
      txIdx++;
    }

    // Update last known prices from today's data
    for (const [assetId, prices] of Object.entries(priceMap)) {
      const p = prices.get(day);
      if (p !== undefined) lastPrices[assetId] = p;
    }

    // Calculate portfolio value
    let value = 0;
    for (const [assetId, qty] of Object.entries(holdings)) {
      if (qty <= 0) continue;
      const price = lastPrices[assetId];
      if (price !== undefined) value += qty * price;
    }

    portfolioSeries.push({ time: day, value });
  }

  // Filter to days where portfolio has positive value
  const nonZero = portfolioSeries.filter((p) => p.value > 0);
  if (nonZero.length === 0) return emptyResult();

  // Build benchmark series normalized to portfolio starting value
  const startValue = nonZero[0].value;
  const startDay = nonZero[0].time;

  const benchmarkStartPrice = benchmarkPrices.get(startDay);
  const benchmarkSeries: PerformancePoint[] = [];

  if (benchmarkStartPrice && benchmarkStartPrice > 0) {
    for (const day of sortedDays) {
      if (day < startDay) continue;
      const bPrice = benchmarkPrices.get(day);
      if (bPrice !== undefined) {
        benchmarkSeries.push({
          time: day,
          value: (bPrice / benchmarkStartPrice) * startValue,
        });
      }
    }
  }

  // Calculate metrics
  const endValue = nonZero[nonZero.length - 1].value;
  const totalReturnPercent =
    startValue > 0 ? ((endValue - startValue) / startValue) * 100 : 0;

  const totalDays =
    (nonZero[nonZero.length - 1].time - startDay) / DAY_S;
  const annualizedReturnPercent =
    totalDays > 0 && startValue > 0
      ? (Math.pow(endValue / startValue, 365 / totalDays) - 1) * 100
      : 0;

  // Best and worst day (daily change %)
  let bestDay = { date: 0, changePercent: 0 };
  let worstDay = { date: 0, changePercent: 0 };

  for (let i = 1; i < nonZero.length; i++) {
    const prev = nonZero[i - 1].value;
    const curr = nonZero[i].value;
    if (prev > 0) {
      const changePct = ((curr - prev) / prev) * 100;
      if (changePct > bestDay.changePercent) {
        bestDay = { date: nonZero[i].time, changePercent: changePct };
      }
      if (changePct < worstDay.changePercent) {
        worstDay = { date: nonZero[i].time, changePercent: changePct };
      }
    }
  }

  return {
    portfolio: nonZero,
    benchmark: benchmarkSeries,
    metrics: {
      totalReturnPercent,
      annualizedReturnPercent,
      bestDay,
      worstDay,
    },
  };
}
