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
import { formatCurrency, formatPercent } from "@/lib/utils/format";
import { useQueries } from "@tanstack/react-query";
import { assetKeys } from "@/lib/query-keys";
import { calcHoldingPnl } from "@/lib/services/pnl";
import { RemoveAssetDialog } from "./remove-asset-dialog";
import type { Holding } from "./portfolio-content";
import type { NormalizedQuote } from "@/types/api";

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
          const live = quoteData
            ? { price: quoteData.price, changePercent: quoteData.changePercent }
            : null;
          const pnl = calcHoldingPnl(holding, live);

          return (
            <TableRow key={holding.id}>
              <TableCell className="font-medium">
                {pnl.name}
                <Badge variant="outline" className="ml-2 text-xs">
                  {pnl.type}
                </Badge>
              </TableCell>
              <TableCell>{pnl.symbol}</TableCell>
              <TableCell className="text-right">
                {pnl.quantity.toFixed(pnl.quantity < 1 ? 6 : 2)}
              </TableCell>
              <TableCell className="text-right">
                {formatCurrency(pnl.avgBuyPrice)}
              </TableCell>
              <TableCell className="text-right">
                {formatCurrency(pnl.livePrice)}
              </TableCell>
              <TableCell className="text-right font-medium">
                {formatCurrency(pnl.value)}
              </TableCell>
              <TableCell
                className={cn(
                  "text-right font-medium",
                  pnl.unrealisedPnl >= 0 ? "text-green-500" : "text-red-500"
                )}
              >
                {pnl.unrealisedPnl >= 0 ? "+" : "-"}
                {formatCurrency(Math.abs(pnl.unrealisedPnl))}
              </TableCell>
              <TableCell
                className={cn(
                  "text-right",
                  pnl.returnPercent >= 0 ? "text-green-500" : "text-red-500"
                )}
              >
                {formatPercent(pnl.returnPercent)}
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
