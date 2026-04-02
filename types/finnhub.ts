// Finnhub API response types

export interface FinnhubQuote {
  /** Current price */
  c: number;
  /** Change */
  d: number;
  /** Percent change */
  dp: number;
  /** High price of the day */
  h: number;
  /** Low price of the day */
  l: number;
  /** Open price of the day */
  o: number;
  /** Previous close price */
  pc: number;
  /** Timestamp */
  t: number;
}

export interface FinnhubSearchResult {
  /** Number of results */
  count: number;
  /** Array of search results */
  result: FinnhubSearchMatch[];
}

export interface FinnhubSearchMatch {
  /** Symbol description */
  description: string;
  /** Display symbol */
  displaySymbol: string;
  /** Unique symbol */
  symbol: string;
  /** Security type */
  type: string;
}

export interface FinnhubCompanyProfile {
  /** Country of company's headquarter */
  country: string;
  /** Currency used in company filings */
  currency: string;
  /** Listed exchange */
  exchange: string;
  /** Finnhub industry classification */
  finnhubIndustry: string;
  /** IPO date */
  ipo: string;
  /** Logo image URL */
  logo: string;
  /** Market capitalization */
  marketCapitalization: number;
  /** Company name */
  name: string;
  /** Company phone number */
  phone: string;
  /** Share outstanding */
  shareOutstanding: number;
  /** Company ticker */
  ticker: string;
  /** Company website */
  weburl: string;
}

export interface FinnhubCandles {
  /** List of close prices */
  c: number[];
  /** List of high prices */
  h: number[];
  /** List of low prices */
  l: number[];
  /** List of open prices */
  o: number[];
  /** Status of the response ("ok" or "no_data") */
  s: string;
  /** List of timestamps */
  t: number[];
  /** List of volume data */
  v: number[];
}

export type CandleResolution = '1' | '5' | '15' | '30' | '60' | 'D' | 'W' | 'M';

export interface Result<T> {
  success: boolean;
  data?: T;
  error?: string;
}
