import * as XLSX from 'xlsx';

const TX_HEADERS = [
  'Date',
  'Order ID',
  'Stock Name',
  'NSE Symbol',
  'Type',
  'Quantity',
  'Price',
  'Transaction Value',
  'Charges',
  'Demat Account',
  'Sector',
  'Notes',
];

const SAMPLE_TRANSACTIONS: Array<Array<string | number>> = [
  ['2023-04-12', 'ORD-230412-01', 'Reliance Industries Ltd', 'RELIANCE', 'BUY', 25, 1172.5, 29312.5, 42.5, 'Zerodha', 'Energy', 'Core holding entry'],
  ['2023-05-18', 'ORD-230518-02', 'Tata Consultancy Services Ltd', 'TCS', 'BUY', 15, 3260.0, 48900.0, 65.0, 'Zerodha', 'Information Technology', 'Long-term IT allocation'],
  ['2023-06-22', 'ORD-230622-03', 'HDFC Bank Ltd', 'HDFCBANK', 'BUY', 30, 1612.0, 48360.0, 64.0, 'Groww', 'Banking & Finance', 'Initial banking position'],
  ['2023-08-04', 'ORD-230804-04', 'Infosys Ltd', 'INFY', 'BUY', 40, 1368.0, 54720.0, 72.0, 'Groww', 'Information Technology', 'Accumulation'],
  ['2023-09-14', 'ORD-230914-05', 'ITC Ltd', 'ITC', 'BUY', 100, 446.5, 44650.0, 58.0, 'Groww', 'FMCG', 'Dividend compounder'],
  ['2023-10-19', 'ORD-231019-06', 'ICICI Bank Ltd', 'ICICIBANK', 'BUY', 45, 948.0, 42660.0, 56.0, 'Upstox', 'Banking & Finance', 'Private bank bet'],
  ['2023-11-28', 'ORD-231128-07', 'Wipro Ltd', 'WIPRO', 'BUY', 80, 405.0, 32400.0, 45.0, 'Zerodha', 'Information Technology', 'Turnaround trade'],
  ['2024-01-16', 'ORD-240116-08', 'Tata Motors Ltd', 'TATAMOTORS', 'BUY', 60, 812.0, 48720.0, 62.0, 'Upstox', 'Automobiles', 'EV momentum'],
  ['2024-02-21', 'ORD-240221-09', 'Sun Pharmaceutical Industries Ltd', 'SUNPHARMA', 'BUY', 20, 1545.0, 30900.0, 41.0, 'Zerodha', 'Healthcare', 'Defensive pharma'],
  ['2024-03-11', 'ORD-240311-10', 'Larsen & Toubro Ltd', 'LT', 'BUY', 12, 3620.0, 43440.0, 57.0, 'Upstox', 'Infrastructure', 'Capex cycle play'],
  ['2024-04-24', 'ORD-240424-11', 'Asian Paints Ltd', 'ASIANPAINT', 'BUY', 18, 2870.0, 51660.0, 68.0, 'Groww', 'Consumer Durables', 'Decorative paints leader'],
  ['2024-06-07', 'ORD-240607-12', 'HDFC Bank Ltd', 'HDFCBANK', 'BUY', 20, 1565.0, 31300.0, 43.0, 'Zerodha', 'Banking & Finance', 'Second demat addition'],
  ['2024-07-19', 'ORD-240719-13', 'Reliance Industries Ltd', 'RELIANCE', 'BUY', 15, 1540.0, 23100.0, 34.0, 'Zerodha', 'Energy', 'Added on consolidation'],
  ['2024-09-05', 'ORD-240905-14', 'Wipro Ltd', 'WIPRO', 'SELL', 80, 526.0, 42080.0, 59.0, 'Zerodha', 'Information Technology', 'Booked full profit'],
  ['2024-11-12', 'ORD-241112-15', 'ITC Ltd', 'ITC', 'BUY', 50, 478.0, 23900.0, 35.0, 'Groww', 'FMCG', 'Added before results'],
  ['2025-01-22', 'ORD-250122-16', 'Infosys Ltd', 'INFY', 'SELL', 15, 1895.0, 28425.0, 44.0, 'Groww', 'Information Technology', 'Partial profit booking'],
  ['2025-03-18', 'ORD-250318-17', 'Tata Consultancy Services Ltd', 'TCS', 'BUY', 8, 3590.0, 28720.0, 39.0, 'Zerodha', 'Information Technology', 'SIP addition'],
  ['2025-05-09', 'ORD-250509-18', 'ICICI Bank Ltd', 'ICICIBANK', 'BUY', 25, 1345.0, 33625.0, 47.0, 'Upstox', 'Banking & Finance', 'Added on pullback'],
  ['2025-07-14', 'ORD-250714-19', 'Tata Motors Ltd', 'TATAMOTORS', 'SELL', 20, 965.0, 19300.0, 31.0, 'Upstox', 'Automobiles', 'Trimmed position'],
  ['2025-09-26', 'ORD-250926-20', 'Sun Pharmaceutical Industries Ltd', 'SUNPHARMA', 'BUY', 10, 1780.0, 17800.0, 28.0, 'Zerodha', 'Healthcare', 'Added specialty pharma exposure'],
  ['2025-11-19', 'ORD-251119-21', 'Reliance Industries Ltd', 'RELIANCE', 'SELL', 10, 1495.0, 14950.0, 24.0, 'Zerodha', 'Energy', 'Rebalanced energy weight'],
  ['2026-02-10', 'ORD-260210-22', 'Larsen & Toubro Ltd', 'LT', 'BUY', 6, 3510.0, 21060.0, 32.0, 'Upstox', 'Infrastructure', 'Order book strength'],
  ['2026-04-29', 'ORD-260429-23', 'Asian Paints Ltd', 'ASIANPAINT', 'BUY', 8, 2540.0, 20320.0, 31.0, 'Groww', 'Consumer Durables', 'Averaged down'],
  ['2026-08-14', 'ORD-260814-24', 'HDFC Bank Ltd', 'HDFCBANK', 'BUY', 15, 1745.0, 26175.0, 38.0, 'Groww', 'Banking & Finance', 'Pre-festive allocation'],
  ['2026-10-21', 'ORD-261021-25', 'ITC Ltd', 'ITC', 'BUY', 40, 468.0, 18720.0, 29.0, 'Groww', 'FMCG', 'Accumulated dip'],
  ['2026-12-08', 'ORD-261208-26', 'Infosys Ltd', 'INFY', 'BUY', 15, 1720.0, 25800.0, 37.0, 'Groww', 'Information Technology', 'Added Q4 allocation'],
];

