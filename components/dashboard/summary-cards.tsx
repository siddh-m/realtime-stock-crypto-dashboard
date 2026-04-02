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
import { assetKeys } from "@/lib/query-keys";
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

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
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
    // Build a map of live prices, falling back to stored prices
    const prices = holdings.map((h, i) => {
      const quote = queries[i]?.data;
      return {
        ...h,
        livePrice: quote?.price ?? h.currentPrice,
        changePercent: quote?.changePercent ?? 0,
      };
    });

    const totalValue = prices.reduce(
      (sum, p) => sum + p.quantity * p.livePrice,
      0
    );

    const totalCost = prices.reduce(
      (sum, p) => sum + p.quantity * p.avgBuyPrice,
      0
    );

    // Daily P&L approximation: change% * position value for each asset
    const dailyPnL = prices.reduce(
      (sum, p) =>
        sum + (p.quantity * p.livePrice * p.changePercent) / 100,
      0
    );

    const dailyPnLPercent =
      totalValue > 0 ? (dailyPnL / (totalValue - dailyPnL)) * 100 : 0;

    // Total unrealized P&L
    const totalPnL = totalValue - totalCost;
    const totalPnLPercent = totalCost > 0 ? (totalPnL / totalCost) * 100 : 0;

    // Top mover: asset with highest absolute daily change%
    let topMover = { symbol: "-", changePercent: 0 };
    for (const p of prices) {
      if (Math.abs(p.changePercent) > Math.abs(topMover.changePercent)) {
        topMover = { symbol: p.symbol, changePercent: p.changePercent };
      }
    }

    return {
      totalValue,
      dailyPnL,
      dailyPnLPercent,
      totalPnL,
      totalPnLPercent,
      assetCount: holdings.length,
      topMover,
    };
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
                  stats.totalPnL >= 0 ? "text-green-500" : "text-red-500"
                )}
              >
                {stats.totalPnL >= 0 ? (
                  <TrendingUp className="size-3" />
                ) : (
                  <TrendingDown className="size-3" />
                )}
                {formatCurrency(Math.abs(stats.totalPnL))} all time (
                {formatPercent(stats.totalPnLPercent)})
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
            {stats.dailyPnL >= 0 ? (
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
                  stats.dailyPnL >= 0 ? "text-green-500" : "text-red-500"
                )}
              >
                {stats.dailyPnL >= 0 ? "+" : ""}
                {formatCurrency(stats.dailyPnL)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatPercent(stats.dailyPnLPercent)} today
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
