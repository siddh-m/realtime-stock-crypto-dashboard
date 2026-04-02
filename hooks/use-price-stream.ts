'use client';

import { useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { assetKeys } from '@/lib/query-keys';
import type { NormalizedQuote } from '@/types/api';

interface PriceMessage {
  type: 'price';
  symbol: string;
  price: number;
  volume: number;
  timestamp: number;
}

/**
 * Connects to the local WebSocket server and subscribes to real-time
 * stock price updates for the given symbols. Incoming prices update the
 * TanStack Query cache so all consumers re-render with live data.
 */
export function usePriceStream(symbols: string[]) {
  const queryClient = useQueryClient();
  const symbolsKey = symbols.sort().join(',');

  const updateCache = useCallback(
    (msg: PriceMessage) => {
      const queryKey = assetKeys.quote(msg.symbol, 'stock');

      queryClient.setQueryData<NormalizedQuote>(queryKey, (prev) => {
        if (!prev) return prev;
        const openPrice = prev.price - prev.change;
        return {
          ...prev,
          price: msg.price,
          volume: msg.volume,
          timestamp: msg.timestamp,
          change: msg.price - openPrice,
          changePercent:
            openPrice !== 0
              ? ((msg.price - openPrice) / Math.abs(openPrice)) * 100
              : prev.changePercent,
        };
      });
    },
    [queryClient],
  );

  useEffect(() => {
    if (symbols.length === 0) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => {
      for (const symbol of symbols) {
        ws.send(JSON.stringify({ type: 'subscribe', symbol }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg: PriceMessage = JSON.parse(event.data);
        if (msg.type === 'price') {
          updateCache(msg);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    return () => {
      ws.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolsKey, updateCache]);
}
