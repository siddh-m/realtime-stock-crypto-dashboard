"use client";

import { useQuery } from "@tanstack/react-query";
import { portfolioKeys } from "@/lib/query-keys";
import { HoldingsTable } from "./holdings-table";
import { AddAssetDialog } from "./add-asset-dialog";
import { Briefcase } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export interface Holding {
  id: string;
  symbol: string;
  name: string;
  type: "STOCK" | "CRYPTO";
  quantity: number;
  avgBuyPrice: number;
  currentPrice: number;
  assetId: string;
}

interface PortfolioData {
  holdings: Holding[];
  portfolioId?: string;
}

async function fetchPortfolio(): Promise<PortfolioData> {
  const res = await fetch("/api/portfolio");
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Failed to fetch portfolio");
  }
  const json = await res.json();
  return json.data;
}

export function PortfolioContent() {
  const { data, isLoading } = useQuery({
    queryKey: portfolioKeys.holdings(),
    queryFn: fetchPortfolio,
    staleTime: 30_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-28" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const holdings = data?.holdings ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Portfolio</h1>
        <AddAssetDialog />
      </div>

      {holdings.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Briefcase className="mb-4 size-12" />
          <p className="text-lg font-medium">No holdings yet</p>
          <p className="text-sm">Add assets to start tracking your portfolio.</p>
        </div>
      ) : (
        <HoldingsTable holdings={holdings} />
      )}
    </div>
  );
}
