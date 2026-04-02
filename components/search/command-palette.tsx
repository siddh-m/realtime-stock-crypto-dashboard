"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { TrendingUp, Bitcoin, Clock, X } from "lucide-react";
import {
  CommandDialog,
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { useAssetSearch } from "@/hooks/use-asset-search";
import { useSearchStore, type RecentSearch } from "@/stores/search-store";
import type { SearchResult } from "@/types/api";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  const { recentSearches, addRecentSearch, clearRecentSearches } =
    useSearchStore();

  const { data: stockResults, isLoading: stocksLoading } = useAssetSearch(
    query,
    "stock"
  );
  const { data: cryptoResults, isLoading: cryptoLoading } = useAssetSearch(
    query,
    "crypto"
  );

  const isLoading = stocksLoading || cryptoLoading;

  // Global keyboard shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setQuery("");
    }
  }

  const handleSelect = useCallback(
    (item: SearchResult | RecentSearch) => {
      addRecentSearch({
        symbol: item.symbol,
        name: item.name,
        type: item.type,
      });
      setOpen(false);
      router.push(`/asset/${encodeURIComponent(item.symbol)}?type=${item.type}`);
    },
    [addRecentSearch, router]
  );

  const hasQuery = query.length >= 2;
  const stocks = hasQuery ? (stockResults ?? []) : [];
  const cryptos = hasQuery ? (cryptoResults ?? []) : [];
  const showRecent = !hasQuery && recentSearches.length > 0;
  const noResults = hasQuery && !isLoading && stocks.length === 0 && cryptos.length === 0;

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Search Assets"
      description="Search for stocks and cryptocurrencies"
    >
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Search stocks and crypto..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {noResults && (
            <CommandEmpty>No results found for &ldquo;{query}&rdquo;</CommandEmpty>
          )}

          {!hasQuery && !showRecent && (
            <CommandEmpty>
              Type at least 2 characters to search...
            </CommandEmpty>
          )}

          {isLoading && hasQuery && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              Searching...
            </div>
          )}

          {showRecent && (
            <CommandGroup heading="Recent Searches">
              {recentSearches.map((item) => (
                <CommandItem
                  key={`recent-${item.symbol}-${item.type}`}
                  value={`recent-${item.symbol}-${item.type}`}
                  onSelect={() => handleSelect(item)}
                >
                  <Clock className="size-4 text-muted-foreground" />
                  <span className="flex-1 truncate">
                    <span className="font-medium">{item.symbol}</span>
                    <span className="ml-2 text-muted-foreground">
                      {item.name}
                    </span>
                  </span>
                  <Badge
                    variant={item.type === "stock" ? "secondary" : "outline"}
                    className="text-[10px]"
                  >
                    {item.type === "stock" ? "Stock" : "Crypto"}
                  </Badge>
                </CommandItem>
              ))}
              <CommandItem
                value="clear-recent"
                onSelect={() => clearRecentSearches()}
                className="justify-center text-muted-foreground"
              >
                <X className="size-3" />
                Clear recent searches
              </CommandItem>
            </CommandGroup>
          )}

          {stocks.length > 0 && (
            <>
              {showRecent && <CommandSeparator />}
              <CommandGroup heading="Stocks">
                {stocks.map((item) => (
                  <CommandItem
                    key={`stock-${item.symbol}`}
                    value={`stock-${item.symbol}`}
                    onSelect={() => handleSelect(item)}
                  >
                    <TrendingUp className="size-4 text-muted-foreground" />
                    <span className="flex-1 truncate">
                      <span className="font-medium">{item.symbol}</span>
                      <span className="ml-2 text-muted-foreground">
                        {item.name}
                      </span>
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      Stock
                    </Badge>
                    {item.exchange && (
                      <span className="text-xs text-muted-foreground">
                        {item.exchange}
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}

          {cryptos.length > 0 && (
            <>
              {(stocks.length > 0 || showRecent) && <CommandSeparator />}
              <CommandGroup heading="Crypto">
                {cryptos.map((item) => (
                  <CommandItem
                    key={`crypto-${item.symbol}`}
                    value={`crypto-${item.symbol}`}
                    onSelect={() => handleSelect(item)}
                  >
                    <Bitcoin className="size-4 text-muted-foreground" />
                    <span className="flex-1 truncate">
                      <span className="font-medium">{item.symbol}</span>
                      <span className="ml-2 text-muted-foreground">
                        {item.name}
                      </span>
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      Crypto
                    </Badge>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
        </CommandList>

        <div className="border-t p-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground px-2">
            <div className="flex items-center gap-2">
              <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                ↑↓
              </kbd>
              <span>Navigate</span>
              <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                ↵
              </kbd>
              <span>Select</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                Esc
              </kbd>
              <span>Close</span>
            </div>
          </div>
        </div>
      </Command>
    </CommandDialog>
  );
}
