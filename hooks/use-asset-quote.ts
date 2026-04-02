'use client';

import { useQuery } from '@tanstack/react-query';
import { assetKeys } from '@/lib/query-keys';
import type { NormalizedQuote } from '@/types/api';

async function fetchQuote(
  symbol: string,
  type: 'stock' | 'crypto',
): Promise<NormalizedQuote> {
  const params = new URLSearchParams({ symbol, type });
  const res = await fetch(`/api/assets/quote?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? 'Failed to fetch quote');
  }
  const json = await res.json();
  return json.data;
}

export function useAssetQuote(
  symbol: string | undefined,
  type: 'stock' | 'crypto' | undefined,
) {
  return useQuery({
    queryKey: assetKeys.quote(symbol ?? '', type ?? 'stock'),
    queryFn: () => fetchQuote(symbol!, type!),
    enabled: !!symbol && !!type,
    staleTime: 30_000,
  });
}
