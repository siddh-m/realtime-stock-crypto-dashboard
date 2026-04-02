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

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: value < 1 ? 6 : 2,
  }).format(value);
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

export function TransactionsTable({
  transactions,
}: {
  transactions: TransactionRow[];
}) {
  return (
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
  );
}