const MAX_TX_FORMULA_ROW = 250;
const TX_RANGE_END = 1000;
const MAX_MARKET_ROWS = 100;
const MAX_HOLDINGS_ROWS = 120;
const MAX_HISTORY_STOCK_COLS = 30;
const MAX_HISTORY_ROWS = 400;

function gfTickerExpr(symbolCell: string, exchangeCell: string): string {
  return `IF(ISNUMBER(FIND(":",${symbolCell})),${symbolCell},${exchangeCell}&":"&${symbolCell})`;
}

function colLetter(zeroBasedIndex: number): string {
  let n = zeroBasedIndex + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function setCell(
  ws: XLSX.WorkSheet,
  addr: string,
  cell: XLSX.CellObject
): void {
  // SheetJS silently omits cells that have a formula (`f`) without a `v` property when writing .xlsx.
  // Defaulting omitted cached values to '' (with t: 's') keeps the formula intact in OOXML while
  // keeping uncomputed cells visually blank until Google Sheets evaluates them live.
  if (cell.f && cell.v === undefined) {
    ws[addr] = { ...cell, t: 's', v: '' };
  } else {
    ws[addr] = cell;
  }
}

function finalizeRange(ws: XLSX.WorkSheet, maxRow1Based: number, maxColZeroBased: number): void {
  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: maxRow1Based - 1, c: maxColZeroBased },
  });
}

