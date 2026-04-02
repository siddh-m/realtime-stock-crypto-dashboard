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
import { Card, CardContent } from "@/components/ui/card";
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

  const rows = holdings.map((holding, idx) => {
    const quoteData = quotes[idx]?.data;
    const live = quoteData
      ? { price: quoteData.price, changePercent: quoteData.changePercent }
      : null;
    return { holding, pnl: calcHoldingPnl(holding, live) };
  });

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block">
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
            {rows.map(({ holding, pnl }) => (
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
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile card layout */}
      <div className="space-y-3 md:hidden">
        {rows.map(({ holding, pnl }) => (
          <Card key={holding.id} size="sm">
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-semibold">{pnl.symbol}</span>
                  <Badge variant="outline" className="ml-2 text-xs">
                    {pnl.type}
                  </Badge>
                  <p className="text-xs text-muted-foreground">{pnl.name}</p>
                </div>
                <RemoveAssetDialog
                  holdingId={holding.id}
                  symbol={holding.symbol}
                />
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Qty</span>
                  <span>{pnl.quantity.toFixed(pnl.quantity < 1 ? 6 : 2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Value</span>
                  <span className="font-medium">{formatCurrency(pnl.value)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avg</span>
                  <span>{formatCurrency(pnl.avgBuyPrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Price</span>
                  <span>{formatCurrency(pnl.livePrice)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between border-t pt-2">
                <span
                  className={cn(
                    "text-sm font-medium",
                    pnl.unrealisedPnl >= 0 ? "text-green-500" : "text-red-500"
                  )}
                >
                  {pnl.unrealisedPnl >= 0 ? "+" : "-"}
                  {formatCurrency(Math.abs(pnl.unrealisedPnl))}
                </span>
                <span
                  className={cn(
                    "text-sm",
                    pnl.returnPercent >= 0 ? "text-green-500" : "text-red-500"
                  )}
                >
                  {formatPercent(pnl.returnPercent)}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
