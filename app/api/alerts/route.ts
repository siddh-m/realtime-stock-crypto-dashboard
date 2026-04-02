import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const alerts = await prisma.alert.findMany({
      where: { userId: session.user.id },
      include: { asset: { select: { symbol: true, name: true, type: true, currentPrice: true } } },
      orderBy: { createdAt: "desc" },
    });

    const data = alerts.map((a) => ({
      id: a.id,
      assetId: a.assetId,
      symbol: a.asset.symbol,
      name: a.asset.name,
      type: a.asset.type === "STOCK" ? "stock" : "crypto",
      targetPrice: Number(a.targetPrice),
      condition: a.condition,
      isTriggered: a.isTriggered,
      isActive: a.isActive,
      currentPrice: Number(a.asset.currentPrice),
      createdAt: a.createdAt.toISOString(),
      triggeredAt: a.triggeredAt?.toISOString() ?? null,
    }));

    return NextResponse.json({ data });
  } catch {
    return NextResponse.json({ error: "Failed to fetch alerts" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { symbol, name, type, targetPrice, condition } = body;

    if (!symbol || !name || !type || !targetPrice || !condition) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (type !== "STOCK" && type !== "CRYPTO") {
      return NextResponse.json({ error: "Invalid asset type" }, { status: 400 });
    }

    if (targetPrice <= 0) {
      return NextResponse.json({ error: "Target price must be positive" }, { status: 400 });
    }

    if (condition !== "ABOVE" && condition !== "BELOW") {
      return NextResponse.json({ error: "Condition must be ABOVE or BELOW" }, { status: 400 });
    }

    // Upsert the asset so alert can reference it
    const asset = await prisma.asset.upsert({
      where: { symbol: symbol.toUpperCase() },
      update: {},
      create: {
        symbol: symbol.toUpperCase(),
        name,
        type,
        currentPrice: 0,
      },
    });

    const alert = await prisma.alert.create({
      data: {
        userId: session.user.id,
        assetId: asset.id,
        targetPrice,
        condition,
      },
      include: { asset: { select: { symbol: true, name: true, type: true, currentPrice: true } } },
    });

    return NextResponse.json({
      data: {
        id: alert.id,
        assetId: alert.assetId,
        symbol: alert.asset.symbol,
        name: alert.asset.name,
        type: alert.asset.type === "STOCK" ? "stock" : "crypto",
        targetPrice: Number(alert.targetPrice),
        condition: alert.condition,
        isTriggered: alert.isTriggered,
        isActive: alert.isActive,
        currentPrice: Number(alert.asset.currentPrice),
        createdAt: alert.createdAt.toISOString(),
        triggeredAt: null,
      },
    }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create alert" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, isActive } = body;

    if (!id || typeof isActive !== "boolean") {
      return NextResponse.json({ error: "Missing id or isActive field" }, { status: 400 });
    }

    // Verify alert belongs to user
    const existing = await prisma.alert.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Alert not found" }, { status: 404 });
    }

    const updated = await prisma.alert.update({
      where: { id },
      data: { isActive },
    });

    return NextResponse.json({
      data: {
        id: updated.id,
        isActive: updated.isActive,
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to update alert" }, { status: 500 });
  }
}
