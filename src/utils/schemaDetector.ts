import {
  HistoryFieldKey,
  HoldingsFieldKey,
  PriceFieldKey,
  SheetRole,
  SheetTabRawData,
  TabMappingConfig,
  TxFieldKey,
  WorkbookConfig,
} from '../types/portfolio';

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[₹$€£]/g, ' ')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9%]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeHeaderFull(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[₹$€£]/g, ' ')
    .replace(/[^a-z0-9%]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches a normalized header string against ordered pattern arrays.
 * Exact matches always win over substring matches.
 */
function findColumnIndex(
  headers: string[],
  exactPatterns: string[],
  partialPatterns: string[],
  excludePatterns: string[] = [],
  usedIndices: Set<number> = new Set()
): number | undefined {
  const norm = headers.map(normalizeHeader);
  const normFull = headers.map(normalizeHeaderFull);

  const isExcluded = (idx: number) => {
    const h = normFull[idx];
    return excludePatterns.some((ex) => h.includes(ex));
  };

  // Pass 1: exact match against stripped header
  for (const pat of exactPatterns) {
    for (let i = 0; i < headers.length; i++) {
      if (usedIndices.has(i) || !norm[i] || isExcluded(i)) continue;
      if (norm[i] === pat || normFull[i] === pat) {
        return i;
      }
    }
  }

  // Pass 2: partial/includes match
  for (const pat of partialPatterns) {
    for (let i = 0; i < headers.length; i++) {
      if (usedIndices.has(i) || !normFull[i] || isExcluded(i)) continue;
      if (normFull[i].includes(pat)) {
        return i;
      }
    }
  }

  return undefined;
}

const HEADER_KEYWORDS = [
  'date',
  'symbol',
  'ticker',
  'scrip',
  'stock',
  'company',
  'security',
  'qty',
  'quantity',
  'shares',
  'units',
  'price',
  'rate',
  'amount',
  'value',
  'type',
  'buy',
  'sell',
  'action',
  'demat',
  'broker',
  'account',
  'sector',
  'cmp',
  'ltp',
  'close',
  'holding',
  'invested',
  'current',
  'pnl',
  'p l',
  'profit',
  'return',
  'change',
  'order',
  'trade',
  'avg',
  'average',
];

/**
 * Finds the most likely header row index within the first 12 rows of a sheet tab.
 */
export function detectHeaderRowIndex(values: string[][]): number {
  const scanLimit = Math.min(values.length, 12);
  let bestIdx = 0;
  let bestScore = -1;

  for (let r = 0; r < scanLimit; r++) {
    const row = values[r] || [];
    const nonEmpty = row.map((c) => (c || '').trim()).filter(Boolean);
    if (nonEmpty.length < 2) continue;

    let score = 0;
    let numericCells = 0;

    for (const cell of nonEmpty) {
      const cleaned = normalizeHeaderFull(cell);
      if (/^[-+]?[\d,]+(\.\d+)?%?$/.test(cell.replace(/[₹$€£,\s]/g, ''))) {
        numericCells++;
        continue;
      }
      if (HEADER_KEYWORDS.some((kw) => cleaned === kw || cleaned.includes(kw))) {
        score += 3;
      } else if (cleaned.length >= 2 && cleaned.length <= 32) {
        score += 0.5;
      }
    }

    // Penalize rows that are mostly numbers (likely data rows)
    score -= numericCells * 2;
    // Slight preference for rows with more filled text headers
    score += Math.min(nonEmpty.length, 12) * 0.2;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = r;
    }
  }

  return bestIdx;
}

