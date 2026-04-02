import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const portfolio = await prisma.portfolio.findFirst({
      where: {
        userId: session.user.id,
        isDefault: true,
      },
      include: {
        portfolioAssets: {
          include: {
            asset: true,
          },
        },
      },
    });

    if (!portfolio) {
      return NextResponse.json({ data: { holdings: [] } });
    }

    const holdings = portfolio.portfolioAssets.map((pa) => ({
      id: pa.id,
      symbol: pa.asset.symbol,
      name: pa.asset.name,
      type: pa.asset.type,
      quantity: Number(pa.quantity),
      avgBuyPrice: Number(pa.avgBuyPrice),
      currentPrice: Number(pa.asset.currentPrice),
      assetId: pa.assetId,
    }));

    return NextResponse.json({ data: { holdings, portfolioId: portfolio.id } });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch portfolio' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { symbol, name, type, quantity, price } = body;

    if (!symbol || !name || !type || !quantity || !price) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (type !== 'STOCK' && type !== 'CRYPTO') {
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
      // Upsert the asset record
      const asset = await tx.asset.upsert({
        where: { symbol: symbol.toUpperCase() },
        update: {
          currentPrice: price,
          lastUpdated: new Date(),
        },
        create: {
          symbol: symbol.toUpperCase(),
          name,
          type,
          currentPrice: price,
        },
      });

      // Check existing holding
      const existing = await tx.portfolioAsset.findUnique({
        where: {
          portfolioId_assetId: {
            portfolioId: portfolio.id,
            assetId: asset.id,
          },
        },
      });

      let portfolioAsset;
      if (existing) {
        // Recalculate avg buy price: ((oldQty * oldAvg) + (newQty * newPrice)) / (oldQty + newQty)
        const oldQty = Number(existing.quantity);
        const oldAvg = Number(existing.avgBuyPrice);
        const newQty = quantity;
        const newAvg = ((oldQty * oldAvg) + (newQty * price)) / (oldQty + newQty);

        portfolioAsset = await tx.portfolioAsset.update({
          where: { id: existing.id },
          data: {
            quantity: oldQty + newQty,
            avgBuyPrice: newAvg,
          },
        });
      } else {
        portfolioAsset = await tx.portfolioAsset.create({
          data: {
            portfolioId: portfolio.id,
            assetId: asset.id,
            quantity,
            avgBuyPrice: price,
          },
        });
      }

      // Record a BUY transaction
      await tx.transaction.create({
        data: {
          portfolioId: portfolio.id,
          assetId: asset.id,
          type: 'BUY',
          quantity,
          price,
          total: quantity * price,
        },
      });

      return portfolioAsset;
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to add asset' }, { status: 500 });
  }
}
