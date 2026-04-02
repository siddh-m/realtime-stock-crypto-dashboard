"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useQueries } from "@tanstack/react-query";
import { assetKeys } from "@/lib/query-keys";
import { RemoveAssetDialog } from "./remove-asset-dialog";
import type { Holding } from "./portfolio-content";
import type { NormalizedQuote } from "@/types/api";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: value < 1 ? 6 : 2,
  }).format(value);
}

function formatPercent(value: number): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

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

export function HoldingsTable({ holdings }: { holdings: Holding[] }) {
  const quotes = useQueries({
    queries: holdings.map((h) => ({
      queryKey: assetKeys.quote(
        h.symbol,
        h.type.toLowerCase() as "stock" | "crypto"
      ),
      queryFn: () =>
        fetchQuote(h.symbol, h.type.toLowerCase() as "stock" | "crypto"),
      staleTime: 30_000,
    })),
  });

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Asset</TableHead>
          <TableHead>Symbol</TableHead>
          <TableHead className="text-right">Qty</TableHead>
          <TableHead className="text-right">Avg Price</TableHead>
          <TableHead className="text-right">Current Price</TableHead>
          <TableHead className="text-right">Value</TableHead>
          <TableHead className="text-right">P&L</TableHead>
          <TableHead className="text-right">P&L %</TableHead>
          <TableHead className="w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {holdings.map((holding, idx) => {
          const quoteData = quotes[idx]?.data;
          const livePrice = quoteData?.price ?? holding.currentPrice;
          const value = holding.quantity * livePrice;
          const pnl = (livePrice - holding.avgBuyPrice) * holding.quantity;
          const pnlPercent =
            holding.avgBuyPrice > 0
              ? ((livePrice - holding.avgBuyPrice) / holding.avgBuyPrice) * 100
              : 0;

          return (
            <TableRow key={holding.id}>
              <TableCell className="font-medium">
                {holding.name}
                <Badge variant="outline" className="ml-2 text-xs">
                  {holding.type}
                </Badge>
              </TableCell>
              <TableCell>{holding.symbol}</TableCell>
              <TableCell className="text-right">
                {holding.quantity.toFixed(holding.quantity < 1 ? 6 : 2)}
              </TableCell>
              <TableCell className="text-right">
                {formatCurrency(holding.avgBuyPrice)}
              </TableCell>
              <TableCell className="text-right">
                {formatCurrency(livePrice)}
              </TableCell>
              <TableCell className="text-right font-medium">
                {formatCurrency(value)}
              </TableCell>
              <TableCell
                className={cn(
                  "text-right font-medium",
                  pnl >= 0 ? "text-green-500" : "text-red-500"
                )}
              >
                {formatCurrency(Math.abs(pnl))}
                {pnl < 0 ? " loss" : ""}
              </TableCell>
              <TableCell
                className={cn(
                  "text-right",
                  pnlPercent >= 0 ? "text-green-500" : "text-red-500"
                )}
              >
                {formatPercent(pnlPercent)}
              </TableCell>
              <TableCell>
                <RemoveAssetDialog
                  holdingId={holding.id}
                  symbol={holding.symbol}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
