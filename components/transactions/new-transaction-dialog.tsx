"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAssetSearch } from "@/hooks/use-asset-search";
import { transactionKeys, portfolioKeys } from "@/lib/query-keys";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Plus, Search, Loader2, CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SearchResult } from "@/types/api";

function formatDateDisplay(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function NewTransactionDialog() {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAsset, setSelectedAsset] = useState<SearchResult | null>(null);
  const [txType, setTxType] = useState<"BUY" | "SELL">("BUY");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState<Date>(new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [error, setError] = useState("");

  const queryClient = useQueryClient();
  const { data: searchResults, isLoading: isSearching } =
    useAssetSearch(searchQuery);

  const createMutation = useMutation({
    mutationFn: async (payload: {
      symbol: string;
      name: string;
      assetType: string;
      type: string;
      quantity: number;
      price: number;
      date: string;
    }) => {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to create transaction");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: transactionKeys.all });
      queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      resetAndClose();
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  function resetAndClose() {
    setSearchQuery("");
    setSelectedAsset(null);
    setTxType("BUY");
    setQuantity("");
    setPrice("");
    setDate(new Date());
    setError("");
    setOpen(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!selectedAsset) {
      setError("Please select an asset");
      return;
    }

    const qty = parseFloat(quantity);
    const prc = parseFloat(price);

    if (isNaN(qty) || qty <= 0) {
      setError("Quantity must be a positive number");
      return;
    }
    if (isNaN(prc) || prc <= 0) {
      setError("Price must be a positive number");
      return;
    }

    createMutation.mutate({
      symbol: selectedAsset.symbol,
      name: selectedAsset.name,
      assetType: selectedAsset.type === "stock" ? "STOCK" : "CRYPTO",
      type: txType,
      quantity: qty,
      price: prc,
      date: date.toISOString(),
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => (o ? setOpen(true) : resetAndClose())}
    >
      <DialogTrigger render={<Button />}>
        <Plus data-icon="inline-start" />
        New Transaction
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Transaction</DialogTitle>
        </DialogHeader>

        {!selectedAsset ? (
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search stocks or crypto..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="max-h-60 overflow-y-auto">
              {isSearching && (
                <div className="flex items-center justify-center py-4 text-sm text-muted-foreground">
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Searching...
                </div>
              )}

              {searchResults && searchResults.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No results found
                </p>
              )}

              {searchResults?.map((result) => (
                <button
                  key={`${result.symbol}-${result.type}`}
                  type="button"
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-muted"
                  onClick={() => setSelectedAsset(result)}
                >
                  <span className="font-medium">{result.symbol}</span>
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="max-w-[180px] truncate">
                      {result.name}
                    </span>
                    <Badge variant="outline" className="text-xs">
                      {result.type}
                    </Badge>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-2">
              <span className="font-medium">{selectedAsset.symbol}</span>
              <span className="text-sm text-muted-foreground">
                {selectedAsset.name}
              </span>
              <Badge variant="outline" className="text-xs">
                {selectedAsset.type}
              </Badge>
              <button
                type="button"
                className="ml-auto text-xs text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setSelectedAsset(null);
                  setSearchQuery("");
                }}
              >
                Change
              </button>
            </div>

            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                value={txType}
                onValueChange={(val) => setTxType(val as "BUY" | "SELL")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BUY">Buy</SelectItem>
                  <SelectItem value="SELL">Sell</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tx-quantity">Quantity</Label>
                <Input
                  id="tx-quantity"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0.00"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tx-price">Price (USD)</Label>
                <Input
                  id="tx-price"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0.00"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Date</Label>
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger
                  render={<Button variant="outline" />}
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !date && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon data-icon="inline-start" className="size-4" />
                  {date ? formatDateDisplay(date) : "Pick a date"}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(d) => {
                      if (d) setDate(d);
                      setCalendarOpen(false);
                    }}
                    disabled={{ after: new Date() }}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {quantity && price && (
              <p className="text-sm text-muted-foreground">
                Total: $
                {(
                  parseFloat(quantity || "0") * parseFloat(price || "0")
                ).toFixed(2)}
              </p>
            )}

            {error && <p className="text-sm text-red-500">{error}</p>}

            <DialogFooter>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                {txType === "BUY" ? "Record Buy" : "Record Sell"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