export function mapTransactionColumns(headers: string[]): Partial<Record<TxFieldKey, number>> {
  const used = new Set<number>();
  const mapping: Partial<Record<TxFieldKey, number>> = {};

  const assign = (
    key: TxFieldKey,
    exact: string[],
    partial: string[],
    exclude: string[] = []
  ) => {
    const idx = findColumnIndex(headers, exact, partial, exclude, used);
    if (idx !== undefined) {
      mapping[key] = idx;
      used.add(idx);
    }
  };

  assign(
    'orderId',
    ['order id', 'trade id', 'txn id', 'transaction id', 'ref no', 'contract note', 'reference', 'order no'],
    ['order id', 'trade id', 'txn id', 'transaction id', 'contract note']
  );
  assign(
    'date',
    ['date', 'trade date', 'txn date', 'transaction date', 'order date', 'buy date', 'execution date', 'purchase date'],
    ['trade date', 'txn date', 'transaction date', 'order date', 'date'],
    ['update', 'modified', 'created', 'expiry']
  );
  assign(
    'type',
    ['type', 'action', 'buy sell', 'b s', 'trade type', 'txn type', 'transaction type', 'side', 'order type', 'activity'],
    ['buy sell', 'trade type', 'txn type', 'transaction type', 'action', 'side'],
    ['account', 'asset', 'order id']
  );
  assign(
    'symbol',
    [
      'nse symbol',
      'symbol',
      'ticker',
      'nse ticker',
      'nse code',
      'scrip code',
      'trading symbol',
      'tradingsymbol',
      'stock symbol',
      'stock code',
      'ticker symbol',
      'code',
      'isin',
    ],
    ['nse symbol', 'ticker', 'trading symbol', 'tradingsymbol', 'symbol', 'scrip code'],
    ['company', 'name', 'sector', 'currency']
  );
  assign(
    'stockName',
    ['stock name', 'company name', 'company', 'stock', 'security', 'security name', 'scrip', 'scrip name', 'particulars', 'name', 'instrument'],
    ['stock name', 'company', 'security', 'scrip', 'particulars'],
    ['symbol', 'ticker', 'code', 'account', 'broker', 'demat', 'holder', 'price', 'qty', 'date', 'value', 'sector']
  );
  assign(
    'exchange',
    ['exchange', 'mkt', 'market', 'exch'],
    ['exchange'],
    ['rate']
  );
  assign(
    'dematAccount',
    ['demat account', 'demat', 'account', 'account name', 'broker', 'platform', 'holder', 'portfolio', 'dp'],
    ['demat', 'broker', 'account', 'platform'],
    ['id', 'number', 'no', 'type']
  );
  assign(
    'sector',
    ['sector', 'industry', 'category', 'segment', 'asset class', 'theme'],
    ['sector', 'industry', 'category'],
    ['sub']
  );
  assign(
    'quantity',
    ['quantity', 'qty', 'shares', 'no of shares', 'units', 'net qty', 'buy qty', 'trade qty', 'volume', 'count'],
    ['quantity', 'qty', 'shares', 'units'],
    ['sold', 'remaining', 'balance', 'price', 'avg']
  );
  assign(
    'prevClose',
    ['prev close', 'previous close', 'prev closing price', 'yesterday close', 'pclose', 'close yesterday', 'previous price'],
    ['prev close', 'previous close', 'yesterday close']
  );
  assign(
    'dayChangePct',
    ['day change %', 'today change %', '1d change %', '1d %', 'daily change %', 'change %', '% change', 'todays change %', 'day %'],
    ['day change %', '1d %', 'change %', '% change', 'daily %'],
    ['total', 'overall', 'pnl', 'return', 'abs', 'unreal']
  );
  assign(
    'dayChange',
    ['day change', 'today change', '1d change', 'daily change', 'todays change', 'day gain', 'intraday change'],
    ['day change', 'today change', '1d change', 'daily change'],
    ['%', 'pct', 'percent']
  );
  assign(
    'currentPrice',
    ['current market price', 'cmp', 'ltp', 'current price', 'market price', 'live price', 'last price', 'last traded price', 'latest price'],
    ['current market price', 'current price', 'market price', 'live price', 'cmp', 'ltp'],
    ['value', 'valuation', 'prev', 'buy', 'avg', 'average', 'change', '%']
  );
  assign(
    'price',
    ['price', 'buy price', 'trade price', 'txn price', 'transaction price', 'execution price', 'rate', 'unit price', 'share price', 'avg price', 'average price', 'cost price', 'purchase price'],
    ['trade price', 'txn price', 'transaction price', 'buy price', 'purchase price', 'execution price', 'unit price', 'share price', 'price', 'rate'],
    ['current', 'market', 'live', 'cmp', 'ltp', 'prev', 'close', 'target', '52', 'high', 'low', 'change', 'total', 'value']
  );
  assign(
    'charges',
    ['charges', 'brokerage', 'fees', 'taxes', 'total charges', 'brokerage & taxes', 'stt', 'commission', 'fee', 'tax'],
    ['charge', 'brokerage', 'commission', 'tax', 'fee'],
    ['value', 'net', 'gross', 'price']
  );
  assign(
    'value',
    ['transaction value', 'trade value', 'gross value', 'net value', 'total value', 'total amount', 'amount', 'value', 'total cost', 'investment', 'invested amount', 'turnover', 'total'],
    ['transaction value', 'trade value', 'gross value', 'total value', 'total amount', 'amount', 'turnover'],
    ['current', 'market', 'present', 'pnl', 'profit', 'loss', 'day', 'change', '%', 'return']
  );
  assign(
    'notes',
    ['notes', 'remarks', 'comment', 'comments', 'note', 'description', 'memo'],
    ['note', 'remark', 'comment']
  );

  return mapping;
}

