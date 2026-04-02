import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getCandles } from '@/lib/services/finnhub';
import { getCoinOHLC, resolveTickerToCoinId } from '@/lib/services/coingecko';
import type { CandleResolution } from '@/types/finnhub';
import type { OHLCDays } from '@/types/coingecko';
import type { OHLCVCandle } from '@/types/api';

const VALID_RESOLUTIONS: CandleResolution[] = ['1', '5', '15', '30', '60', 'D', 'W', 'M'];

/** Map a resolution + from/to range to a CoinGecko days parameter */
function resolutionToDays(from: number, to: number): OHLCDays {
  const diffDays = Math.ceil((to - from) / 86400);
  if (diffDays <= 1) return 1;
  if (diffDays <= 7) return 7;
  if (diffDays <= 14) return 14;
  if (diffDays <= 30) return 30;
  if (diffDays <= 90) return 90;
  if (diffDays <= 180) return 180;
  return 365;
}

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

  try {
    if (type === 'stock') {
      if (!VALID_RESOLUTIONS.includes(resolution as CandleResolution)) {
        return NextResponse.json(
          { error: `Invalid resolution: must be one of ${VALID_RESOLUTIONS.join(', ')}` },
          { status: 400 },
        );
      }

      const result = await getCandles(symbol, resolution as CandleResolution, fromTs, toTs);
      if (!result.success || !result.data) {
        return NextResponse.json({ error: result.error ?? 'Failed to fetch candle data' }, { status: 502 });
      }

      const candles: OHLCVCandle[] = result.data.t.map((t, i) => ({
        time: t,
        open: result.data!.o[i]!,
        high: result.data!.h[i]!,
        low: result.data!.l[i]!,
        close: result.data!.c[i]!,
        volume: result.data!.v[i]!,
      }));

      return NextResponse.json({ data: candles });
    }

    // Crypto
    const coinIdResult = await resolveTickerToCoinId(symbol);
    if (!coinIdResult.success || !coinIdResult.data) {
      return NextResponse.json({ error: coinIdResult.error ?? 'Failed to resolve coin ID' }, { status: 502 });
    }

    const days = resolutionToDays(fromTs, toTs);
    const result = await getCoinOHLC(coinIdResult.data, days);
    if (!result.success || !result.data) {
      return NextResponse.json({ error: result.error ?? 'Failed to fetch OHLC data' }, { status: 502 });
    }

    const candles: OHLCVCandle[] = result.data.map(([timestamp, open, high, low, close]) => ({
      time: Math.floor(timestamp / 1000),
      open,
      high,
      low,
      close,
    }));

    return NextResponse.json({ data: candles });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
