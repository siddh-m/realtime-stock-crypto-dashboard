'use client';

import { useQuery } from '@tanstack/react-query';
import { assetKeys } from '@/lib/query-keys';
import type { OHLCVCandle } from '@/types/api';

export type TimeRange = '1D' | '1W' | '1M' | '3M' | '1Y' | 'ALL';

function rangeToTimestamps(range: TimeRange): { from: number; to: number } {
  const now = Math.floor(Date.now() / 1000);
  const DAY = 86400;
  switch (range) {
    case '1D':
      return { from: now - DAY, to: now };
    case '1W':
      return { from: now - 7 * DAY, to: now };
    case '1M':
      return { from: now - 30 * DAY, to: now };
    case '3M':
      return { from: now - 90 * DAY, to: now };
    case '1Y':
      return { from: now - 365 * DAY, to: now };
    case 'ALL':
      return { from: now - 5 * 365 * DAY, to: now };
  }
}

function rangeToResolution(range: TimeRange): string {
  switch (range) {
    case '1D':
      return '5';
    case '1W':
      return '15';
    case '1M':
      return '60';
    case '3M':
    case '1Y':
    case 'ALL':
      return 'D';
  }
}

async function fetchHistory(
  symbol: string,
  type: 'stock' | 'crypto',
  resolution: string,
  from: number,
  to: number,
): Promise<OHLCVCandle[]> {
  const params = new URLSearchParams({
    symbol,
    type,
    resolution,
    from: String(from),
    to: String(to),
  });
  const res = await fetch(`/api/assets/history?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? 'Failed to fetch history');
  }
  const json = await res.json();
  return json.data;
}

export function useAssetHistory(
  symbol: string | undefined,
  type: 'stock' | 'crypto' | undefined,
  range: TimeRange = '1M',
) {
  const resolution = rangeToResolution(range);
  const { from, to } = rangeToTimestamps(range);

  return useQuery({
    queryKey: assetKeys.history(symbol ?? '', type ?? 'stock', resolution),
    queryFn: () => fetchHistory(symbol!, type!, resolution, from, to),
    enabled: !!symbol && !!type,
    staleTime: 60_000,
    gcTime: 600_000,
  });
}
