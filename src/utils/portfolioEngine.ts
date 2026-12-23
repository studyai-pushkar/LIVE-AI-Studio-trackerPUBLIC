import {
  ClosedPosition,
  ComputedPortfolio,
  CostBasisMethod,
  DashboardPreferences,
  HistoricalPricePoint,
  HoldingPosition,
  MarketPriceQuote,
  NormalizedTransaction,
  PortfolioSummary,
  SheetReconciliationRow,
  SheetTabRawData,
  SkippedRowIssue,
  TransactionType,
  ValidationReport,
  WorkbookConfig,
} from '../types/portfolio';

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

/**
 * Parses numbers from formatted Google Sheets cells:
 * handles ₹/Rs./$/€, Indian/US commas, parentheses for negatives, %, and blanks.
 */
export function parseNumericCell(raw: string | undefined | null): number | null {
  if (raw === null || raw === undefined) return null;
  let str = String(raw).trim();
  if (!str || str === '-' || str === '—' || str === 'N/A' || str === '#N/A' || str.startsWith('#')) {
    return null;
  }

  let isNegative = false;
  if (str.startsWith('(') && str.endsWith(')')) {
    isNegative = true;
    str = str.slice(1, -1);
  }

  str = str
    .replace(/rs\.?/gi, '')
    .replace(/inr/gi, '')
    .replace(/usd/gi, '')
    .replace(/[₹$€£,\s%+]/g, '')
    .replace(/[−–—]/g, '-');

  if (!str || str === '-') return null;
  const num = Number(str);
  if (!Number.isFinite(num)) return null;
  return isNegative ? -Math.abs(num) : num;
}

/**
 * Normalizes a stock ticker symbol by stripping exchange prefixes/suffixes (NSE:, BOM:, .NS, .BO).
 */
export function normalizeSymbol(rawSymbol: string, fallbackName = ''): {
  symbol: string;
  exchange: string;
} {
  let s = (rawSymbol || '').trim().toUpperCase();
  let exchange = '';

  const prefixMatch = s.match(/^(NSE|BSE|BOM|NASDAQ|NYSE)\s*:\s*(.+)$/);
  if (prefixMatch) {
    exchange = prefixMatch[1] === 'BOM' ? 'BSE' : prefixMatch[1];
    s = prefixMatch[2].trim();
  }

  if (s.endsWith('.NS')) {
    exchange = exchange || 'NSE';
    s = s.slice(0, -3).trim();
  } else if (s.endsWith('.BO')) {
    exchange = exchange || 'BSE';
    s = s.slice(0, -3).trim();
  }

  if (!s && fallbackName) {
    s = fallbackName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9&-]+/g, ' ')
      .trim();
  }

  return { symbol: s, exchange: exchange || 'NSE' };
}

/**
 * Infers whether numeric slash/dash dates in a column use DMY (India default) or MDY.
 */
function inferColumnDayFirst(rawDates: string[]): boolean {
  let dmyEvidence = 0;
  let mdyEvidence = 0;

  for (const raw of rawDates) {
    const m = raw.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (a > 12 && b <= 12) dmyEvidence++;
    if (b > 12 && a <= 12) mdyEvidence++;
  }

  if (mdyEvidence > dmyEvidence) return false;
  return true; // default DD/MM/YYYY for NSE / Indian Demat sheets
}

export function parseDateCell(
  raw: string | undefined | null,
  dayFirst = true
): { iso: string; timestamp: number } | null {
  if (!raw) return null;
  const str = String(raw).trim();
  if (!str) return null;

  // ISO: YYYY-MM-DD or YYYY/MM/DD (with optional time)
  let m = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    const dt = new Date(y, mo, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo && dt.getDate() === d) {
      return {
        iso: `${y}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        timestamp: dt.getTime(),
      };
    }
  }

  // Named month: 15-Mar-2024, 15 Mar 2024, 15/Mar/24
  m = str.match(/^(\d{1,2})[\s/-]([a-zA-Z]{3,9})[\s/-](\d{2,4})/);
  if (m) {
    const d = Number(m[1]);
    const mo = MONTH_MAP[m[2].toLowerCase()];
    let y = Number(m[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
    if (mo !== undefined) {
      const dt = new Date(y, mo, d);
      if (!Number.isNaN(dt.getTime())) {
        return {
          iso: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
            dt.getDate()
          ).padStart(2, '0')}`,
          timestamp: dt.getTime(),
        };
      }
    }
  }

  // Named month first: Mar 15, 2024
  m = str.match(/^([a-zA-Z]{3,9})\s+(\d{1,2}),?\s+(\d{2,4})/);
  if (m) {
    const mo = MONTH_MAP[m[1].toLowerCase()];
    const d = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
    if (mo !== undefined) {
      const dt = new Date(y, mo, d);
      if (!Number.isNaN(dt.getTime())) {
        return {
          iso: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
            dt.getDate()
          ).padStart(2, '0')}`,
          timestamp: dt.getTime(),
        };
      }
    }
  }

  // Numeric: DD/MM/YYYY or MM/DD/YYYY
  m = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (m) {
    const first = Number(m[1]);
    const second = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;

    let d = dayFirst ? first : second;
    let mo = (dayFirst ? second : first) - 1;

    // Fallback flip if out of range
    if (mo > 11 && first <= 12) {
      mo = first - 1;
      d = second;
    }

    const dt = new Date(y, mo, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo && dt.getDate() === d) {
      return {
        iso: `${y}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        timestamp: dt.getTime(),
      };
    }
  }

  // Native fallback
  const fallback = new Date(str);
  if (!Number.isNaN(fallback.getTime())) {
    return {
      iso: `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, '0')}-${String(
        fallback.getDate()
      ).padStart(2, '0')}`,
      timestamp: new Date(
        fallback.getFullYear(),
        fallback.getMonth(),
        fallback.getDate()
      ).getTime(),
    };
  }

  return null;
}

