import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { searchSymbol } from '@/lib/services/finnhub';
import { searchCoins } from '@/lib/services/coingecko';
import type { SearchResult } from '@/types/api';

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');
  const type = searchParams.get('type');

  if (!q || q.length < 2) {
    return NextResponse.json({ error: 'Query must be at least 2 characters' }, { status: 400 });
  }

  if (type && type !== 'stock' && type !== 'crypto') {
    return NextResponse.json({ error: 'Invalid type parameter: must be "stock" or "crypto"' }, { status: 400 });
  }

  try {
    const results: SearchResult[] = [];

    if (!type || type === 'stock') {
      const stockResult = await searchSymbol(q);
      if (stockResult.success && stockResult.data) {
        for (const match of stockResult.data) {
          results.push({
            symbol: match.symbol,
            name: match.description,
            type: 'stock',
            exchange: undefined,
          });
        }
      }
    }

    if (!type || type === 'crypto') {
      const cryptoResult = await searchCoins(q);
      if (cryptoResult.success && cryptoResult.data) {
        for (const coin of cryptoResult.data) {
          results.push({
            symbol: coin.symbol.toUpperCase(),
            name: coin.name,
            type: 'crypto',
          });
        }
      }
    }

    return NextResponse.json({ data: results });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
