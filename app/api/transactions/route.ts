import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

const PAGE_SIZE = 20;

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));

    const portfolio = await prisma.portfolio.findFirst({
      where: {
        userId: session.user.id,
        isDefault: true,
      },
    });

    if (!portfolio) {
      return NextResponse.json({ data: { transactions: [], total: 0, page: 1 } });
    }

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where: { portfolioId: portfolio.id },
        include: { asset: true },
        orderBy: { timestamp: 'desc' },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      }),
      prisma.transaction.count({
        where: { portfolioId: portfolio.id },
      }),
    ]);

    const data = transactions.map((t) => ({
      id: t.id,
      symbol: t.asset.symbol,
      name: t.asset.name,
      assetType: t.asset.type,
      type: t.type,
      quantity: Number(t.quantity),
      price: Number(t.price),
      total: Number(t.total),
      timestamp: t.timestamp.toISOString(),
    }));

    return NextResponse.json({
      data: { transactions: data, total, page, pageSize: PAGE_SIZE },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { symbol, name, assetType, type, quantity, price, date } = body;

    if (!symbol || !name || !assetType || !type || !quantity || !price) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (type !== 'BUY' && type !== 'SELL') {
      return NextResponse.json({ error: 'Invalid transaction type' }, { status: 400 });
    }

    if (assetType !== 'STOCK' && assetType !== 'CRYPTO') {
      return NextResponse.json({ error: 'Invalid asset type' }, { status: 400 });
    }

    if (quantity <= 0 || price <= 0) {
      return NextResponse.json({ error: 'Quantity and price must be positive' }, { status: 400 });
    }

    const portfolio = await prisma.portfolio.findFirst({
      where: {
        userId: session.user.id,
        isDefault: true,
      },
    });

    if (!portfolio) {
      return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Upsert the asset
      const asset = await tx.asset.upsert({
        where: { symbol: symbol.toUpperCase() },
        update: {
          currentPrice: price,
          lastUpdated: new Date(),
        },
        create: {
          symbol: symbol.toUpperCase(),
          name,
          type: assetType,
          currentPrice: price,
        },
      });

      const existing = await tx.portfolioAsset.findUnique({
        where: {
          portfolioId_assetId: {
            portfolioId: portfolio.id,
            assetId: asset.id,
          },
        },
      });

      if (type === 'BUY') {
        if (existing) {
          const oldQty = Number(existing.quantity);
          const oldAvg = Number(existing.avgBuyPrice);
          const newAvg =
            (oldQty * oldAvg + quantity * price) / (oldQty + quantity);

          await tx.portfolioAsset.update({
            where: { id: existing.id },
            data: {
              quantity: oldQty + quantity,
              avgBuyPrice: newAvg,
            },
          });
        } else {
          await tx.portfolioAsset.create({
            data: {
              portfolioId: portfolio.id,
              assetId: asset.id,
              quantity,
              avgBuyPrice: price,
            },
          });
        }
      } else {
        // SELL
        if (!existing) {
          throw new Error('Cannot sell an asset you do not hold');
        }

        const currentQty = Number(existing.quantity);
        if (quantity > currentQty) {
          throw new Error(
            `Insufficient quantity. You hold ${currentQty} but tried to sell ${quantity}`
          );
        }

        const remainingQty = currentQty - quantity;
        if (remainingQty === 0) {
          await tx.portfolioAsset.delete({ where: { id: existing.id } });
        } else {
          await tx.portfolioAsset.update({
            where: { id: existing.id },
            data: { quantity: remainingQty },
          });
        }
      }

      // Record the transaction
      const transaction = await tx.transaction.create({
        data: {
          portfolioId: portfolio.id,
          assetId: asset.id,
          type,
          quantity,
          price,
          total: quantity * price,
          timestamp: date ? new Date(date) : new Date(),
        },
        include: { asset: true },
      });

      return transaction;
    });

    return NextResponse.json(
      {
        data: {
          id: result.id,
          symbol: result.asset.symbol,
          name: result.asset.name,
          assetType: result.asset.type,
          type: result.type,
          quantity: Number(result.quantity),
          price: Number(result.price),
          total: Number(result.total),
          timestamp: result.timestamp.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to create transaction';
    const status = message.includes('Cannot sell') || message.includes('Insufficient')
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