function parseTransactionType(raw: string | undefined, qty: number | null): TransactionType | null {
  const s = (raw || '').trim().toLowerCase();
  if (s) {
    if (/^(buy|b|bought|purchase|purchased|add|sip|bonus|credit|long|in)/.test(s)) {
      return 'BUY';
    }
    if (/^(sell|s|sold|sale|redeem|debit|short|exit|out)/.test(s)) {
      return 'SELL';
    }
    if (s.includes('buy') && !s.includes('sell')) return 'BUY';
    if (s.includes('sell') && !s.includes('buy')) return 'SELL';
    return null;
  }
  // If no explicit Type column exists, infer from signed quantity if negative
  if (qty !== null) {
    if (qty < 0) return 'SELL';
    if (qty > 0) return 'BUY';
  }
  return null;
}

function isSummaryOrBlankRow(row: string[]): boolean {
  const nonEmpty = row.map((c) => (c || '').trim()).filter(Boolean);
  if (nonEmpty.length === 0) return true;
  const first = nonEmpty[0].toLowerCase();
  if (
    /^(total|grand total|sub total|subtotal|summary|average|net total)$/.test(first) ||
    first.startsWith('grand total')
  ) {
    return true;
  }
  return false;
}

function detectCurrencySymbol(tabs: SheetTabRawData[]): string {
  let inr = 0;
  let usd = 0;
  let eur = 0;
  let gbp = 0;

  for (const tab of tabs) {
    const sampleRows = tab.values.slice(0, 60);
    for (const row of sampleRows) {
      for (const cell of row) {
        if (!cell) continue;
        if (cell.includes('₹') || /\bINR\b|\bRs\.?/i.test(cell)) inr++;
        else if (cell.includes('$') || /\bUSD\b/i.test(cell)) usd++;
        else if (cell.includes('€') || /\bEUR\b/i.test(cell)) eur++;
        else if (cell.includes('£') || /\bGBP\b/i.test(cell)) gbp++;
      }
    }
  }

  const max = Math.max(inr, usd, eur, gbp);
  if (max === 0 || inr === max) return '₹';
  if (usd === max) return '$';
  if (eur === max) return '€';
  if (gbp === max) return '£';
  return '₹';
}

interface RawHoldingsTabRow {
  symbol: string;
  stockName: string;
  dematAccount: string;
  quantity: number | null;
  currentPrice: number | null;
  prevClose: number | null;
  dayChange: number | null;
  dayChangePct: number | null;
  investedValue: number | null;
  currentValue: number | null;
  sector: string;
  sourceTab: string;
}

interface Lot {
  qty: number;
  unitCost: number;
}

function normalizePriceQuoteFields(
  currentPrice: number | null,
  prevClose: number | null,
  dayChange: number | null,
  dayChangePct: number | null
): { prevClose: number | null; dayChange: number | null; dayChangePct: number | null } {
  let pc = prevClose;
  let dc = dayChange;
  let dcp = dayChangePct;

  if (currentPrice !== null) {
    if (dc === null && pc !== null) {
      dc = currentPrice - pc;
    }
    if (pc === null && dc !== null) {
      pc = currentPrice - dc;
    }
    if (dcp === null && dc !== null && pc !== null && pc > 0) {
      dcp = (dc / pc) * 100;
    }
    if (dc === null && dcp !== null && pc === null) {
      // Derive implied previous close from CMP and Day Change %
      const denom = 1 + dcp / 100;
      if (denom > 0) {
        pc = currentPrice / denom;
        dc = currentPrice - pc;
      }
    }
  }

  return { prevClose: pc, dayChange: dc, dayChangePct: dcp };
}

