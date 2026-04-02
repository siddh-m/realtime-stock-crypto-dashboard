'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  useWatchlists,
  useCreateWatchlist,
  useRenameWatchlist,
  useDeleteWatchlist,
  useRemoveWatchlistItem,
} from '@/hooks/use-watchlists';
import { useAssetQuote } from '@/hooks/use-asset-quote';
import { useAssetHistory } from '@/hooks/use-asset-history';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Eye, Plus, Pencil, Trash2, X, ArrowUp, ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatCurrency, formatPercent } from '@/lib/utils/format';
import { toast } from 'sonner';
import { AddToWatchlistDialog } from './add-to-watchlist-dialog';
import { Sparkline } from './sparkline';
import type { WatchlistItemData, WatchlistData } from '@/types/api';

/** Shared hook to get live data for a watchlist item */
function useWatchlistItemData(item: WatchlistItemData) {
  const assetType = item.asset.type === 'STOCK' ? 'stock' : 'crypto';
  const { data: quote } = useAssetQuote(item.asset.symbol, assetType as 'stock' | 'crypto');
  const { data: history } = useAssetHistory(item.asset.symbol, assetType as 'stock' | 'crypto', '1W');

  const price = quote?.price ?? Number(item.asset.currentPrice);
  const change = quote?.changePercent ?? 0;
  const isPositive = change >= 0;
  const sparkData = history ? history.map((c) => c.close) : [];

  return { assetType, price, change, isPositive, sparkData };
}