export function mapPriceColumns(headers: string[]): Partial<Record<PriceFieldKey, number>> {
  const used = new Set<number>();
  const mapping: Partial<Record<PriceFieldKey, number>> = {};

  const assign = (
    key: PriceFieldKey,
    exact: string[],
    partial: string[],
    exclude: string[] = []
  ) => {
    const idx = findColumnIndex(headers, exact, partial, exclude, used);
    if (idx !== undefined) {
      mapping[key] = idx;
      used.add(idx);
    }
  };

  assign(
    'symbol',
    ['nse symbol', 'symbol', 'ticker', 'nse ticker', 'nse code', 'scrip code', 'trading symbol', 'tradingsymbol', 'google finance ticker', 'code'],
    ['nse symbol', 'ticker', 'trading symbol', 'symbol', 'scrip code'],
    ['name', 'company']
  );
  assign(
    'stockName',
    ['stock name', 'company name', 'company', 'stock', 'security', 'name', 'scrip'],
    ['stock name', 'company', 'security'],
    ['symbol', 'ticker', 'sector']
  );
  assign(
    'prevClose',
    ['prev close', 'previous close', 'prev closing price', 'yesterday close', 'pclose', 'close yesterday', 'previous price'],
    ['prev close', 'previous close', 'yesterday close']
  );
  assign(
    'dayChangePct',
    ['day change %', 'today change %', '1d change %', '1d %', 'daily change %', 'change %', '% change', 'changepct', 'day %'],
    ['change %', '% change', 'changepct', '1d %', 'day %'],
    ['total', 'overall', 'pnl', 'return']
  );
  assign(
    'dayChange',
    ['day change', 'today change', '1d change', 'daily change', 'change', 'price change', 'diff'],
    ['day change', 'today change', '1d change', 'daily change'],
    ['%', 'pct', 'percent']
  );
  assign(
    'currentPrice',
    ['current market price', 'cmp', 'ltp', 'current price', 'market price', 'live price', 'last price', 'price', 'rate', 'close', 'closing price', 'latest price'],
    ['current market price', 'current price', 'market price', 'live price', 'cmp', 'ltp', 'price', 'close'],
    ['prev', 'open', 'high', 'low', '52', 'avg', 'buy', 'target', 'change', '%', 'value']
  );
  assign('sector', ['sector', 'industry', 'category', 'segment'], ['sector', 'industry', 'category']);
  assign('exchange', ['exchange', 'mkt', 'market'], ['exchange']);
  assign('priceUpdatedAt', ['updated', 'last updated', 'timestamp', 'as of', 'date', 'time'], ['updated', 'timestamp', 'as of']);

  return mapping;
}

