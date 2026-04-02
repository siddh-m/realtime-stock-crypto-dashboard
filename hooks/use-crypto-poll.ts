'use client';

import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cryptoPollKeys, assetKeys } from '@/lib/query-keys';
import type { NormalizedQuote } from '@/types/api';
import type { TriggeredAlert } from '@/lib/services/alert-checker';
import { toast } from 'sonner';

interface CryptoPricesResponse {
  quotes: Record<string, NormalizedQuote>;
  triggeredAlerts: TriggeredAlert[];
}

async function fetchCryptoPrices(
  symbols: string[],
): Promise<CryptoPricesResponse> {
  const params = new URLSearchParams({ symbols: symbols.join(',') });
  const res = await fetch(`/api/assets/crypto-prices?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? 'Failed to fetch crypto prices');
  }
  const json = await res.json();
  return json.data;
}

/**
 * Polls CoinGecko for all watched crypto prices every 30 seconds.
 * Updates individual asset quote caches and triggers alert notifications.
 * Pauses polling when the browser tab is hidden.
 */
export function useCryptoPoll(symbols: string[]) {
  const queryClient = useQueryClient();
  const symbolsKey = symbols.sort().join(',');

  const query = useQuery({
    queryKey: cryptoPollKeys.prices(symbols),
    queryFn: () => fetchCryptoPrices(symbols),
    enabled: symbols.length > 0,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    staleTime: 25_000,
  });

  // Update individual quote caches and show alert toasts
  useEffect(() => {
    if (!query.data) return;

    const { quotes, triggeredAlerts } = query.data;

    // Update each symbol's individual quote cache
    for (const [symbol, quote] of Object.entries(quotes)) {
      queryClient.setQueryData<NormalizedQuote>(
        assetKeys.quote(symbol, 'crypto'),
        (prev) => {
          if (!prev) return quote;
          return { ...prev, ...quote };
        },
      );
    }

    // Show toast notifications for triggered alerts
    for (const alert of triggeredAlerts) {
      toast.warning(
        `Alert: ${alert.symbol} ${alert.condition === 'ABOVE' ? 'rose above' : 'fell below'} $${alert.targetPrice.toLocaleString()}`,
        { description: `Current price: $${alert.currentPrice.toLocaleString()}` },
      );
    }
  }, [query.data, queryClient, symbolsKey]);

  return query;
}