function buildStartHereSheet(): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};

  // Title banner
  setCell(ws, 'A1', { t: 's', v: 'LedgerView — Automated Portfolio Tracker' });
  setCell(ws, 'A2', {
    t: 's',
    v: 'Upload to Google Drive → Open → File → Save as Google Sheets to activate live GOOGLEFINANCE formulas. Enter trades ONLY in the Transactions tab.',
  });

  // Section 1: Live Portfolio Snapshot (A4:C14)
  setCell(ws, 'A4', { t: 's', v: 'Live Portfolio Snapshot' });
  setCell(ws, 'B4', { t: 's', v: 'Value' });
  setCell(ws, 'C4', { t: 's', v: 'Notes' });

  const kpis: Array<[string, XLSX.CellObject, string]> = [
    [
      'Total Investment (Active)',
      {
        t: 'n',
        f: `ROUND(SUMIF('Holdings Summary'!M2:M${MAX_HOLDINGS_ROWS},"OPEN",'Holdings Summary'!F2:F${MAX_HOLDINGS_ROWS}),2)`,
        z: '#,##0.00',
      },
      'Cost basis of open holdings (incl. charges)',
    ],
    [
      'Current Portfolio Value',
      {
        t: 'n',
        f: `ROUND(SUMIF('Holdings Summary'!M2:M${MAX_HOLDINGS_ROWS},"OPEN",'Holdings Summary'!H2:H${MAX_HOLDINGS_ROWS}),2)`,
        z: '#,##0.00',
      },
      'Live market valuation from GOOGLEFINANCE',
    ],
    [
      'Unrealised P&L',
      {
        t: 'n',
        f: 'IF(OR(B5="",B6=""),"",ROUND(B6-B5,2))',
        z: '#,##0.00',
      },
      'Current Value minus Total Investment',
    ],
    [
      'Unrealised Return %',
      {
        t: 'n',
        f: 'IF(OR(B7="",B5<=0),"",ROUND(B7/B5*100,2))',
        z: '0.00"%"',
      },
      'Percentage return on active holdings',
    ],
    [
      "Today's P&L",
      {
        t: 'n',
        f: `ROUND(SUMIF('Holdings Summary'!M2:M${MAX_HOLDINGS_ROWS},"OPEN",'Holdings Summary'!K2:K${MAX_HOLDINGS_ROWS}),2)`,
        z: '#,##0.00',
      },
      'Intraday change vs previous close',
    ],
    [
      'Total Charges Paid',
      {
        t: 'n',
        f: `ROUND(SUM(Transactions!I2:I${TX_RANGE_END}),2)`,
        z: '#,##0.00',
      },
      'Brokerage, STT & fees across all trades',
    ],
    [
      'Active Positions',
      {
        t: 'n',
        f: `COUNTIF('Holdings Summary'!M2:M${MAX_HOLDINGS_ROWS},"OPEN")`,
        z: '#,##0',
      },
      'Open stock × Demat positions',
    ],
    [
      'Closed Positions',
      {
        t: 'n',
        f: `COUNTIF('Holdings Summary'!M2:M${MAX_HOLDINGS_ROWS},"CLOSED")`,
        z: '#,##0',
      },
      'Fully exited positions (qty = 0)',
    ],
    [
      'Total Transactions Logged',
      {
        t: 'n',
        f: `COUNTA(Transactions!D2:D${TX_RANGE_END})`,
        z: '#,##0',
      },
      'Rows recorded in Transactions tab',
    ],
    [
      'Latest Market Timestamp',
      {
        t: 's',
        f: `IFERROR(INDEX(SORT(FILTER('Market Prices'!I2:I${MAX_MARKET_ROWS},'Market Prices'!I2:I${MAX_MARKET_ROWS}<>""),1,FALSE),1),"")`,
      },
      'Most recent GOOGLEFINANCE trade time',
    ],
  ];

  kpis.forEach(([label, formulaCell, note], idx) => {
    const r = 5 + idx;
    setCell(ws, `A${r}`, { t: 's', v: label });
    setCell(ws, `B${r}`, formulaCell);
    setCell(ws, `C${r}`, { t: 's', v: note });
  });

  // Section 2: Allocation by Demat Account (E4:I15)
  setCell(ws, 'E4', { t: 's', v: 'Allocation by Demat Account (Auto)' });
  ['Demat Account', 'Invested Value', 'Current Value', 'P&L', 'Return %'].forEach((h, i) => {
    setCell(ws, `${colLetter(4 + i)}5`, { t: 's', v: h });
  });
  setCell(ws, 'E6', {
    t: 's',
    f: `IFERROR(SORT(UNIQUE(FILTER('Holdings Summary'!B2:B${MAX_HOLDINGS_ROWS},'Holdings Summary'!B2:B${MAX_HOLDINGS_ROWS}<>"",'Holdings Summary'!M2:M${MAX_HOLDINGS_ROWS}="OPEN"))),"")`,
  });
  for (let r = 6; r <= 15; r++) {
    setCell(ws, `F${r}`, {
      t: 'n',
      f: `IF($E${r}="","",ROUND(SUMIFS('Holdings Summary'!$F$2:$F$${MAX_HOLDINGS_ROWS},'Holdings Summary'!$B$2:$B$${MAX_HOLDINGS_ROWS},$E${r},'Holdings Summary'!$M$2:$M$${MAX_HOLDINGS_ROWS},"OPEN"),2))`,
      z: '#,##0.00',
    });
    setCell(ws, `G${r}`, {
      t: 'n',
      f: `IF($E${r}="","",ROUND(SUMIFS('Holdings Summary'!$H$2:$H$${MAX_HOLDINGS_ROWS},'Holdings Summary'!$B$2:$B$${MAX_HOLDINGS_ROWS},$E${r},'Holdings Summary'!$M$2:$M$${MAX_HOLDINGS_ROWS},"OPEN"),2))`,
      z: '#,##0.00',
    });
    setCell(ws, `H${r}`, {
      t: 'n',
      f: `IF(OR($E${r}="",$G${r}=""),"",ROUND($G${r}-$F${r},2))`,
      z: '#,##0.00',
    });
    setCell(ws, `I${r}`, {
      t: 'n',
      f: `IF(OR($E${r}="",$H${r}="",$F${r}<=0),"",ROUND($H${r}/$F${r}*100,2))`,
      z: '0.00"%"',
    });
  }

  // Section 3: Allocation by Sector (A17:E36)
  setCell(ws, 'A17', { t: 's', v: 'Allocation by Sector (Auto)' });
  ['Sector', 'Invested Value', 'Current Value', 'P&L', 'Weight %'].forEach((h, i) => {
    setCell(ws, `${colLetter(i)}18`, { t: 's', v: h });
  });
  setCell(ws, 'A19', {
    t: 's',
    f: `IFERROR(SORT(UNIQUE(FILTER('Holdings Summary'!L2:L${MAX_HOLDINGS_ROWS},'Holdings Summary'!L2:L${MAX_HOLDINGS_ROWS}<>"",'Holdings Summary'!M2:M${MAX_HOLDINGS_ROWS}="OPEN"))),"")`,
  });
  for (let r = 19; r <= 36; r++) {
    setCell(ws, `B${r}`, {
      t: 'n',
      f: `IF($A${r}="","",ROUND(SUMIFS('Holdings Summary'!$F$2:$F$${MAX_HOLDINGS_ROWS},'Holdings Summary'!$L$2:$L$${MAX_HOLDINGS_ROWS},$A${r},'Holdings Summary'!$M$2:$M$${MAX_HOLDINGS_ROWS},"OPEN"),2))`,
      z: '#,##0.00',
    });
    setCell(ws, `C${r}`, {
      t: 'n',
      f: `IF($A${r}="","",ROUND(SUMIFS('Holdings Summary'!$H$2:$H$${MAX_HOLDINGS_ROWS},'Holdings Summary'!$L$2:$L$${MAX_HOLDINGS_ROWS},$A${r},'Holdings Summary'!$M$2:$M$${MAX_HOLDINGS_ROWS},"OPEN"),2))`,
      z: '#,##0.00',
    });
    setCell(ws, `D${r}`, {
      t: 'n',
      f: `IF(OR($A${r}="",$C${r}=""),"",ROUND($C${r}-$B${r},2))`,
      z: '#,##0.00',
    });
    setCell(ws, `E${r}`, {
      t: 'n',
      f: `IF(OR($A${r}="",$C${r}="",$B$6<=0),"",ROUND($C${r}/$B$6*100,2))`,
      z: '0.00"%"',
    });
  }

  // Section 4: Quick Start Guide (G17:I26)
  setCell(ws, 'G17', { t: 's', v: 'How To Use This Automated Workbook' });
  const guide: Array<[string, string]> = [
    ['1. Convert to Google Sheets', 'After uploading this .xlsx to Drive, open it and click File → Save as Google Sheets. Live formulas only run in native Google Sheets.'],
    ['2. Edit ONLY Transactions', 'Add Date, NSE Symbol, Type (BUY/SELL), Quantity, Price, Charges, Demat Account, and Sector. Stock Name & Transaction Value auto-fill.'],
    ['3. Live Prices Auto-Fetch', 'Market Prices automatically lists every unique ticker and pulls live CMP, Prev Close, Day Change, 52W High/Low, and Market Cap via GOOGLEFINANCE.'],
    ['4. Holdings Auto-Calculate', 'Holdings Summary automatically groups each (Symbol, Demat Account) with Qty, Weighted Avg Buy Price, Invested, Current Value, P&L, and Status.'],
    ['5. Price History Auto-Builds', 'Price History automatically pulls 1 year of daily closing prices (up to 30 stocks), aligned by trading date via GOOGLEFINANCE.'],
    ['6. Non-NSE Tickers', 'Bare symbols default to NSE:. For BSE or US stocks, enter with a prefix such as BSE:RELIANCE or NASDAQ:AAPL in NSE Symbol.'],
    ['7. Do Not Overwrite Formulas', 'Keep cells below spill anchors empty (Market Prices!A2, Holdings Summary!A2:B2, Price History!A2:AE2, Start Here tables) to avoid #REF! errors.'],
    ['8. Disclaimer', 'Sample entries and sheet formulas are for educational purposes only. GOOGLEFINANCE quotes may be delayed and are not investment advice.'],
  ];
  guide.forEach(([title, desc], idx) => {
    const r = 18 + idx;
    setCell(ws, `G${r}`, { t: 's', v: title });
    setCell(ws, `H${r}`, { t: 's', v: desc });
  });

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } },
    { s: { r: 3, c: 4 }, e: { r: 3, c: 8 } },
    { s: { r: 16, c: 0 }, e: { r: 16, c: 4 } },
    { s: { r: 16, c: 6 }, e: { r: 16, c: 8 } },
    ...guide.map((_, idx) => ({
      s: { r: 17 + idx, c: 7 },
      e: { r: 17 + idx, c: 8 },
    })),
  ];

  ws['!cols'] = [
    { wch: 28 },
    { wch: 18 },
    { wch: 34 },
    { wch: 14 },
    { wch: 18 },
    { wch: 16 },
    { wch: 26 },
    { wch: 36 },
    { wch: 26 },
  ];
  finalizeRange(ws, 36, 8);
  return ws;
}

