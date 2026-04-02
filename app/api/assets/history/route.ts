import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getOrFetchHistory } from '@/lib/services/price-history';
import type { CandleResolution } from '@/types/finnhub';

const VALID_RESOLUTIONS: CandleResolution[] = ['1', '5', '15', '30', '60', 'D', 'W', 'M'];

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get('symbol');
  const type = searchParams.get('type');
  const resolution = searchParams.get('resolution') ?? 'D';
  const from = searchParams.get('from');
  const to = searchParams.get('to');

  if (!symbol) {
    return NextResponse.json({ error: 'Missing required parameter: symbol' }, { status: 400 });
  }

  if (!type || (type !== 'stock' && type !== 'crypto')) {
    return NextResponse.json({ error: 'Invalid type parameter: must be "stock" or "crypto"' }, { status: 400 });
  }

  if (!from || !to) {
    return NextResponse.json({ error: 'Missing required parameters: from and to (UNIX timestamps)' }, { status: 400 });
  }

  const fromTs = parseInt(from, 10);
  const toTs = parseInt(to, 10);

  if (isNaN(fromTs) || isNaN(toTs)) {
    return NextResponse.json({ error: 'from and to must be valid UNIX timestamps' }, { status: 400 });
  }

  if (!VALID_RESOLUTIONS.includes(resolution as CandleResolution)) {
    return NextResponse.json(
      { error: `Invalid resolution: must be one of ${VALID_RESOLUTIONS.join(', ')}` },
      { status: 400 },
    );
  }

  try {
    const result = await getOrFetchHistory(
      symbol,
      type as 'stock' | 'crypto',
      fromTs,
      toTs,
      resolution as CandleResolution,
    );

    if (!result.success || !result.data) {
      return NextResponse.json({ error: result.error ?? 'Failed to fetch history data' }, { status: 502 });
    }

    return NextResponse.json({ data: result.data });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
