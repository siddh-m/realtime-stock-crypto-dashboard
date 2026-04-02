"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { transactionKeys } from "@/lib/query-keys";
import {
  TransactionsTable,
  type TransactionRow,
} from "./transactions-table";
import { NewTransactionDialog } from "./new-transaction-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeftRight, ChevronLeft, ChevronRight } from "lucide-react";

interface TransactionsData {
  transactions: TransactionRow[];
  total: number;
  page: number;
  pageSize: number;
}

async function fetchTransactions(page: number): Promise<TransactionsData> {
  const res = await fetch(`/api/transactions?page=${page}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Failed to fetch transactions");
  }
  const json = await res.json();
  return json.data;
}

export function TransactionsContent() {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: transactionKeys.list(page),
    queryFn: () => fetchTransactions(page),
    staleTime: 30_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-8 w-36" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const transactions = data?.transactions ?? [];
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 20;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Transactions</h1>
        <NewTransactionDialog />
      </div>

      {transactions.length === 0 && total === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <ArrowLeftRight className="mb-4 size-12" />
          <p className="text-lg font-medium">No transactions yet</p>
          <p className="text-sm">
            Record your first buy or sell to start tracking.
          </p>
        </div>
      ) : (
        <>
          <TransactionsTable transactions={transactions} />

          {totalPages > 1 && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground text-center sm:text-left">
                Showing {(page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, total)} of {total}
              </p>
              <div className="flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="size-4" />
                  <span className="hidden sm:inline">Previous</span>
                </Button>
                <span className="text-sm text-muted-foreground">
                  {page} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