function buildTransactionsSheet(): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};

  TX_HEADERS.forEach((h, i) => {
    setCell(ws, `${colLetter(i)}1`, { t: 's', v: h });
  });

  SAMPLE_TRANSACTIONS.forEach((row, idx) => {
    const r = idx + 2;
    setCell(ws, `A${r}`, { t: 's', v: String(row[0]), z: 'yyyy-mm-dd' });
    setCell(ws, `B${r}`, { t: 's', v: String(row[1]) });
    // Auto-lookup Stock Name from Market Prices (GOOGLEFINANCE), with cached value
    setCell(ws, `C${r}`, {
      t: 's',
      f: `IF(D${r}="","",IFERROR(VLOOKUP(UPPER(TRIM(D${r})),'Market Prices'!$A$2:$B$${MAX_MARKET_ROWS},2,FALSE),D${r}))`,
      v: String(row[2]),
    });
    setCell(ws, `D${r}`, { t: 's', v: String(row[3]) });
    setCell(ws, `E${r}`, { t: 's', v: String(row[4]) });
    setCell(ws, `F${r}`, { t: 'n', v: Number(row[5]), z: '#,##0.####' });
    setCell(ws, `G${r}`, { t: 'n', v: Number(row[6]), z: '#,##0.00' });
    // Auto-calculate Transaction Value = Qty * Price, with cached value
    setCell(ws, `H${r}`, {
      t: 'n',
      f: `IF(OR(F${r}="",G${r}=""),"",ROUND(F${r}*G${r},2))`,
      v: Number(row[7]),
      z: '#,##0.00',
    });
    setCell(ws, `I${r}`, { t: 'n', v: Number(row[8]), z: '#,##0.00' });
    setCell(ws, `J${r}`, { t: 's', v: String(row[9]) });
    setCell(ws, `K${r}`, { t: 's', v: String(row[10]) });
    setCell(ws, `L${r}`, { t: 's', v: String(row[11]) });
  });

  // Pre-fill formula rows so new transactions auto-populate Stock Name & Transaction Value
  for (let r = SAMPLE_TRANSACTIONS.length + 2; r <= MAX_TX_FORMULA_ROW; r++) {
    setCell(ws, `C${r}`, {
      t: 's',
      f: `IF(D${r}="","",IFERROR(VLOOKUP(UPPER(TRIM(D${r})),'Market Prices'!$A$2:$B$${MAX_MARKET_ROWS},2,FALSE),D${r}))`,
    });
    setCell(ws, `H${r}`, {
      t: 'n',
      f: `IF(OR(F${r}="",G${r}=""),"",ROUND(F${r}*G${r},2))`,
      z: '#,##0.00',
    });
  }

  ws['!autofilter'] = { ref: `A1:L${MAX_TX_FORMULA_ROW}` };
  ws['!cols'] = [
    { wch: 12 },
    { wch: 15 },
    { wch: 32 },
    { wch: 14 },
    { wch: 8 },
    { wch: 10 },
    { wch: 11 },
    { wch: 18 },
    { wch: 10 },
    { wch: 15 },
    { wch: 22 },
    { wch: 28 },
  ];
  finalizeRange(ws, MAX_TX_FORMULA_ROW, 11);
  return ws;
}

