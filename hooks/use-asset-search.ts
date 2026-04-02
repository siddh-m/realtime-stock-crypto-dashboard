'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { assetKeys } from '@/lib/query-keys';
import type { SearchResult } from '@/types/api';

async function fetchSearch(
  query: string,
  type?: 'stock' | 'crypto',
): Promise<SearchResult[]> {
  const params = new URLSearchParams({ q: query });
  if (type) params.set('type', type);
  const res = await fetch(`/api/assets/search?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? 'Failed to search assets');
  }
  const json = await res.json();
  return json.data;
}

function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

export function useAssetSearch(
  query: string,
  type?: 'stock' | 'crypto',
) {
  const debouncedQuery = useDebouncedValue(query, 300);

  return useQuery({
    queryKey: assetKeys.search(debouncedQuery, type),
    queryFn: () => fetchSearch(debouncedQuery, type),
    enabled: debouncedQuery.length >= 2,
    staleTime: 60_000,
    gcTime: 300_000,
  });
}
