"use client";

import { useQuery } from "@tanstack/react-query";
import { alertKeys } from "@/lib/query-keys";
import type { AlertData } from "@/types/api";

async function fetchAlerts(): Promise<AlertData[]> {
  const res = await fetch("/api/alerts");
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Failed to fetch alerts");
  }
  const json = await res.json();
  return json.data;
}

export function useAlerts() {
  return useQuery({
    queryKey: alertKeys.list(),
    queryFn: fetchAlerts,
    staleTime: 30_000,
  });
}
