"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAssetSearch } from "@/hooks/use-asset-search";
import { useAssetQuote } from "@/hooks/use-asset-quote";
import { alertKeys } from "@/lib/query-keys";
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
import { Plus, Search, Loader2, ArrowUp, ArrowDown } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";
import { toast } from "sonner";
import type { SearchResult } from "@/types/api";

export function CreateAlertDialog() {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAsset, setSelectedAsset] = useState<SearchResult | null>(null);
  const [targetPrice, setTargetPrice] = useState("");
  const [condition, setCondition] = useState<"ABOVE" | "BELOW">("ABOVE");
  const [error, setError] = useState("");

  const queryClient = useQueryClient();
  const { data: searchResults, isLoading: isSearching } =
    useAssetSearch(searchQuery);

  const { data: quoteData } = useAssetQuote(
    selectedAsset?.symbol,
    selectedAsset?.type,
  );

  const createMutation = useMutation({
    mutationFn: async (payload: {
      symbol: string;
      name: string;
      type: string;
      targetPrice: number;
      condition: "ABOVE" | "BELOW";
    }) => {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to create alert");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: alertKeys.all });
      toast.success("Alert created", {
        description: `You'll be notified when ${selectedAsset?.symbol} goes ${condition.toLowerCase()} ${formatCurrency(parseFloat(targetPrice))}`,
      });
      resetAndClose();
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  function resetAndClose() {
    setSearchQuery("");
    setSelectedAsset(null);
    setTargetPrice("");
    setCondition("ABOVE");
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

    const price = parseFloat(targetPrice);
    if (isNaN(price) || price <= 0) {
      setError("Target price must be a positive number");
      return;
    }

    createMutation.mutate({
      symbol: selectedAsset.symbol,
      name: selectedAsset.name,
      type: selectedAsset.type === "stock" ? "STOCK" : "CRYPTO",
      targetPrice: price,
      condition,
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : resetAndClose())}>
      <DialogTrigger render={<Button />}>
        <Plus data-icon="inline-start" />
        Create Alert
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Price Alert</DialogTitle>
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
                    <span className="max-w-[180px] truncate">{result.name}</span>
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

            {quoteData && (
              <p className="text-sm text-muted-foreground">
                Current price: <span className="font-medium text-foreground">{formatCurrency(quoteData.price)}</span>
              </p>
            )}

            <div className="space-y-2">
              <Label>Condition</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={condition === "ABOVE" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCondition("ABOVE")}
                >
                  <ArrowUp className="mr-1 size-3" />
                  Above
                </Button>
                <Button
                  type="button"
                  variant={condition === "BELOW" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCondition("BELOW")}
                >
                  <ArrowDown className="mr-1 size-3" />
                  Below
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="targetPrice">Target Price (USD)</Label>
              <Input
                id="targetPrice"
                type="number"
                step="any"
                min="0"
                placeholder="0.00"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
              />
            </div>

            {error && <p className="text-sm text-red-500">{error}</p>}

            <DialogFooter>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                Create Alert
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