export function mapHoldingsColumns(headers: string[]): Partial<Record<HoldingsFieldKey, number>> {
  const used = new Set<number>();
  const mapping: Partial<Record<HoldingsFieldKey, number>> = {};

  const assign = (
    key: HoldingsFieldKey,
    exact: string[],
    partial: string[],
    exclude: string[] = []
  ) => {
    const idx = findColumnIndex(headers, exact, partial, exclude, used);
    if (idx !== undefined) {
      mapping[key] = idx;
      used.add(idx);
    }
  };

  assign(
    'symbol',
    ['nse symbol', 'symbol', 'ticker', 'nse ticker', 'nse code', 'scrip code', 'trading symbol', 'tradingsymbol', 'code'],
    ['nse symbol', 'ticker', 'trading symbol', 'symbol'],
    ['name', 'company']
  );
  assign(
    'stockName',
    ['stock name', 'company name', 'company', 'stock', 'security', 'name', 'scrip'],
    ['stock name', 'company', 'security'],
    ['symbol', 'ticker', 'account']
  );
  assign(
    'dematAccount',
    ['demat account', 'demat', 'account', 'broker', 'platform', 'holder', 'portfolio'],
    ['demat', 'broker', 'account']
  );
  assign(
    'sector',
    ['sector', 'industry', 'category', 'segment'],
    ['sector', 'industry', 'category']
  );
  assign(
    'quantity',
    ['quantity', 'qty', 'net qty', 'net quantity', 'holding qty', 'shares', 'units', 'balance qty'],
    ['quantity', 'qty', 'shares', 'units'],
    ['buy qty', 'sell qty', 'sold']
  );
  assign(
    'avgPrice',
    ['avg buy price', 'average buy price', 'avg price', 'average price', 'avg cost', 'buy avg', 'cost price'],
    ['avg buy', 'average buy', 'avg price', 'average price', 'avg cost', 'buy avg']
  );
  assign(
    'prevClose',
    ['prev close', 'previous close', 'yesterday close', 'pclose'],
    ['prev close', 'previous close']
  );
  assign(
    'dayChangePct',
    ['day change %', 'today change %', '1d %', 'change %', '% change'],
    ['change %', '% change', '1d %'],
    ['total', 'overall', 'pnl', 'return']
  );
  assign(
    'dayChange',
    ['day change', 'today change', '1d change', 'daily change'],
    ['day change', 'today change', '1d change'],
    ['%', 'pct']
  );
  assign(
    'currentPrice',
    ['current market price', 'cmp', 'ltp', 'current price', 'market price', 'live price', 'last price', 'latest price'],
    ['cmp', 'ltp', 'current price', 'market price', 'live price'],
    ['value', 'valuation', 'prev', 'avg', 'buy', 'change', '%']
  );
  assign(
    'investedValue',
    ['invested value', 'invested amount', 'invested', 'investment', 'total investment', 'cost value', 'buy value', 'total cost'],
    ['invested', 'investment', 'cost value', 'buy value'],
    ['current', 'market', 'return', '%']
  );
  assign(
    'currentValue',
    ['current value', 'market value', 'present value', 'valuation', 'cur val'],
    ['current value', 'market value', 'present value', 'valuation']
  );
  assign(
    'pnl',
    ['p&l', 'p l', 'pnl', 'profit loss', 'profit / loss', 'unrealised pnl', 'unrealized pnl', 'gain loss', 'net pnl'],
    ['pnl', 'p l', 'profit loss', 'unrealised', 'unrealized', 'gain loss'],
    ['%', 'pct', 'day', 'today']
  );

  return mapping;
}

export function mapHistoryColumns(headers: string[]): Partial<Record<HistoryFieldKey, number>> {
  const used = new Set<number>();
  const mapping: Partial<Record<HistoryFieldKey, number>> = {};

  const dateIdx = findColumnIndex(
    headers,
    ['date', 'trade date', 'price date', 'timestamp'],
    ['date'],
    ['update'],
    used
  );
  if (dateIdx !== undefined) {
    mapping.date = dateIdx;
    used.add(dateIdx);
  }

  const symbolIdx = findColumnIndex(
    headers,
    ['symbol', 'ticker', 'nse symbol', 'stock'],
    ['symbol', 'ticker'],
    [],
    used
  );
  if (symbolIdx !== undefined) {
    mapping.symbol = symbolIdx;
    used.add(symbolIdx);
  }

  const closeIdx = findColumnIndex(
    headers,
    ['close', 'close price', 'closing price', 'price', 'adj close', 'nav', 'ltp'],
    ['close', 'price'],
    ['prev', 'open', 'high', 'low', 'change'],
    used
  );
  if (closeIdx !== undefined) {
    mapping.closePrice = closeIdx;
  }

  return mapping;
}

