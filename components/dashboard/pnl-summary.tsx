"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { DollarSign, TrendingUp, TrendingDown, PiggyBank } from "lucide-react";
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

interface PnlSummaryProps {
  holdings: Holding[];
}

export function PnlSummary({ holdings }: PnlSummaryProps) {
  const queries = useQueries({
    queries: holdings.map((h) => ({
      queryKey: assetKeys.quote(h.symbol, h.type),
      queryFn: () => fetchQuote(h.symbol, h.type),
      staleTime: 30_000,
    })),
  });

  const isLoading = queries.some((q) => q.isLoading);

  const pnl = useMemo(() => {
    const livePrices = queries.map((q) =>
      q.data
        ? { price: q.data.price, changePercent: q.data.changePercent }
        : null
    );
    return calcPortfolioPnl(holdings, livePrices);
  }, [holdings, queries]);

  const cards = [
    {
      title: "Total Invested",
      icon: PiggyBank,
      value: formatCurrency(pnl.totalInvested),
      sub: `${pnl.assetCount} asset${pnl.assetCount !== 1 ? "s" : ""}`,
      color: null,
    },
    {
      title: "Current Value",
      icon: DollarSign,
      value: formatCurrency(pnl.totalValue),
      sub: `${pnl.dailyPnl >= 0 ? "+" : ""}${formatCurrency(pnl.dailyPnl)} today`,
      color: null,
    },
    {
      title: "Total P&L",
      icon: pnl.totalPnl >= 0 ? TrendingUp : TrendingDown,
      value: `${pnl.totalPnl >= 0 ? "+" : ""}${formatCurrency(pnl.totalPnl)}`,
      sub: formatPercent(pnl.totalReturnPercent),
      color: pnl.totalPnl >= 0 ? "text-green-500" : "text-red-500",
    },
    {
      title: "Return %",
      icon: pnl.totalReturnPercent >= 0 ? TrendingUp : TrendingDown,
      value: formatPercent(pnl.totalReturnPercent),
      sub: `${pnl.dailyPnl >= 0 ? "+" : ""}${formatPercent(pnl.dailyPnlPercent)} today`,
      color:
        pnl.totalReturnPercent >= 0 ? "text-green-500" : "text-red-500",
    },
  ] as const;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.title}>
            <CardHeader className="pb-0">
              <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
                {card.title}
                <Icon className="size-4" />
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
                      card.color
                    )}
                  >
                    {card.value}
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-xs",
                      card.color ?? "text-muted-foreground"
                    )}
                  >
                    {card.sub}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