function buildMarketPricesSheet(): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  const headers = [
    'NSE Symbol',
    'Stock Name',
    'Current Price',
    'Prev Close',
    'Day Change',
    'Day Change %',
    'Sector',
    'Exchange',
    'Last Updated',
    '52W High',
    '52W Low',
    'Market Cap',
  ];
  headers.forEach((h, i) => {
    setCell(ws, `${colLetter(i)}1`, { t: 's', v: h });
  });

  // Dynamic spill list of all unique tickers entered in Transactions!D (leave A3:A100 empty!)
  setCell(ws, 'A2', {
    t: 's',
    f: `IFERROR(SORT(UNIQUE(ARRAYFORMULA(UPPER(TRIM(FILTER(Transactions!D2:D${TX_RANGE_END},Transactions!D2:D${TX_RANGE_END}<>"")))))),"")`,
  });

  for (let r = 2; r <= MAX_MARKET_ROWS; r++) {
    const sym = `$A${r}`;
    const exch = `$H${r}`;
    const ticker = gfTickerExpr(sym, exch);

    setCell(ws, `B${r}`, {
      t: 's',
      f: `IF(${sym}="","",IFERROR(GOOGLEFINANCE(${ticker},"name"),${sym}))`,
    });
    setCell(ws, `C${r}`, {
      t: 'n',
      f: `IF(${sym}="","",IFERROR(GOOGLEFINANCE(${ticker},"price"),""))`,
      z: '#,##0.00',
    });
    setCell(ws, `D${r}`, {
      t: 'n',
      f: `IF(${sym}="","",IFERROR(GOOGLEFINANCE(${ticker},"closeyest"),""))`,
      z: '#,##0.00',
    });
    setCell(ws, `E${r}`, {
      t: 'n',
      f: `IF(OR($C${r}="",$D${r}=""),"",IFERROR(GOOGLEFINANCE(${ticker},"change"),$C${r}-$D${r}))`,
      z: '#,##0.00',
    });
    setCell(ws, `F${r}`, {
      t: 'n',
      f: `IF(OR($C${r}="",$D${r}=""),"",IFERROR(GOOGLEFINANCE(${ticker},"changepct"),IF($D${r}>0,($C${r}-$D${r})/$D${r}*100,"")))`,
      z: '0.00"%"',
    });
    // Sector pulled automatically from the first non-blank entry for that ticker in Transactions
    setCell(ws, `G${r}`, {
      t: 's',
      f: `IF(${sym}="","",IFERROR(INDEX(FILTER(Transactions!$K$2:$K$${TX_RANGE_END},ARRAYFORMULA(UPPER(TRIM(Transactions!$D$2:$D$${TX_RANGE_END})))=${sym},Transactions!$K$2:$K$${TX_RANGE_END}<>""),1),"Unclassified"))`,
    });
    // Exchange defaults to NSE unless user prefixed symbol with e.g. BSE: or NASDAQ:
    setCell(ws, `H${r}`, {
      t: 's',
      f: `IF(${sym}="","",IF(ISNUMBER(FIND(":",${sym})),UPPER(LEFT(${sym},FIND(":",${sym})-1)),"NSE"))`,
    });
    setCell(ws, `I${r}`, {
      t: 's',
      f: `IF(${sym}="","",IFERROR(TEXT(GOOGLEFINANCE(${ticker},"tradetime"),"yyyy-mm-dd hh:mm"),""))`,
    });
    setCell(ws, `J${r}`, {
      t: 'n',
      f: `IF(${sym}="","",IFERROR(GOOGLEFINANCE(${ticker},"high52"),""))`,
      z: '#,##0.00',
    });
    setCell(ws, `K${r}`, {
      t: 'n',
      f: `IF(${sym}="","",IFERROR(GOOGLEFINANCE(${ticker},"low52"),""))`,
      z: '#,##0.00',
    });
    setCell(ws, `L${r}`, {
      t: 'n',
      f: `IF(${sym}="","",IFERROR(GOOGLEFINANCE(${ticker},"marketcap"),""))`,
      z: '#,##0',
    });
  }

  ws['!autofilter'] = { ref: `A1:L${MAX_MARKET_ROWS}` };
  ws['!cols'] = [
    { wch: 14 },
    { wch: 32 },
    { wch: 14 },
    { wch: 13 },
    { wch: 12 },
    { wch: 13 },
    { wch: 22 },
    { wch: 10 },
    { wch: 18 },
    { wch: 13 },
    { wch: 13 },
    { wch: 18 },
  ];
  finalizeRange(ws, MAX_MARKET_ROWS, 11);
  return ws;
}