export function computePortfolio(
  tabs: SheetTabRawData[],
  config: WorkbookConfig,
  prefs: DashboardPreferences
): ComputedPortfolio {
  const currencySymbol = detectCurrencySymbol(tabs);
  const skippedRows: SkippedRowIssue[] = [];
  const priceMap: Record<string, MarketPriceQuote> = {};
  const historyMap: Record<string, HistoricalPricePoint[]> = {};
  const sheetHoldingsRows: RawHoldingsTabRow[] = [];
  const rawTransactions: NormalizedTransaction[] = [];

  let hasPriceTab = false;
  let hasSummaryTab = false;
  let hasHistoryData = false;

  // 1. Parse Market Price reference tabs first
  for (const tab of tabs) {
    const mapping = config.tabMappings[tab.meta.title];
    if (!mapping || mapping.role !== 'prices') continue;
    hasPriceTab = true;
    const pc = mapping.priceColumns;

    for (let r = mapping.headerRowIndex + 1; r < tab.values.length; r++) {
      const row = tab.values[r] || [];
      if (isSummaryOrBlankRow(row)) continue;

      const rawSym = pc.symbol !== undefined ? row[pc.symbol] || '' : '';
      const rawName = pc.stockName !== undefined ? row[pc.stockName] || '' : '';
      const { symbol, exchange } = normalizeSymbol(rawSym, rawName);
      if (!symbol) continue;

      const currentPrice = pc.currentPrice !== undefined ? parseNumericCell(row[pc.currentPrice]) : null;
      const prevCloseRaw = pc.prevClose !== undefined ? parseNumericCell(row[pc.prevClose]) : null;
      const dayChangeRaw = pc.dayChange !== undefined ? parseNumericCell(row[pc.dayChange]) : null;
      const dayChangePctRaw = pc.dayChangePct !== undefined ? parseNumericCell(row[pc.dayChangePct]) : null;
      const sector = pc.sector !== undefined ? (row[pc.sector] || '').trim() : '';
      const exchCell = pc.exchange !== undefined ? (row[pc.exchange] || '').trim().toUpperCase() : '';
      const updatedAt = pc.priceUpdatedAt !== undefined ? (row[pc.priceUpdatedAt] || '').trim() : '';

      const normalized = normalizePriceQuoteFields(
        currentPrice,
        prevCloseRaw,
        dayChangeRaw,
        dayChangePctRaw
      );

      priceMap[symbol] = {
        symbol,
        stockName: rawName.trim() || priceMap[symbol]?.stockName,
        currentPrice: currentPrice !== null ? currentPrice : priceMap[symbol]?.currentPrice ?? null,
        prevClose: normalized.prevClose !== null ? normalized.prevClose : priceMap[symbol]?.prevClose ?? null,
        dayChange: normalized.dayChange !== null ? normalized.dayChange : priceMap[symbol]?.dayChange ?? null,
        dayChangePct:
          normalized.dayChangePct !== null ? normalized.dayChangePct : priceMap[symbol]?.dayChangePct ?? null,
        sector: sector || priceMap[symbol]?.sector,
        exchange: exchCell || exchange || priceMap[symbol]?.exchange,
        sourceTab: tab.meta.title,
        updatedAt: updatedAt || priceMap[symbol]?.updatedAt,
      };
    }
  }

  // 2. Parse Holdings/Summary tabs (used for reconciliation & fallback CMP/sector metadata — never fabricating transactions)
  for (const tab of tabs) {
    const mapping = config.tabMappings[tab.meta.title];
    if (!mapping || mapping.role !== 'holdings') continue;
    hasSummaryTab = true;
    const hc = mapping.holdingsColumns;

    for (let r = mapping.headerRowIndex + 1; r < tab.values.length; r++) {
      const row = tab.values[r] || [];
      if (isSummaryOrBlankRow(row)) continue;

      const rawSym = hc.symbol !== undefined ? row[hc.symbol] || '' : '';
      const rawName = hc.stockName !== undefined ? row[hc.stockName] || '' : '';
      const { symbol, exchange } = normalizeSymbol(rawSym, rawName);
      if (!symbol) continue;

      const currentPrice = hc.currentPrice !== undefined ? parseNumericCell(row[hc.currentPrice]) : null;
      const prevCloseRaw = hc.prevClose !== undefined ? parseNumericCell(row[hc.prevClose]) : null;
      const dayChangeRaw = hc.dayChange !== undefined ? parseNumericCell(row[hc.dayChange]) : null;
      const dayChangePctRaw = hc.dayChangePct !== undefined ? parseNumericCell(row[hc.dayChangePct]) : null;
      const sector = hc.sector !== undefined ? (row[hc.sector] || '').trim() : '';
      const dematAccount =
        (hc.dematAccount !== undefined ? (row[hc.dematAccount] || '').trim() : '') ||
        mapping.defaultDematAccount ||
        'Primary Demat';

      sheetHoldingsRows.push({
        symbol,
        stockName: rawName.trim() || symbol,
        dematAccount,
        quantity: hc.quantity !== undefined ? parseNumericCell(row[hc.quantity]) : null,
        currentPrice,
        prevClose: prevCloseRaw,
        dayChange: dayChangeRaw,
        dayChangePct: dayChangePctRaw,
        investedValue: hc.investedValue !== undefined ? parseNumericCell(row[hc.investedValue]) : null,
        currentValue: hc.currentValue !== undefined ? parseNumericCell(row[hc.currentValue]) : null,
        sector,
        sourceTab: tab.meta.title,
      });

      // Populate priceMap ONLY if missing from a dedicated price tab
      const existing = priceMap[symbol];
      const norm = normalizePriceQuoteFields(currentPrice, prevCloseRaw, dayChangeRaw, dayChangePctRaw);
      if (!existing) {
        if (currentPrice !== null || sector || rawName.trim()) {
          priceMap[symbol] = {
            symbol,
            stockName: rawName.trim() || undefined,
            currentPrice,
            prevClose: norm.prevClose,
            dayChange: norm.dayChange,
            dayChangePct: norm.dayChangePct,
            sector: sector || undefined,
            exchange,
            sourceTab: tab.meta.title,
          };
        }
      } else {
        if (existing.currentPrice === null && currentPrice !== null) {
          existing.currentPrice = currentPrice;
          existing.sourceTab = tab.meta.title;
        }
        if (existing.prevClose === null && norm.prevClose !== null) existing.prevClose = norm.prevClose;
        if (existing.dayChange === null && norm.dayChange !== null) existing.dayChange = norm.dayChange;
        if (existing.dayChangePct === null && norm.dayChangePct !== null) existing.dayChangePct = norm.dayChangePct;
        if (!existing.sector && sector) existing.sector = sector;
        if (!existing.stockName && rawName.trim()) existing.stockName = rawName.trim();
      }
    }
  }

  // 3. Parse Historical Price tabs (supports both narrow [Date, Symbol, Close] and wide [Date, TICKER1, TICKER2, ...])
  for (const tab of tabs) {
    const mapping = config.tabMappings[tab.meta.title];
    if (!mapping || mapping.role !== 'history') continue;
    const hCols = mapping.historyColumns;
    const headers = tab.values[mapping.headerRowIndex] || [];
    const dateIdx = hCols.date ?? 0;

    const rawDates = tab.values
      .slice(mapping.headerRowIndex + 1, mapping.headerRowIndex + 50)
      .map((r) => r?.[dateIdx] || '');
    const dayFirst = inferColumnDayFirst(rawDates);

    if (hCols.symbol !== undefined && hCols.closePrice !== undefined) {
      // Narrow format
      for (let r = mapping.headerRowIndex + 1; r < tab.values.length; r++) {
        const row = tab.values[r] || [];
        const dt = parseDateCell(row[dateIdx], dayFirst);
        const rawSym = row[hCols.symbol] || '';
        const closeVal = parseNumericCell(row[hCols.closePrice]);
        if (!dt || !rawSym || closeVal === null) continue;
        const { symbol } = normalizeSymbol(rawSym);
        if (!historyMap[symbol]) historyMap[symbol] = [];
        historyMap[symbol].push({ date: dt.iso, timestamp: dt.timestamp, price: closeVal });
        hasHistoryData = true;
      }
    } else {
      // Wide format: each header column except Date is a ticker symbol
      for (let r = mapping.headerRowIndex + 1; r < tab.values.length; r++) {
        const row = tab.values[r] || [];
        const dt = parseDateCell(row[dateIdx], dayFirst);
        if (!dt) continue;
        for (let c = 0; c < headers.length; c++) {
          if (c === dateIdx) continue;
          const header = (headers[c] || '').trim();
          if (!header) continue;
          const closeVal = parseNumericCell(row[c]);
          if (closeVal === null) continue;
          const { symbol } = normalizeSymbol(header);
          if (!historyMap[symbol]) historyMap[symbol] = [];
          historyMap[symbol].push({ date: dt.iso, timestamp: dt.timestamp, price: closeVal });
          hasHistoryData = true;
        }
      }
    }
  }

  // Sort & deduplicate history points by date
  for (const sym of Object.keys(historyMap)) {
    const byDate = new Map<string, HistoricalPricePoint>();
    for (const pt of historyMap[sym]) {
      byDate.set(pt.date, pt);
    }
    historyMap[sym] = Array.from(byDate.values()).sort((a, b) => a.timestamp - b.timestamp);
  }

  // 4. Parse Transaction tabs
  for (const tab of tabs) {
    const mapping = config.tabMappings[tab.meta.title];
    if (!mapping || mapping.role !== 'transactions') continue;
    const tc = mapping.txColumns;

    const sampleDates = tc.date !== undefined
      ? tab.values
          .slice(mapping.headerRowIndex + 1, mapping.headerRowIndex + 80)
          .map((r) => r?.[tc.date!] || '')
      : [];
    const dayFirst = inferColumnDayFirst(sampleDates);

    for (let r = mapping.headerRowIndex + 1; r < tab.values.length; r++) {
      const row = tab.values[r] || [];
      if (isSummaryOrBlankRow(row)) continue;

      const sheetRowNumber = r + 1;
      const preview = row.filter(Boolean).slice(0, 5).join(' | ').slice(0, 100);

      const rawSym = tc.symbol !== undefined ? (row[tc.symbol] || '').trim() : '';
      const rawName = tc.stockName !== undefined ? (row[tc.stockName] || '').trim() : '';
      if (!rawSym && !rawName) {
        continue; // ignore empty identifier lines silently
      }

      const { symbol, exchange } = normalizeSymbol(rawSym, rawName);
      if (!symbol) continue;

      const rawQty = tc.quantity !== undefined ? parseNumericCell(row[tc.quantity]) : null;
      if (rawQty === null || rawQty === 0) {
        skippedRows.push({
          sheetName: tab.meta.title,
          rowNumber: sheetRowNumber,
          reason: 'Missing or zero quantity',
          rawPreview: preview,
        });
        continue;
      }

      const rawType = tc.type !== undefined ? row[tc.type] : undefined;
      const type = parseTransactionType(rawType, rawQty);
      if (!type) {
        skippedRows.push({
          sheetName: tab.meta.title,
          rowNumber: sheetRowNumber,
          reason: `Unrecognized transaction type "${rawType || ''}"`,
          rawPreview: preview,
        });
        continue;
      }

      const quantity = Math.abs(rawQty);
      const rawPrice = tc.price !== undefined ? parseNumericCell(row[tc.price]) : null;
      const rawValue = tc.value !== undefined ? parseNumericCell(row[tc.value]) : null;

      let price = rawPrice !== null ? Math.abs(rawPrice) : null;
      let grossValue = rawValue !== null ? Math.abs(rawValue) : null;

      if (price === null && grossValue !== null && quantity > 0) {
        price = grossValue / quantity;
      }
      if (grossValue === null && price !== null) {
        grossValue = price * quantity;
      }

      if (price === null || grossValue === null) {
        skippedRows.push({
          sheetName: tab.meta.title,
          rowNumber: sheetRowNumber,
          reason: 'Missing both transaction price and transaction value',
          rawPreview: preview,
        });
        continue;
      }

      const rawDate = tc.date !== undefined ? row[tc.date] : '';
      const parsedDate = parseDateCell(rawDate, dayFirst);
      if (!parsedDate && tc.date !== undefined) {
        skippedRows.push({
          sheetName: tab.meta.title,
          rowNumber: sheetRowNumber,
          reason: `Invalid date "${rawDate || ''}"`,
          rawPreview: preview,
        });
        continue;
      }

      const dateIso = parsedDate?.iso || '1970-01-01';
      const timestamp = parsedDate?.timestamp || 0;

      const chargesRaw = tc.charges !== undefined ? parseNumericCell(row[tc.charges]) : null;
      const charges = chargesRaw !== null ? Math.abs(chargesRaw) : 0;

      const dematAccount =
        (tc.dematAccount !== undefined ? (row[tc.dematAccount] || '').trim() : '') ||
        mapping.defaultDematAccount ||
        'Primary Demat';

      const sector =
        (tc.sector !== undefined ? (row[tc.sector] || '').trim() : '') ||
        priceMap[symbol]?.sector ||
        'Unclassified';

      const exchCell = tc.exchange !== undefined ? (row[tc.exchange] || '').trim().toUpperCase() : '';
      const orderId = tc.orderId !== undefined ? (row[tc.orderId] || '').trim() : '';
      const notes = tc.notes !== undefined ? (row[tc.notes] || '').trim() : '';

      // If transaction row itself carries CMP / PrevClose / DayChange columns, register as fallback price
      if (tc.currentPrice !== undefined) {
        const cmp = parseNumericCell(row[tc.currentPrice]);
        const pc = tc.prevClose !== undefined ? parseNumericCell(row[tc.prevClose]) : null;
        const dc = tc.dayChange !== undefined ? parseNumericCell(row[tc.dayChange]) : null;
        const dcp = tc.dayChangePct !== undefined ? parseNumericCell(row[tc.dayChangePct]) : null;
        if (cmp !== null && !priceMap[symbol]?.currentPrice) {
          const norm = normalizePriceQuoteFields(cmp, pc, dc, dcp);
          priceMap[symbol] = {
            symbol,
            stockName: rawName || priceMap[symbol]?.stockName,
            currentPrice: cmp,
            prevClose: norm.prevClose,
            dayChange: norm.dayChange,
            dayChangePct: norm.dayChangePct,
            sector: sector !== 'Unclassified' ? sector : priceMap[symbol]?.sector,
            exchange: exchCell || exchange,
            sourceTab: tab.meta.title,
          };
        }
      }

      const netValue = type === 'BUY' ? grossValue + charges : grossValue - charges;

      const fingerprint = orderId
        ? `oid:${dematAccount.toLowerCase()}:${orderId.toLowerCase()}:${symbol}:${type}`
        : `row:${dateIso}:${symbol}:${type}:${quantity.toFixed(6)}:${price.toFixed(4)}:${dematAccount.toLowerCase()}`;

      rawTransactions.push({
        id: `${tab.meta.title}#${sheetRowNumber}`,
        sheetName: tab.meta.title,
        rowNumber: sheetRowNumber,
        date: dateIso,
        dateDisplay: rawDate?.trim() || dateIso,
        timestamp,
        stockName: rawName || priceMap[symbol]?.stockName || symbol,
        symbol,
        exchange: exchCell || priceMap[symbol]?.exchange || exchange,
        type,
        quantity,
        price,
        grossValue,
        charges,
        netValue,
        dematAccount,
        sector,
        orderId,
        notes,
        fingerprint,
        isDuplicate: false,
      });
    }
  }

  // 5. Duplicate detection
  const seenFingerprints = new Set<string>();
  const duplicateRows: NormalizedTransaction[] = [];
  for (const tx of rawTransactions) {
    if (seenFingerprints.has(tx.fingerprint)) {
      tx.isDuplicate = true;
      duplicateRows.push(tx);
    } else {
      seenFingerprints.add(tx.fingerprint);
    }
  }

  const activeTransactions = prefs.deduplicateExact
    ? rawTransactions.filter((t) => !t.isDuplicate)
    : rawTransactions.slice();

  // Sort strictly chronologically; on same date, process BUY before SELL
  activeTransactions.sort((a, b) => {
    if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
    if (a.type !== b.type) return a.type === 'BUY' ? -1 : 1;
    return a.rowNumber - b.rowNumber;
  });

  // 6. Replay ledger per (symbol, dematAccount) using WAC or FIFO
  interface LedgerState {
    symbol: string;
    stockName: string;
    exchange: string;
    dematAccount: string;
    sector: string;
    qty: number;
    totalBuyQty: number;
    totalSellQty: number;
    totalBuyCost: number;
    totalSellProceeds: number;
    costOfSoldLots: number;
    remainingCost: number; // WAC tracking
    lots: Lot[]; // FIFO tracking
    realisedPnl: number;
    unmatchedSellQty: number;
    txCount: number;
    lastDate: string;
  }

  const ledgers = new Map<string, LedgerState>();
  const unmatchedSells: ValidationReport['unmatchedSells'] = [];
  const method: CostBasisMethod = prefs.costBasisMethod;

  for (const tx of activeTransactions) {
    const key = `${tx.symbol}__${tx.dematAccount}`;
    let st = ledgers.get(key);
    if (!st) {
      st = {
        symbol: tx.symbol,
        stockName: tx.stockName,
        exchange: tx.exchange,
        dematAccount: tx.dematAccount,
        sector: tx.sector !== 'Unclassified' ? tx.sector : priceMap[tx.symbol]?.sector || 'Unclassified',
        qty: 0,
        totalBuyQty: 0,
        totalSellQty: 0,
        totalBuyCost: 0,
        totalSellProceeds: 0,
        costOfSoldLots: 0,
        remainingCost: 0,
        lots: [],
        realisedPnl: 0,
        unmatchedSellQty: 0,
        txCount: 0,
        lastDate: tx.date,
      };
      ledgers.set(key, st);
    }

    // Prefer richer stockName / sector if encountered later
    if (st.stockName === st.symbol && tx.stockName !== tx.symbol) st.stockName = tx.stockName;
    if (st.sector === 'Unclassified' && tx.sector !== 'Unclassified') st.sector = tx.sector;
    if (tx.date > st.lastDate) st.lastDate = tx.date;
    st.txCount += 1;

    if (tx.type === 'BUY') {
      const unitCost = tx.netValue / tx.quantity;
      st.qty += tx.quantity;
      st.totalBuyQty += tx.quantity;
      st.totalBuyCost += tx.netValue;
      st.remainingCost += tx.netValue;
      st.lots.push({ qty: tx.quantity, unitCost });

      tx.qtyAfter = st.qty;
      tx.avgCostAfter =
        st.qty > 0
          ? method === 'WAC'
            ? st.remainingCost / st.qty
            : st.lots.reduce((sum, l) => sum + l.qty * l.unitCost, 0) / st.qty
          : 0;
    } else {
      st.totalSellQty += tx.quantity;
      st.totalSellProceeds += tx.netValue;

      const availableQty = st.qty;
      const matchedQty = Math.min(tx.quantity, availableQty);
      const unmatchedQty = Math.max(0, tx.quantity - availableQty);

      if (unmatchedQty > 1e-6) {
        st.unmatchedSellQty += unmatchedQty;
        unmatchedSells.push({
          symbol: tx.symbol,
          dematAccount: tx.dematAccount,
          unmatchedQty,
          sheetName: tx.sheetName,
          rowNumber: tx.rowNumber,
        });
      }

      const sellUnitNet = tx.quantity > 0 ? tx.netValue / tx.quantity : tx.price;
      const matchedProceeds = matchedQty * sellUnitNet;
      let costRemoved = 0;

      if (method === 'WAC') {
        const avgCost = availableQty > 0 ? st.remainingCost / availableQty : 0;
        costRemoved = matchedQty * avgCost;
        st.remainingCost = Math.max(0, st.remainingCost - costRemoved);
        st.qty = Math.max(0, st.qty - matchedQty);
      } else {
        // FIFO
        let remToSell = matchedQty;
        while (remToSell > 1e-9 && st.lots.length > 0) {
          const lot = st.lots[0];
          const take = Math.min(remToSell, lot.qty);
          costRemoved += take * lot.unitCost;
          lot.qty -= take;
          remToSell -= take;
          if (lot.qty <= 1e-9) {
            st.lots.shift();
          }
        }
        st.qty = Math.max(0, st.qty - matchedQty);
        st.remainingCost = st.lots.reduce((sum, l) => sum + l.qty * l.unitCost, 0);
      }

      const realised = matchedProceeds - costRemoved;
      st.costOfSoldLots += costRemoved;
      st.realisedPnl += realised;

      tx.costBasisRemoved = costRemoved;
      tx.realisedPnl = realised;
      tx.qtyAfter = st.qty;
      tx.avgCostAfter = st.qty > 0 ? st.remainingCost / st.qty : 0;
    }
  }

  // 7. Build Holdings & Closed Positions
  const holdings: HoldingPosition[] = [];
  const closedPositions: ClosedPosition[] = [];
  let totalRealisedPnl = 0;
  let totalCostOfSoldLots = 0;
  const unpricedSet = new Set<string>();

  for (const [key, st] of ledgers.entries()) {
    totalRealisedPnl += st.realisedPnl;
    totalCostOfSoldLots += st.costOfSoldLots;

    const quote = priceMap[st.symbol];
    const resolvedSector =
      st.sector !== 'Unclassified' ? st.sector : quote?.sector || 'Unclassified';
    const resolvedName =
      quote?.stockName && st.stockName === st.symbol ? quote.stockName : st.stockName;

    if (st.qty > 1e-6) {
      const investedValue = Math.max(0, st.remainingCost);
      const avgBuyPrice = st.qty > 0 ? investedValue / st.qty : 0;
      const cmp = quote?.currentPrice ?? null;
      const prevClose = quote?.prevClose ?? null;
      const currentValue = cmp !== null ? st.qty * cmp : null;
      const unrealisedPnl = currentValue !== null ? currentValue - investedValue : null;
      const unrealisedReturnPct =
        unrealisedPnl !== null && investedValue > 0 ? (unrealisedPnl / investedValue) * 100 : null;

      let todayPnl: number | null = null;
      let todayPnlPct: number | null = null;
      if (quote?.dayChange !== null && quote?.dayChange !== undefined) {
        todayPnl = st.qty * quote.dayChange;
        todayPnlPct = quote.dayChangePct ?? (prevClose && prevClose > 0 ? (quote.dayChange / prevClose) * 100 : null);
      } else if (cmp !== null && prevClose !== null && prevClose > 0) {
        const diff = cmp - prevClose;
        todayPnl = st.qty * diff;
        todayPnlPct = (diff / prevClose) * 100;
      }

      if (cmp === null) {
        unpricedSet.add(st.symbol);
      }

      holdings.push({
        key,
        symbol: st.symbol,
        stockName: resolvedName,
        exchange: quote?.exchange || st.exchange,
        dematAccount: st.dematAccount,
        sector: resolvedSector,
        quantity: st.qty,
        totalBuyQty: st.totalBuyQty,
        totalSellQty: st.totalSellQty,
        avgBuyPrice,
        investedValue,
        currentPrice: cmp,
        prevClose,
        currentValue,
        unrealisedPnl,
        unrealisedReturnPct,
        realisedPnl: st.realisedPnl,
        totalPnl: unrealisedPnl !== null ? unrealisedPnl + st.realisedPnl : null,
        todayPnl,
        todayPnlPct,
        unmatchedSellQty: st.unmatchedSellQty,
        transactionCount: st.txCount,
        lastTransactionDate: st.lastDate,
        priceSourceTab: quote?.sourceTab,
      });
    } else if (st.totalSellQty > 0) {
      closedPositions.push({
        symbol: st.symbol,
        stockName: resolvedName,
        dematAccount: st.dematAccount,
        sector: resolvedSector,
        totalBuyQty: st.totalBuyQty,
        totalSellQty: st.totalSellQty,
        totalBuyCost: st.totalBuyCost,
        totalSellProceeds: st.totalSellProceeds,
        realisedPnl: st.realisedPnl,
        returnPct: st.costOfSoldLots > 0 ? (st.realisedPnl / st.costOfSoldLots) * 100 : null,
        lastTransactionDate: st.lastDate,
        transactionCount: st.txCount,
      });
    }
  }

  // Sort holdings by currentValue desc (unpriced at end by investedValue desc)
  holdings.sort((a, b) => {
    const valA = a.currentValue ?? -1;
    const valB = b.currentValue ?? -1;
    if (valA !== valB) return valB - valA;
    return b.investedValue - a.investedValue;
  });

  closedPositions.sort((a, b) => b.lastTransactionDate.localeCompare(a.lastTransactionDate));

  // 8. Build grouped holdings (consolidated per symbol across all Demat accounts)
  const groupedMap = new Map<string, HoldingPosition>();
  for (const h of holdings) {
    const existing = groupedMap.get(h.symbol);
    if (!existing) {
      groupedMap.set(h.symbol, { ...h, key: h.symbol });
    } else {
      const totalQty = existing.quantity + h.quantity;
      const totalInv = existing.investedValue + h.investedValue;
      const currentValue =
        existing.currentPrice !== null ? totalQty * existing.currentPrice : null;
      const unrealisedPnl = currentValue !== null ? currentValue - totalInv : null;
      const accounts = Array.from(
        new Set([...existing.dematAccount.split(', '), h.dematAccount])
      ).join(', ');
      const todayPnl =
        existing.todayPnl !== null && h.todayPnl !== null
          ? existing.todayPnl + h.todayPnl
          : existing.todayPnl ?? h.todayPnl;

      existing.quantity = totalQty;
      existing.totalBuyQty += h.totalBuyQty;
      existing.totalSellQty += h.totalSellQty;
      existing.investedValue = totalInv;
      existing.avgBuyPrice = totalQty > 0 ? totalInv / totalQty : 0;
      existing.currentValue = currentValue;
      existing.unrealisedPnl = unrealisedPnl;
      existing.unrealisedReturnPct =
        unrealisedPnl !== null && totalInv > 0 ? (unrealisedPnl / totalInv) * 100 : null;
      existing.realisedPnl += h.realisedPnl;
      existing.totalPnl =
        unrealisedPnl !== null ? unrealisedPnl + existing.realisedPnl : null;
      existing.todayPnl = todayPnl;
      existing.dematAccount = accounts;
      existing.unmatchedSellQty += h.unmatchedSellQty;
      existing.transactionCount += h.transactionCount;
      if (h.lastTransactionDate > existing.lastTransactionDate) {
        existing.lastTransactionDate = h.lastTransactionDate;
      }
    }
  }
  const groupedHoldings = Array.from(groupedMap.values()).sort((a, b) => {
    const valA = a.currentValue ?? -1;
    const valB = b.currentValue ?? -1;
    if (valA !== valB) return valB - valA;
    return b.investedValue - a.investedValue;
  });

  // 9. Summary KPIs
  let totalInvestment = 0;
  let pricedInvestment = 0;
  let currentPortfolioValueSum = 0;
  let pricedHoldingsCount = 0;
  let todayPnlSum = 0;
  let todayPrevValueSum = 0;
  let todayPricedCount = 0;

  const accountSet = new Set<string>();
  const sectorSet = new Set<string>();

  for (const h of holdings) {
    totalInvestment += h.investedValue;
    accountSet.add(h.dematAccount);
    sectorSet.add(h.sector);

    if (h.currentValue !== null) {
      pricedInvestment += h.investedValue;
      currentPortfolioValueSum += h.currentValue;
      pricedHoldingsCount += 1;
    }

    if (h.todayPnl !== null && h.currentValue !== null) {
      todayPnlSum += h.todayPnl;
      todayPrevValueSum += h.currentValue - h.todayPnl;
      todayPricedCount += 1;
    }
  }

  const currentPortfolioValue = pricedHoldingsCount > 0 ? currentPortfolioValueSum : null;
  const unrealisedPnl =
    currentPortfolioValue !== null ? currentPortfolioValue - pricedInvestment : null;
  const totalPnl =
    unrealisedPnl !== null ? unrealisedPnl + totalRealisedPnl : null;
  const unrealisedReturnPct =
    unrealisedPnl !== null && pricedInvestment > 0
      ? (unrealisedPnl / pricedInvestment) * 100
      : null;
  const totalReturnBasis = pricedInvestment + totalCostOfSoldLots;
  const totalReturnPct =
    totalPnl !== null && totalReturnBasis > 0
      ? (totalPnl / totalReturnBasis) * 100
      : null;
  const todayPnl = todayPricedCount > 0 ? todayPnlSum : null;
  const todayPnlPct =
    todayPnl !== null && todayPrevValueSum > 0
      ? (todayPnl / todayPrevValueSum) * 100
      : null;

  // 10. Reconciliation against Holdings tab if present
  const reconciliationRows: SheetReconciliationRow[] = [];
  if (hasSummaryTab && sheetHoldingsRows.length > 0) {
    for (const sRow of sheetHoldingsRows) {
      const match =
        holdings.find(
          (h) => h.symbol === sRow.symbol && h.dematAccount.toLowerCase() === sRow.dematAccount.toLowerCase()
        ) || groupedHoldings.find((h) => h.symbol === sRow.symbol);
      const computedQty = match?.quantity ?? 0;
      const computedValue = match?.currentValue ?? null;
      reconciliationRows.push({
        symbol: sRow.symbol,
        dematAccount: sRow.dematAccount,
        sheetQty: sRow.quantity,
        computedQty,
        qtyDiff: sRow.quantity !== null ? computedQty - sRow.quantity : null,
        sheetValue: sRow.currentValue,
        computedValue,
        sourceTab: sRow.sourceTab,
      });
    }
  }

  const summary: PortfolioSummary = {
    totalInvestment,
    pricedInvestment,
    currentPortfolioValue,
    unrealisedPnl,
    realisedPnl: totalRealisedPnl,
    totalPnl,
    unrealisedReturnPct,
    totalReturnBasis,
    totalReturnPct,
    todayPnl,
    todayPnlPct,
    pricedHoldingsCount,
    totalHoldingsCount: holdings.length,
    todayPricedCount,
    activeAccounts: Array.from(accountSet).sort(),
    sectors: Array.from(sectorSet).sort(),
    currencySymbol,
  };

  return {
    summary,
    holdings,
    groupedHoldings,
    closedPositions,
    transactions: activeTransactions,
    allParsedTransactions: rawTransactions,
    priceMap,
    historyMap,
    validation: {
      skippedRows,
      duplicateRows,
      unpricedSymbols: Array.from(unpricedSet).sort(),
      unmatchedSells,
      reconciliationRows,
      hasSummaryTab,
      hasPriceTab,
      hasPrevCloseData: todayPricedCount > 0,
      hasHistoryData,
    },
    methodUsed: method,
    deduplicatedCount: prefs.deduplicateExact ? duplicateRows.length : 0,
  };
}
