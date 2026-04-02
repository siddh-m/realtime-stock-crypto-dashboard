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
import { formatCurrency } from "@/lib/utils/format";

export interface TransactionRow {
  id: string;
  symbol: string;
  name: string;
  assetType: "STOCK" | "CRYPTO";
  type: "BUY" | "SELL";
  quantity: number;
  price: number;
  total: number;
  timestamp: string;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDateShort(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function TransactionsTable({
  transactions,
}: {
  transactions: TransactionRow[];
}) {
  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Asset</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((tx) => (
              <TableRow key={tx.id}>
                <TableCell className="whitespace-nowrap">
                  {formatDate(tx.timestamp)}
                </TableCell>
                <TableCell>
                  <span className="font-medium">{tx.symbol}</span>
                  <span className="ml-1.5 text-muted-foreground text-sm">
                    {tx.name}
                  </span>
                  <Badge variant="outline" className="ml-2 text-xs">
                    {tx.assetType}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge
                    className={cn(
                      tx.type === "BUY"
                        ? "bg-green-500/10 text-green-600 dark:text-green-400"
                        : "bg-red-500/10 text-red-600 dark:text-red-400"
                    )}
                  >
                    {tx.type}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {tx.quantity.toFixed(tx.quantity < 1 ? 6 : 2)}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(tx.price)}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatCurrency(tx.total)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile card layout */}
      <div className="space-y-3 md:hidden">
        {transactions.map((tx) => (
          <Card key={tx.id} size="sm">
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{tx.symbol}</span>
                  <Badge
                    className={cn(
                      "text-xs",
                      tx.type === "BUY"
                        ? "bg-green-500/10 text-green-600 dark:text-green-400"
                        : "bg-red-500/10 text-red-600 dark:text-red-400"
                    )}
                  >
                    {tx.type}
                  </Badge>
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatDateShort(tx.timestamp)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Qty</span>
                  <span>{tx.quantity.toFixed(tx.quantity < 1 ? 6 : 2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Price</span>
                  <span>{formatCurrency(tx.price)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between border-t pt-2">
                <span className="text-xs text-muted-foreground">{tx.name}</span>
                <span className="font-medium">{formatCurrency(tx.total)}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
