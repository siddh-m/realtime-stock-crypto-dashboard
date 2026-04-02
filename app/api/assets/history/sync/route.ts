import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { syncPriceHistory } from '@/lib/services/price-history';
import type { CandleResolution } from '@/types/finnhub';

const VALID_RESOLUTIONS: CandleResolution[] = ['1', '5', '15', '30', '60', 'D', 'W', 'M'];

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { symbol?: string; type?: string; from?: number; to?: number; resolution?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { symbol, type, from, to, resolution = 'D' } = body;

  if (!symbol) {
    return NextResponse.json({ error: 'Missing required field: symbol' }, { status: 400 });
  }

  if (!type || (type !== 'stock' && type !== 'crypto')) {
    return NextResponse.json({ error: 'Invalid type: must be "stock" or "crypto"' }, { status: 400 });
  }

  if (!from || !to || typeof from !== 'number' || typeof to !== 'number') {
    return NextResponse.json({ error: 'Missing or invalid fields: from and to (UNIX timestamps)' }, { status: 400 });
  }

  if (!VALID_RESOLUTIONS.includes(resolution as CandleResolution)) {
    return NextResponse.json(
      { error: `Invalid resolution: must be one of ${VALID_RESOLUTIONS.join(', ')}` },
      { status: 400 },
    );
  }

  const result = await syncPriceHistory(
    symbol,
    type as 'stock' | 'crypto',
    from,
    to,
    resolution as CandleResolution,
  );

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 502 });
  }

  return NextResponse.json({ data: result.data });
}
