'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { watchlistKeys } from '@/lib/query-keys';

interface WatchlistStatus {
  inWatchlist: boolean;
  watchlistId: string | null;
}

async function fetchWatchlistStatus(symbol: string): Promise<WatchlistStatus> {
  const params = new URLSearchParams({ symbol });
  const res = await fetch(`/api/watchlist?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? 'Failed to check watchlist status');
  }
  const json = await res.json();
  return json.data;
}

async function toggleWatchlist(payload: {
  symbol: string;
  name: string;
  assetType: 'STOCK' | 'CRYPTO';
}): Promise<{ inWatchlist: boolean }> {
  const res = await fetch('/api/watchlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? 'Failed to toggle watchlist');
  }
  const json = await res.json();
  return json.data;
}

export function useWatchlistStatus(symbol: string | undefined) {
  return useQuery({
    queryKey: watchlistKeys.status(symbol ?? ''),
    queryFn: () => fetchWatchlistStatus(symbol!),
    enabled: !!symbol,
    staleTime: 60_000,
  });
}

export function useToggleWatchlist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: toggleWatchlist,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: watchlistKeys.status(variables.symbol),
      });
      queryClient.invalidateQueries({
        queryKey: watchlistKeys.all,
      });
    },
  });
}
