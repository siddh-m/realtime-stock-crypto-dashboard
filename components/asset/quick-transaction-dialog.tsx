'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { transactionKeys, portfolioKeys } from '@/lib/query-keys';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2 } from 'lucide-react';

interface QuickTransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  symbol: string;
  name: string;
  assetType: 'STOCK' | 'CRYPTO';
  currentPrice: number;
  defaultType: 'BUY' | 'SELL';
}

export function QuickTransactionDialog({
  open,
  onOpenChange,
  symbol,
  name,
  assetType,
  currentPrice,
  defaultType,
}: QuickTransactionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && (
          <QuickTransactionForm
            symbol={symbol}
            name={name}
            assetType={assetType}
            currentPrice={currentPrice}
            defaultType={defaultType}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface QuickTransactionFormProps {
  symbol: string;
  name: string;
  assetType: 'STOCK' | 'CRYPTO';
  currentPrice: number;
  defaultType: 'BUY' | 'SELL';
  onClose: () => void;
}

function QuickTransactionForm({
  symbol,
  name,
  assetType,
  currentPrice,
  defaultType,
  onClose,
}: QuickTransactionFormProps) {
  const [txType, setTxType] = useState(defaultType);
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState(currentPrice.toString());
  const [error, setError] = useState('');

  const queryClient = useQueryClient();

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
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? 'Failed to create transaction');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: transactionKeys.all });
      queryClient.invalidateQueries({ queryKey: portfolioKeys.all });
      onClose();
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const qty = parseFloat(quantity);
    const prc = parseFloat(price);

    if (isNaN(qty) || qty <= 0) {
      setError('Quantity must be a positive number');
      return;
    }
    if (isNaN(prc) || prc <= 0) {
      setError('Price must be a positive number');
      return;
    }

    createMutation.mutate({
      symbol,
      name,
      assetType,
      type: txType,
      quantity: qty,
      price: prc,
      date: new Date().toISOString(),
    });
  }

  const total = (parseFloat(quantity) || 0) * (parseFloat(price) || 0);

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {txType === 'BUY' ? 'Buy' : 'Sell'} {symbol}
        </DialogTitle>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-md bg-muted px-3 py-2 text-sm">
          <span className="font-medium">{symbol}</span>
          <span className="ml-2 text-muted-foreground">{name}</span>
        </div>

        <div className="space-y-2">
          <Label>Type</Label>
          <Select
            value={txType}
            onValueChange={(val) => setTxType(val as 'BUY' | 'SELL')}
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
            <Label htmlFor="quick-tx-quantity">Quantity</Label>
            <Input
              id="quick-tx-quantity"
              type="number"
              step="any"
              min="0"
              placeholder="0.00"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="quick-tx-price">Price (USD)</Label>
            <Input
              id="quick-tx-price"
              type="number"
              step="any"
              min="0"
              placeholder="0.00"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
        </div>

        {total > 0 && (
          <p className="text-sm text-muted-foreground">
            Total: ${total.toFixed(2)}
          </p>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}

        <DialogFooter>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending && (
              <Loader2 className="mr-2 size-4 animate-spin" />
            )}
            {txType === 'BUY' ? 'Buy' : 'Sell'} {symbol}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
