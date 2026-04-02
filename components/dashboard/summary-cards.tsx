"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatCurrency, formatPercent } from "@/lib/utils/format";
import { assetKeys } from "@/lib/query-keys";
import { calcPortfolioPnl } from "@/lib/services/pnl";
import type { NormalizedQuote } from "@/types/api";
import type { Holding } from "@/components/dashboard/dashboard-content";

async function fetchQuote(
  symbol: string,
  type: "stock" | "crypto"
): Promise<NormalizedQuote> {
  const params = new URLSearchParams({ symbol, type });
  const res = await fetch(`/api/assets/quote?${params}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Failed to fetch quote");
  }
  const json = await res.json();
  return json.data;
}

interface SummaryCardsProps {
  holdings: Holding[];
}

export function SummaryCards({ holdings }: SummaryCardsProps) {
  const queries = useQueries({
    queries: holdings.map((h) => ({
      queryKey: assetKeys.quote(h.symbol, h.type),
      queryFn: () => fetchQuote(h.symbol, h.type),
      staleTime: 30_000,
    })),
  });

  const isLoading = queries.some((q) => q.isLoading);

  const stats = useMemo(() => {
    const livePrices = queries.map((q) =>
      q.data
        ? { price: q.data.price, changePercent: q.data.changePercent }
        : null
    );
    return calcPortfolioPnl(holdings, livePrices);
  }, [holdings, queries]);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* Total Value */}
      <Card>
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
            Total Value
            <DollarSign className="size-4" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <>
              <p className="text-2xl font-bold">
                {formatCurrency(stats.totalValue)}
              </p>
              <p
                className={cn(
                  "mt-1 flex items-center gap-1 text-xs",
                  stats.totalPnl >= 0 ? "text-green-500" : "text-red-500"
                )}
              >
                {stats.totalPnl >= 0 ? (
                  <TrendingUp className="size-3" />
                ) : (
                  <TrendingDown className="size-3" />
                )}
                {formatCurrency(Math.abs(stats.totalPnl))} all time (
                {formatPercent(stats.totalReturnPercent)})
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Daily P&L */}
      <Card>
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
            Daily P&L
            {stats.dailyPnl >= 0 ? (
              <TrendingUp className="size-4" />
            ) : (
              <TrendingDown className="size-4" />
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-8 w-28" />
          ) : (
            <>
              <p
                className={cn(
                  "text-2xl font-bold",
                  stats.dailyPnl >= 0 ? "text-green-500" : "text-red-500"
                )}
              >
                {stats.dailyPnl >= 0 ? "+" : ""}
                {formatCurrency(stats.dailyPnl)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatPercent(stats.dailyPnlPercent)} today
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Asset Count */}
      <Card>
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
            Assets
            <BarChart3 className="size-4" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{stats.assetCount}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            In your portfolio
          </p>
        </CardContent>
      </Card>

      {/* Top Mover */}
      <Card>
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
            Top Mover
            <Zap className="size-4" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-8 w-24" />
          ) : (
            <>
              <p className="text-2xl font-bold">{stats.topMover.symbol}</p>
              <p
                className={cn(
                  "mt-1 flex items-center gap-1 text-xs",
                  stats.topMover.changePercent >= 0
                    ? "text-green-500"
                    : "text-red-500"
                )}
              >
                {stats.topMover.changePercent >= 0 ? (
                  <TrendingUp className="size-3" />
                ) : (
                  <TrendingDown className="size-3" />
                )}
                {formatPercent(stats.topMover.changePercent)}
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
