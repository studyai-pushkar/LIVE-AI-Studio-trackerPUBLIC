export type CostBasisMethod = 'WAC' | 'FIFO';

export type NavSection =
  | 'overview'
  | 'holdings'
  | 'recent'
  | 'history'
  | 'analytics'
  | 'reports'
  | 'settings';

export type SheetRole = 'transactions' | 'prices' | 'holdings' | 'history' | 'ignore';

export type TxFieldKey =
  | 'date'
  | 'stockName'
  | 'symbol'
  | 'type'
  | 'quantity'
  | 'price'
  | 'value'
  | 'charges'
  | 'dematAccount'
  | 'sector'
  | 'orderId'
  | 'notes'
  | 'exchange'
  | 'currentPrice'
  | 'prevClose'
  | 'dayChange'
  | 'dayChangePct';

export type PriceFieldKey =
  | 'symbol'
  | 'stockName'
  | 'currentPrice'
  | 'prevClose'
  | 'dayChange'
  | 'dayChangePct'
  | 'sector'
  | 'exchange'
  | 'priceUpdatedAt';

export type HoldingsFieldKey =
  | 'symbol'
  | 'stockName'
  | 'quantity'
  | 'avgPrice'
  | 'currentPrice'
  | 'investedValue'
  | 'currentValue'
  | 'pnl'
  | 'dematAccount'
  | 'sector'
  | 'prevClose'
  | 'dayChange'
  | 'dayChangePct';

export type HistoryFieldKey = 'date' | 'symbol' | 'closePrice';

export interface SheetTabMeta {
  sheetId: number;
  title: string;
  index: number;
  rowCount: number;
  columnCount: number;
  hidden?: boolean;
}

export interface SheetTabRawData {
  meta: SheetTabMeta;
  values: string[][];
}

export interface TabMappingConfig {
  role: SheetRole;
  headerRowIndex: number; // 0-based index into tab.values
  defaultDematAccount: string;
  txColumns: Partial<Record<TxFieldKey, number>>;
  priceColumns: Partial<Record<PriceFieldKey, number>>;
  holdingsColumns: Partial<Record<HoldingsFieldKey, number>>;
  historyColumns: Partial<Record<HistoryFieldKey, number>>;
}

export interface WorkbookConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  tabMappings: Record<string, TabMappingConfig>;
  updatedAt: string;
}

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink?: string;
}

export type TransactionType = 'BUY' | 'SELL';

export interface NormalizedTransaction {
  id: string;
  sheetName: string;
  rowNumber: number; // 1-based sheet row
  date: string; // YYYY-MM-DD
  dateDisplay: string;
  timestamp: number;
  stockName: string;
  symbol: string;
  exchange: string;
  type: TransactionType;
  quantity: number;
  price: number;
  grossValue: number;
  charges: number;
  netValue: number; // BUY: gross + charges, SELL: gross - charges
  dematAccount: string;
  sector: string;
  orderId: string;
  notes: string;
  fingerprint: string;
  isDuplicate: boolean;
  // Computed during ledger replay:
  costBasisRemoved?: number;
  realisedPnl?: number;
  avgCostAfter?: number;
  qtyAfter?: number;
}

export interface MarketPriceQuote {
  symbol: string;
  stockName?: string;
  currentPrice: number | null;
  prevClose: number | null;
  dayChange: number | null; // absolute per-share change
  dayChangePct: number | null; // percentage e.g. 1.25 for +1.25%
  sector?: string;
  exchange?: string;
  sourceTab: string;
  updatedAt?: string;
}

export interface HistoricalPricePoint {
  date: string;
  timestamp: number;
  price: number;
}

export interface HoldingPosition {
  key: string; // `${symbol}__${dematAccount}` or symbol when grouped
  symbol: string;
  stockName: string;
  exchange: string;
  dematAccount: string;
  sector: string;
  quantity: number;
  totalBuyQty: number;
  totalSellQty: number;
  avgBuyPrice: number;
  investedValue: number; // remaining holding cost basis
  currentPrice: number | null;
  prevClose: number | null;
  currentValue: number | null;
  unrealisedPnl: number | null;
  unrealisedReturnPct: number | null;
  realisedPnl: number;
  totalPnl: number | null;
  todayPnl: number | null;
  todayPnlPct: number | null;
  unmatchedSellQty: number;
  transactionCount: number;
  lastTransactionDate: string;
  priceSourceTab?: string;
}

export interface ClosedPosition {
  symbol: string;
  stockName: string;
  dematAccount: string;
  sector: string;
  totalBuyQty: number;
  totalSellQty: number;
  totalBuyCost: number;
  totalSellProceeds: number;
  realisedPnl: number;
  returnPct: number | null;
  lastTransactionDate: string;
  transactionCount: number;
}

export interface SkippedRowIssue {
  sheetName: string;
  rowNumber: number;
  reason: string;
  rawPreview: string;
}

export interface SheetReconciliationRow {
  symbol: string;
  dematAccount: string;
  sheetQty: number | null;
  computedQty: number;
  qtyDiff: number | null;
  sheetValue: number | null;
  computedValue: number | null;
  sourceTab: string;
}

export interface ValidationReport {
  skippedRows: SkippedRowIssue[];
  duplicateRows: NormalizedTransaction[];
  unpricedSymbols: string[];
  unmatchedSells: Array<{
    symbol: string;
    dematAccount: string;
    unmatchedQty: number;
    sheetName: string;
    rowNumber: number;
  }>;
  reconciliationRows: SheetReconciliationRow[];
  hasSummaryTab: boolean;
  hasPriceTab: boolean;
  hasPrevCloseData: boolean;
  hasHistoryData: boolean;
}

export interface PortfolioSummary {
  totalInvestment: number; // remaining holding cost basis across all active holdings
  pricedInvestment: number; // remaining cost basis for holdings that HAVE a CMP
  currentPortfolioValue: number | null; // null if 0 holdings have CMP
  unrealisedPnl: number | null;
  realisedPnl: number;
  totalPnl: number | null; // realised + unrealised (when CMP exists)
  unrealisedReturnPct: number | null; // unrealised / pricedInvestment * 100
  totalReturnBasis: number; // pricedInvestment + cost of sold lots
  totalReturnPct: number | null; // totalPnl / totalReturnBasis * 100
  todayPnl: number | null;
  todayPnlPct: number | null;
  pricedHoldingsCount: number;
  totalHoldingsCount: number;
  todayPricedCount: number;
  activeAccounts: string[];
  sectors: string[];
  currencySymbol: string;
}

export interface ComputedPortfolio {
  summary: PortfolioSummary;
  holdings: HoldingPosition[]; // per (symbol, dematAccount)
  groupedHoldings: HoldingPosition[]; // aggregated per symbol across accounts
  closedPositions: ClosedPosition[];
  transactions: NormalizedTransaction[]; // active transactions (excluding dupes if configured)
  allParsedTransactions: NormalizedTransaction[];
  priceMap: Record<string, MarketPriceQuote>;
  historyMap: Record<string, HistoricalPricePoint[]>;
  validation: ValidationReport;
  methodUsed: CostBasisMethod;
  deduplicatedCount: number;
}

export type ThemeMode = 'light' | 'dark';

export interface DashboardPreferences {
  costBasisMethod: CostBasisMethod;
  deduplicateExact: boolean;
  autoRefreshMinutes: number; // 0 = off
  compactNumbers: boolean;
  theme: ThemeMode;
}
