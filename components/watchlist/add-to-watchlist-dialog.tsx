'use client';

import { useState } from 'react';
import { useAssetSearch } from '@/hooks/use-asset-search';
import { useAddWatchlistItem } from '@/hooks/use-watchlists';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { SearchResult } from '@/types/api';

interface AddToWatchlistDialogProps {
  watchlistId: string;
}

export function AddToWatchlistDialog({ watchlistId }: AddToWatchlistDialogProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: searchResults, isLoading: isSearching } = useAssetSearch(searchQuery);
  const addItem = useAddWatchlistItem();

  function handleSelect(result: SearchResult) {
    addItem.mutate(
      {
        watchlistId,
        symbol: result.symbol,
        name: result.name,
        assetType: result.type === 'stock' ? 'STOCK' : 'CRYPTO',
      },
      {
        onSuccess: () => {
          toast.success(`${result.symbol} added to watchlist`);
          setSearchQuery('');
          setOpen(false);
        },
        onError: (err: Error) => {
          toast.error('Failed to add', { description: err.message });
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearchQuery(''); }}>
      <DialogTrigger render={<Button size="sm" />}>
        <Plus data-icon="inline-start" />
        Add Asset
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Asset to Watchlist</DialogTitle>
        </DialogHeader>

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
                className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-muted disabled:opacity-50"
                onClick={() => handleSelect(result)}
                disabled={addItem.isPending}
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
      </DialogContent>
    </Dialog>
  );
}