function buildHoldingsSummarySheet(): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  const headers = [
    'NSE Symbol',
    'Demat Account',
    'Stock Name',
    'Quantity',
    'Avg Buy Price',
    'Invested Value',
    'Current Price',
    'Current Value',
    'Unrealised P&L',
    'Returns %',
    'Day P&L',
    'Sector',
    'Status',
  ];
  headers.forEach((h, i) => {
    setCell(ws, `${colLetter(i)}1`, { t: 's', v: h });
  });

  // Dynamic spill list of unique (NSE Symbol, Demat Account) pairs (leave A3:B120 empty!)
  setCell(ws, 'A2', {
    t: 's',
    f: `IFERROR(SORT(UNIQUE(FILTER({ARRAYFORMULA(UPPER(TRIM(Transactions!D2:D${TX_RANGE_END}))),ARRAYFORMULA(TRIM(Transactions!J2:J${TX_RANGE_END}))},Transactions!D2:D${TX_RANGE_END}<>""))),"")`,
  });

  for (let r = 2; r <= MAX_HOLDINGS_ROWS; r++) {
    const sym = `$A${r}`;
    const acct = `$B${r}`;
    const buyQty = `SUMIFS(Transactions!$F$2:$F$${TX_RANGE_END},Transactions!$D$2:$D$${TX_RANGE_END},${sym},Transactions!$J$2:$J$${TX_RANGE_END},${acct},Transactions!$E$2:$E$${TX_RANGE_END},"BUY")`;
    const sellQty = `SUMIFS(Transactions!$F$2:$F$${TX_RANGE_END},Transactions!$D$2:$D$${TX_RANGE_END},${sym},Transactions!$J$2:$J$${TX_RANGE_END},${acct},Transactions!$E$2:$E$${TX_RANGE_END},"SELL")`;
    const buyVal = `SUMIFS(Transactions!$H$2:$H$${TX_RANGE_END},Transactions!$D$2:$D$${TX_RANGE_END},${sym},Transactions!$J$2:$J$${TX_RANGE_END},${acct},Transactions!$E$2:$E$${TX_RANGE_END},"BUY")`;
    const buyChg = `SUMIFS(Transactions!$I$2:$I$${TX_RANGE_END},Transactions!$D$2:$D$${TX_RANGE_END},${sym},Transactions!$J$2:$J$${TX_RANGE_END},${acct},Transactions!$E$2:$E$${TX_RANGE_END},"BUY")`;

    setCell(ws, `C${r}`, {
      t: 's',
      f: `IF(${sym}="","",IFERROR(VLOOKUP(${sym},'Market Prices'!$A$2:$B$${MAX_MARKET_ROWS},2,FALSE),${sym}))`,
    });
    setCell(ws, `D${r}`, {
      t: 'n',
      f: `IF(${sym}="","",${buyQty}-${sellQty})`,
      z: '#,##0.####',
    });
    setCell(ws, `E${r}`, {
      t: 'n',
      f: `IF(OR(${sym}="",$D${r}<=0),0,IFERROR((${buyVal}+${buyChg})/${buyQty},0))`,
      z: '#,##0.00',
    });
    setCell(ws, `F${r}`, {
      t: 'n',
      f: `IF(${sym}="","",ROUND($D${r}*$E${r},2))`,
      z: '#,##0.00',
    });
    setCell(ws, `G${r}`, {
      t: 'n',
      f: `IF(${sym}="","",IFERROR(VLOOKUP(${sym},'Market Prices'!$A$2:$C$${MAX_MARKET_ROWS},3,FALSE),""))`,
      z: '#,##0.00',
    });
    setCell(ws, `H${r}`, {
      t: 'n',
      f: `IF(OR(${sym}="",$G${r}=""),"",ROUND($D${r}*$G${r},2))`,
      z: '#,##0.00',
    });
    setCell(ws, `I${r}`, {
      t: 'n',
      f: `IF(OR(${sym}="",$H${r}=""),"",ROUND($H${r}-$F${r},2))`,
      z: '#,##0.00',
    });
    setCell(ws, `J${r}`, {
      t: 'n',
      f: `IF(OR(${sym}="",$I${r}="",$F${r}<=0),"",ROUND($I${r}/$F${r}*100,2))`,
      z: '0.00"%"',
    });
    setCell(ws, `K${r}`, {
      t: 'n',
      f: `IF(OR(${sym}="",$D${r}<=0),"",IFERROR(ROUND($D${r}*VLOOKUP(${sym},'Market Prices'!$A$2:$E$${MAX_MARKET_ROWS},5,FALSE),2),""))`,
      z: '#,##0.00',
    });
    setCell(ws, `L${r}`, {
      t: 's',
      f: `IF(${sym}="","",IFERROR(VLOOKUP(${sym},'Market Prices'!$A$2:$G$${MAX_MARKET_ROWS},7,FALSE),"Unclassified"))`,
    });
    setCell(ws, `M${r}`, {
      t: 's',
      f: `IF(${sym}="","",IF($D${r}>0,"OPEN","CLOSED"))`,
    });
  }

  ws['!autofilter'] = { ref: `A1:M${MAX_HOLDINGS_ROWS}` };
  ws['!cols'] = [
    { wch: 14 },
    { wch: 15 },
    { wch: 32 },
    { wch: 10 },
    { wch: 13 },
    { wch: 15 },
    { wch: 13 },
    { wch: 15 },
    { wch: 15 },
    { wch: 12 },
    { wch: 13 },
    { wch: 22 },
    { wch: 10 },
  ];
  finalizeRange(ws, MAX_HOLDINGS_ROWS, 12);
  return ws;
}