/** Row with live price data and sparkline for one watchlist item */
function WatchlistItemRow({
  item,
  watchlistId,
}: {
  item: WatchlistItemData;
  watchlistId: string;
}) {
  const { assetType, price, change, isPositive, sparkData } = useWatchlistItemData(item);
  const removeItem = useRemoveWatchlistItem();

  return (
    <TableRow>
      <TableCell>
        <Link
          href={`/asset/${item.asset.symbol}?type=${assetType}`}
          className="flex flex-col hover:underline"
        >
          <span className="font-medium">{item.asset.symbol}</span>
          <span className="text-xs text-muted-foreground">{item.asset.name}</span>
        </Link>
      </TableCell>
      <TableCell>
        <Badge variant="outline" className="text-xs">
          {assetType}
        </Badge>
      </TableCell>
      <TableCell className="text-right font-medium">
        {formatCurrency(price)}
      </TableCell>
      <TableCell className="text-right">
        <span
          className={cn(
            'inline-flex items-center gap-0.5 text-sm',
            isPositive ? 'text-green-500' : 'text-red-500',
          )}
        >
          {isPositive ? (
            <ArrowUp className="size-3" />
          ) : (
            <ArrowDown className="size-3" />
          )}
          {formatPercent(change)}
        </span>
      </TableCell>
      <TableCell>
        <Sparkline data={sparkData} width={80} height={24} />
      </TableCell>
      <TableCell className="text-right">
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            removeItem.mutate(
              { watchlistId, assetId: item.assetId },
              {
                onSuccess: () => toast.success(`${item.asset.symbol} removed`),
                onError: (err: Error) => toast.error(err.message),
              },
            )
          }
          disabled={removeItem.isPending}
        >
          <X className="size-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

/** Mobile card for a single watchlist item */
function WatchlistItemCard({
  item,
  watchlistId,
}: {
  item: WatchlistItemData;
  watchlistId: string;
}) {
  const { assetType, price, change, isPositive, sparkData } = useWatchlistItemData(item);
  const removeItem = useRemoveWatchlistItem();

  return (
    <Card size="sm">
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between">
          <Link
            href={`/asset/${item.asset.symbol}?type=${assetType}`}
            className="hover:underline"
          >
            <span className="font-semibold">{item.asset.symbol}</span>
            <Badge variant="outline" className="ml-2 text-xs">{assetType}</Badge>
            <p className="text-xs text-muted-foreground">{item.asset.name}</p>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              removeItem.mutate(
                { watchlistId, assetId: item.assetId },
                {
                  onSuccess: () => toast.success(`${item.asset.symbol} removed`),
                  onError: (err: Error) => toast.error(err.message),
                },
              )
            }
            disabled={removeItem.isPending}
          >
            <X className="size-4" />
          </Button>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-lg font-medium">{formatCurrency(price)}</span>
          <span
            className={cn(
              'inline-flex items-center gap-0.5 text-sm',
              isPositive ? 'text-green-500' : 'text-red-500',
            )}
          >
            {isPositive ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
            {formatPercent(change)}
          </span>
        </div>
        <Sparkline data={sparkData} width={120} height={28} />
      </CardContent>
    </Card>
  );
}

/** Renders the table of items for a single watchlist */
function WatchlistTable({ watchlist }: { watchlist: WatchlistData }) {
  if (watchlist.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Eye className="mb-4 size-12" />
        <p className="text-lg font-medium">No assets in this watchlist</p>
        <p className="text-sm">Add assets to start tracking their prices.</p>
      </div>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Asset</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">24h Change</TableHead>
              <TableHead>7d Trend</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {watchlist.items.map((item) => (
              <WatchlistItemRow
                key={item.id}
                item={item}
                watchlistId={watchlist.id}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile card layout */}
      <div className="space-y-3 md:hidden">
        {watchlist.items.map((item) => (
          <WatchlistItemCard
            key={item.id}
            item={item}
            watchlistId={watchlist.id}
          />
        ))}
      </div>
    </>
  );
}

/** Dialog to create a new named watchlist */
function CreateWatchlistDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const createWatchlist = useCreateWatchlist();

  function handleCreate() {
    if (!name.trim()) return;
    createWatchlist.mutate(name.trim(), {
      onSuccess: () => {
        toast.success(`Watchlist "${name.trim()}" created`);
        setName('');
        setOpen(false);
      },
      onError: (err: Error) => {
        toast.error('Failed to create watchlist', { description: err.message });
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setName(''); }}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Plus data-icon="inline-start" />
        New Watchlist
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Create Watchlist</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="watchlist-name">Name</Label>
          <Input
            id="watchlist-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Tech Stocks"
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
          />
        </div>
        <DialogFooter>
          <Button onClick={handleCreate} disabled={!name.trim() || createWatchlist.isPending}>
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Inline rename + delete actions for a watchlist */
function WatchlistActions({ watchlist }: { watchlist: WatchlistData }) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [newName, setNewName] = useState(watchlist.name);
  const renameWatchlist = useRenameWatchlist();
  const deleteWatchlist = useDeleteWatchlist();

  function handleRename() {
    if (!newName.trim()) return;
    renameWatchlist.mutate(
      { id: watchlist.id, name: newName.trim() },
      {
        onSuccess: () => {
          toast.success('Watchlist renamed');
          setRenameOpen(false);
        },
        onError: (err: Error) => toast.error(err.message),
      },
    );
  }

  return (
    <div className="flex items-center gap-1">
      <Dialog open={renameOpen} onOpenChange={(o) => { setRenameOpen(o); if (o) setNewName(watchlist.name); }}>
        <DialogTrigger render={<Button variant="ghost" size="sm" />}>
          <Pencil className="size-3.5" />
        </DialogTrigger>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename Watchlist</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rename-watchlist">Name</Label>
            <Input
              id="rename-watchlist"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleRename(); }}
            />
          </div>
          <DialogFooter>
            <Button onClick={handleRename} disabled={!newName.trim() || renameWatchlist.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="ghost" size="sm" />}>
          <Trash2 className="size-3.5 text-destructive" />
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete watchlist?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &quot;{watchlist.name}&quot; and all its items.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                deleteWatchlist.mutate(watchlist.id, {
                  onSuccess: () => toast.success('Watchlist deleted'),
                  onError: (err: Error) => toast.error(err.message),
                })
              }
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function WatchlistContent() {
  const { data: watchlists, isLoading } = useWatchlists();
  const [activeTab, setActiveTab] = useState<string | undefined>(undefined);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-32" />
        </div>
        <Skeleton className="h-8 w-64" />
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const lists = watchlists ?? [];

  // Set active tab to first watchlist if not set
  const currentTab = activeTab && lists.some((w) => w.id === activeTab)
    ? activeTab
    : lists[0]?.id;

  const activeWatchlist = lists.find((w) => w.id === currentTab);

  if (lists.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Watchlist</h1>
          <CreateWatchlistDialog />
        </div>
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Eye className="mb-4 size-12" />
          <p className="text-lg font-medium">No watchlists yet</p>
          <p className="text-sm">Create a watchlist to start tracking asset prices.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Watchlist</h1>
        <div className="flex items-center gap-2">
          {activeWatchlist && (
            <AddToWatchlistDialog watchlistId={activeWatchlist.id} />
          )}
          <CreateWatchlistDialog />
        </div>
      </div>

      <Tabs value={currentTab} onValueChange={setActiveTab}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="overflow-x-auto">
            <TabsList>
              {lists.map((wl) => (
                <TabsTrigger key={wl.id} value={wl.id}>
                  {wl.name}
                  <Badge variant="outline" className="ml-1.5 text-xs">
                    {wl.items.length}
                  </Badge>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {activeWatchlist && <WatchlistActions watchlist={activeWatchlist} />}
        </div>

        {lists.map((wl) => (
          <TabsContent key={wl.id} value={wl.id}>
            <WatchlistTable watchlist={wl} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
