export const portfolioKeys = {
  all: ['portfolio'] as const,
  holdings: () => [...portfolioKeys.all, 'holdings'] as const,
};

export const transactionKeys = {
  all: ['transactions'] as const,
  list: (page?: number) => [...transactionKeys.all, 'list', page ?? 1] as const,
};

export const assetKeys = {
  all: ['assets'] as const,
  quotes: () => [...assetKeys.all, 'quote'] as const,
  quote: (symbol: string, type: string) =>
    [...assetKeys.quotes(), symbol, type] as const,
  searches: () => [...assetKeys.all, 'search'] as const,
  search: (query: string, type?: string) =>
    [...assetKeys.searches(), query, type ?? 'all'] as const,
  histories: () => [...assetKeys.all, 'history'] as const,
  history: (symbol: string, type: string, resolution: string) =>
    [...assetKeys.histories(), symbol, type, resolution] as const,
};
