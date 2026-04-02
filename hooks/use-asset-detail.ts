'use client';

import { useQuery } from '@tanstack/react-query';
import { assetKeys } from '@/lib/query-keys';
import type { AssetDetail } from '@/types/api';

async function fetchDetail(
  symbol: string,
  type: 'stock' | 'crypto',
): Promise<AssetDetail> {
  const params = new URLSearchParams({ symbol, type });
  const res = await fetch(`/api/assets/detail?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? 'Failed to fetch asset detail');
  }
  const json = await res.json();
  return json.data;
}

export function useAssetDetail(
  symbol: string | undefined,
  type: 'stock' | 'crypto' | undefined,
) {
  return useQuery({
    queryKey: assetKeys.detail(symbol ?? '', type ?? 'stock'),
    queryFn: () => fetchDetail(symbol!, type!),
    enabled: !!symbol && !!type,
    staleTime: 30_000,
  });
}
