import { prisma } from "@/lib/prisma";

export interface TriggeredAlert {
  id: string;
  symbol: string;
  name: string;
  targetPrice: number;
  condition: "ABOVE" | "BELOW";
  currentPrice: number;
}

/**
 * Checks all active alerts for a given asset against the current price.
 * Returns the list of alerts that were triggered and marks them in the DB.
 */
export async function checkAlertsForAsset(
  assetId: string,
  currentPrice: number,
): Promise<TriggeredAlert[]> {
  const activeAlerts = await prisma.alert.findMany({
    where: { assetId, isActive: true, isTriggered: false },
    include: { asset: { select: { symbol: true, name: true } } },
  });

  const triggered: TriggeredAlert[] = [];

  for (const alert of activeAlerts) {
    const target = Number(alert.targetPrice);
    const conditionMet =
      alert.condition === "ABOVE"
        ? currentPrice >= target
        : currentPrice <= target;

    if (conditionMet) {
      triggered.push({
        id: alert.id,
        symbol: alert.asset.symbol,
        name: alert.asset.name,
        targetPrice: target,
        condition: alert.condition,
        currentPrice,
      });
    }
  }

  if (triggered.length > 0) {
    await prisma.alert.updateMany({
      where: { id: { in: triggered.map((a) => a.id) } },
      data: { isTriggered: true, isActive: false, triggeredAt: new Date() },
    });
  }

  return triggered;
}

/**
 * Checks all active alerts across all assets.
 * Fetches current prices from the Asset table.
 */
export async function checkAllAlerts(): Promise<TriggeredAlert[]> {
  const activeAlerts = await prisma.alert.findMany({
    where: { isActive: true, isTriggered: false },
    include: { asset: { select: { id: true, symbol: true, name: true, currentPrice: true } } },
  });

  const triggered: TriggeredAlert[] = [];

  for (const alert of activeAlerts) {
    const currentPrice = Number(alert.asset.currentPrice);
    const target = Number(alert.targetPrice);
    const conditionMet =
      alert.condition === "ABOVE"
        ? currentPrice >= target
        : currentPrice <= target;

    if (conditionMet) {
      triggered.push({
        id: alert.id,
        symbol: alert.asset.symbol,
        name: alert.asset.name,
        targetPrice: target,
        condition: alert.condition,
        currentPrice,
      });
    }
  }

  if (triggered.length > 0) {
    await prisma.alert.updateMany({
      where: { id: { in: triggered.map((a) => a.id) } },
      data: { isTriggered: true, isActive: false, triggeredAt: new Date() },
    });
  }

  return triggered;
}
