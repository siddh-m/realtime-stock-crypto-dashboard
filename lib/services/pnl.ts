/**
 * P&L calculation service.
 *
 * Pure functions that compute unrealised profit/loss, daily change, and
 * portfolio-level aggregates from holdings + live price data.
 */

export interface HoldingInput {
  symbol: string;
  name: string;
  type: "stock" | "crypto" | "STOCK" | "CRYPTO";
  quantity: number;
  avgBuyPrice: number;
  currentPrice: number;
}

export interface LivePrice {
  price: number;
  changePercent: number;
}

// ── Per-holding P&L ────────────────────────────────────────────────

export interface HoldingPnl {
  symbol: string;
  name: string;
  type: "stock" | "crypto" | "STOCK" | "CRYPTO";
  quantity: number;
  avgBuyPrice: number;
  livePrice: number;
  value: number;
  /** Unrealised P&L = (livePrice − avgBuyPrice) × quantity */
  unrealisedPnl: number;
  /** Return % = (livePrice − avgBuyPrice) / avgBuyPrice × 100 */
  returnPercent: number;
  /** Daily change $ = quantity × livePrice × changePercent / 100 */
  dailyChange: number;
  /** Raw daily change % from the quote */
  dailyChangePercent: number;
}

export function calcHoldingPnl(
  holding: HoldingInput,
  live?: LivePrice | null
): HoldingPnl {
  const livePrice = live?.price ?? holding.currentPrice;
  const changePercent = live?.changePercent ?? 0;

  const value = holding.quantity * livePrice;
  const unrealisedPnl = (livePrice - holding.avgBuyPrice) * holding.quantity;
  const returnPercent =
    holding.avgBuyPrice > 0
      ? ((livePrice - holding.avgBuyPrice) / holding.avgBuyPrice) * 100
      : 0;
  const dailyChange = (holding.quantity * livePrice * changePercent) / 100;

  return {
    symbol: holding.symbol,
    name: holding.name,
    type: holding.type,
    quantity: holding.quantity,
    avgBuyPrice: holding.avgBuyPrice,
    livePrice,
    value,
    unrealisedPnl,
    returnPercent,
    dailyChange,
    dailyChangePercent: changePercent,
  };
}

// ── Portfolio-level aggregates ─────────────────────────────────────

export interface PortfolioPnl {
  totalValue: number;
  totalInvested: number;
  totalPnl: number;
  totalReturnPercent: number;
  dailyPnl: number;
  dailyPnlPercent: number;
  assetCount: number;
  topMover: { symbol: string; changePercent: number };
  holdings: HoldingPnl[];
}

export function calcPortfolioPnl(
  holdings: HoldingInput[],
  livePrices: (LivePrice | null | undefined)[]
): PortfolioPnl {
  const items = holdings.map((h, i) => calcHoldingPnl(h, livePrices[i]));

  const totalValue = items.reduce((s, h) => s + h.value, 0);
  const totalInvested = items.reduce(
    (s, h) => s + h.quantity * h.avgBuyPrice,
    0
  );
  const totalPnl = totalValue - totalInvested;
  const totalReturnPercent =
    totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

  const dailyPnl = items.reduce((s, h) => s + h.dailyChange, 0);
  const dailyPnlPercent =
    totalValue > 0 ? (dailyPnl / (totalValue - dailyPnl)) * 100 : 0;

  let topMover = { symbol: "-", changePercent: 0 };
  for (const h of items) {
    if (Math.abs(h.dailyChangePercent) > Math.abs(topMover.changePercent)) {
      topMover = { symbol: h.symbol, changePercent: h.dailyChangePercent };
    }
  }

  return {
    totalValue,
    totalInvested,
    totalPnl,
    totalReturnPercent,
    dailyPnl,
    dailyPnlPercent,
    assetCount: items.length,
    topMover,
    holdings: items,
  };
}
