'use client';

import { useQuery } from '@tanstack/react-query';
import { performanceKeys } from '@/lib/query-keys';
import type { PerformanceData, PerformanceRange } from '@/lib/services/performance';

async function fetchPerformance(range: PerformanceRange): Promise<PerformanceData> {
  const res = await fetch(`/api/performance?range=${range}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? 'Failed to fetch performance data');
  }
  const json = await res.json();
  return json.data;
}

export function usePerformance(range: PerformanceRange = '1M') {
  return useQuery({
    queryKey: performanceKeys.data(range),
    queryFn: () => fetchPerformance(range),
    staleTime: 60_000,
    gcTime: 600_000,
  });
}