const KNOWN_BROKER_KEYWORDS = [
  'zerodha',
  'kite',
  'groww',
  'upstox',
  'angel',
  'angelone',
  'icici',
  'hdfc',
  'kotak',
  'dhan',
  '5paisa',
  'motilal',
  'sharekhan',
  'fyers',
  'paytm',
  'indmoney',
  'kuvera',
  'coin',
  'alice',
  'edelweiss',
  'iifl',
  'axis',
  'sbi',
  'demat',
];

function inferDefaultDematAccount(tabTitle: string): string {
  const lower = tabTitle.toLowerCase();
  if (KNOWN_BROKER_KEYWORDS.some((kw) => lower.includes(kw))) {
    return tabTitle.trim();
  }
  return 'Primary Demat';
}

export function detectTabRole(
  tabTitle: string,
  headers: string[],
  values: string[][],
  headerRowIndex: number
): SheetRole {
  const lowerTitle = tabTitle.toLowerCase();
  const tx = mapTransactionColumns(headers);
  const price = mapPriceColumns(headers);
  const holdings = mapHoldingsColumns(headers);
  const history = mapHistoryColumns(headers);

  // Need at least a header row + 1 data row to be actionable
  const dataRowCount = Math.max(0, values.length - headerRowIndex - 1);
  if (headers.filter((h) => h.trim()).length < 2 || dataRowCount === 0) {
    return 'ignore';
  }

  // Explicit tab name cues
  const isTxTitle = /transact|txn|trade|order|ledger|buy.*sell|log|activity|journal|history\s*tx/.test(
    lowerTitle
  );
  const isPriceTitle = /price|cmp|ltp|quote|market|live|watchlist|ticker|googlefinance|scrip\s*master|master|sector/.test(
    lowerTitle
  );
  const isHoldingsTitle = /holding|summary|portfolio|position|overview|dashboard|allocation|consol/.test(
    lowerTitle
  );
  const isHistoryPriceTitle = /price\s*hist|hist.*price|daily\s*price|ohlc|nav\s*hist|series|chart/.test(
    lowerTitle
  );

  // Check if tab looks like historical prices (narrow or wide)
  if (isHistoryPriceTitle && history.date !== undefined) {
    return 'history';
  }
  if (
    history.date !== undefined &&
    history.symbol !== undefined &&
    history.closePrice !== undefined &&
    tx.type === undefined &&
    tx.quantity === undefined
  ) {
    return 'history';
  }

  // Check if tab looks like transactions (date + symbol/stock + qty + price or type)
  const hasTxCore =
    (tx.symbol !== undefined || tx.stockName !== undefined) &&
    tx.quantity !== undefined &&
    (tx.date !== undefined || tx.type !== undefined) &&
    (tx.price !== undefined || tx.value !== undefined);

  if (isTxTitle && hasTxCore) return 'transactions';
  if (tx.date !== undefined && tx.type !== undefined && tx.quantity !== undefined && (tx.symbol !== undefined || tx.stockName !== undefined)) {
    return 'transactions';
  }

  // Check if tab is a dedicated broker/demat transaction sheet without "transaction" in its name
  if (
    KNOWN_BROKER_KEYWORDS.some((kw) => lowerTitle.includes(kw)) &&
    hasTxCore &&
    holdings.investedValue === undefined &&
    holdings.currentValue === undefined
  ) {
    return 'transactions';
  }

  // Check if tab is a holdings/summary sheet
  const hasHoldingsCore =
    (holdings.symbol !== undefined || holdings.stockName !== undefined) &&
    (holdings.investedValue !== undefined ||
      holdings.currentValue !== undefined ||
      holdings.avgPrice !== undefined ||
      holdings.pnl !== undefined);

  if (isHoldingsTitle && hasHoldingsCore && tx.date === undefined && tx.type === undefined) {
    return 'holdings';
  }

  // Check if tab is a price / market data / sector reference tab
  const hasPriceCore =
    (price.symbol !== undefined || price.stockName !== undefined) &&
    (price.currentPrice !== undefined ||
      price.prevClose !== undefined ||
      price.sector !== undefined);

  if (isPriceTitle && hasPriceCore) {
    return 'prices';
  }

  if (hasTxCore && !isHoldingsTitle && !isPriceTitle) {
    return 'transactions';
  }

  if (hasHoldingsCore && tx.date === undefined) {
    return 'holdings';
  }

  if (hasPriceCore && tx.quantity === undefined) {
    return 'prices';
  }

  // Wide historical price series: col 0 is Date, remaining cols look like tickers with numeric values
  if (history.date === 0 && headers.length >= 3) {
    const sampleRow = values[headerRowIndex + 1] || [];
    let numCount = 0;
    for (let c = 1; c < headers.length; c++) {
      const val = (sampleRow[c] || '').replace(/[₹$€£,\s]/g, '');
      if (val && !Number.isNaN(Number(val))) numCount++;
    }
    if (numCount >= 2 && tx.type === undefined && tx.quantity === undefined) {
      return 'history';
    }
  }

  return 'ignore';
}