function buildPriceHistorySheet(): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};

  setCell(ws, 'A1', { t: 's', v: 'Date' });

  // Row 1 dynamically pulls up to 30 unique tickers from Market Prices!A2:A100
  for (let i = 0; i < MAX_HISTORY_STOCK_COLS; i++) {
    const col = colLetter(i + 1);
    setCell(ws, `${col}1`, {
      t: 's',
      f: `IFERROR(INDEX('Market Prices'!$A$2:$A$${MAX_MARKET_ROWS},COLUMN()-1),"")`,
    });
  }

  const tickerForHeader = (col: string) =>
    `IF(ISNUMBER(FIND(":",${col}$1)),${col}$1,IFERROR(VLOOKUP(${col}$1,'Market Prices'!$A$2:$H$${MAX_MARKET_ROWS},8,FALSE),"NSE")&":"&${col}$1)`;

  // Master date calendar spilled from the 1st ticker (leave A3:A400 empty!)
  setCell(ws, 'A2', {
    t: 'n',
    f: `IF(B$1="","",IFERROR(QUERY(GOOGLEFINANCE(${tickerForHeader('B')},"close",TODAY()-365,TODAY(),"DAILY"),"select Col1 offset 1",0),""))`,
    z: 'yyyy-mm-dd',
  });

  // 1st ticker closing prices spilled directly alongside A2 (leave B3:B400 empty!)
  setCell(ws, 'B2', {
    t: 'n',
    f: `IF(B$1="","",IFERROR(QUERY(GOOGLEFINANCE(${tickerForHeader('B')},"close",TODAY()-365,TODAY(),"DAILY"),"select Col2 offset 1",0),""))`,
    z: '#,##0.00',
  });

  // Remaining tickers aligned by exact trading date (1 GOOGLEFINANCE call per column!)
  for (let i = 1; i < MAX_HISTORY_STOCK_COLS; i++) {
    const col = colLetter(i + 1);
    setCell(ws, `${col}2`, {
      t: 'n',
      f: `IF(${col}$1="","",ARRAYFORMULA(IF($A$2:$A$${MAX_HISTORY_ROWS}="","",IFERROR(VLOOKUP($A$2:$A$${MAX_HISTORY_ROWS},GOOGLEFINANCE(${tickerForHeader(col)},"close",TODAY()-365,TODAY(),"DAILY"),2,FALSE),""))))`,
      z: '#,##0.00',
    });
  }

  // Apply number formats for clean date & price display across spilled rows?
  // Note: Do NOT write empty cell values into rows 3..400 or Google Sheets may treat them as non-empty during spill checks.
  ws['!cols'] = [
    { wch: 13 },
    ...Array.from({ length: MAX_HISTORY_STOCK_COLS }, () => ({ wch: 12 })),
  ];
  finalizeRange(ws, 2, MAX_HISTORY_STOCK_COLS);
  return ws;
}

export function buildSampleWorkbook(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(wb, buildStartHereSheet(), 'Start Here');
  XLSX.utils.book_append_sheet(wb, buildTransactionsSheet(), 'Transactions');
  XLSX.utils.book_append_sheet(wb, buildMarketPricesSheet(), 'Market Prices');
  XLSX.utils.book_append_sheet(wb, buildHoldingsSummarySheet(), 'Holdings Summary');
  XLSX.utils.book_append_sheet(wb, buildPriceHistorySheet(), 'Price History');

  return wb;
}

export function downloadSampleWorkbookXlsx(): void {
  const wb = buildSampleWorkbook();
  XLSX.writeFile(wb, 'LedgerView_Sample_Portfolio.xlsx');
}