export function buildAutoWorkbookConfig(
  spreadsheetId: string,
  spreadsheetTitle: string,
  tabs: SheetTabRawData[]
): WorkbookConfig {
  const tabMappings: Record<string, TabMappingConfig> = {};

  for (const tab of tabs) {
    const headerRowIndex = detectHeaderRowIndex(tab.values);
    const headers = tab.values[headerRowIndex] || [];
    const role = detectTabRole(tab.meta.title, headers, tab.values, headerRowIndex);

    tabMappings[tab.meta.title] = {
      role,
      headerRowIndex,
      defaultDematAccount: inferDefaultDematAccount(tab.meta.title),
      txColumns: mapTransactionColumns(headers),
      priceColumns: mapPriceColumns(headers),
      holdingsColumns: mapHoldingsColumns(headers),
      historyColumns: mapHistoryColumns(headers),
    };
  }

  // Safety check: if zero tabs were classified as 'transactions', check if a 'holdings' tab actually has Date + Type or Qty + Price
  const hasTx = Object.values(tabMappings).some((m) => m.role === 'transactions');
  if (!hasTx) {
    for (const tab of tabs) {
      const m = tabMappings[tab.meta.title];
      if (!m || m.role !== 'ignore') continue;
      if (
        (m.txColumns.symbol !== undefined || m.txColumns.stockName !== undefined) &&
        m.txColumns.quantity !== undefined &&
        (m.txColumns.price !== undefined || m.txColumns.value !== undefined)
      ) {
        m.role = 'transactions';
        break;
      }
    }
  }

  return {
    spreadsheetId,
    spreadsheetTitle,
    tabMappings,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Reconciles a saved WorkbookConfig with the latest tabs in the spreadsheet
 * (preserving custom mappings for existing tabs, auto-detecting newly added tabs).
 */
export function mergeWorkbookConfig(
  existing: WorkbookConfig | null,
  spreadsheetId: string,
  spreadsheetTitle: string,
  tabs: SheetTabRawData[]
): WorkbookConfig {
  const auto = buildAutoWorkbookConfig(spreadsheetId, spreadsheetTitle, tabs);
  if (!existing || existing.spreadsheetId !== spreadsheetId) {
    return auto;
  }

  const mergedMappings: Record<string, TabMappingConfig> = {};
  for (const tab of tabs) {
    const title = tab.meta.title;
    if (existing.tabMappings[title]) {
      mergedMappings[title] = existing.tabMappings[title];
    } else {
      mergedMappings[title] = auto.tabMappings[title];
    }
  }

  return {
    spreadsheetId,
    spreadsheetTitle,
    tabMappings: mergedMappings,
    updatedAt: existing.updatedAt,
  };
}
