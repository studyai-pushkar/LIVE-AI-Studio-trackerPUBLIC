import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { ComputedPortfolio, DashboardPreferences } from '../types/portfolio';
import { formatDateShort, formatPercent, formatQuantity } from './formatters';

export const EDUCATIONAL_DISCLAIMER =
  'Disclaimer: This report is generated for educational purposes only and does not constitute financial, investment, tax, or legal advice.';

export interface ReportOptions {
  includeHoldings: boolean;
  includeClosed: boolean;
  includeAllocations: boolean;
  includeAccounts: boolean;
  includeTransactions: boolean;
  includeValidation: boolean;
  includeInsights: boolean;
}

export const DEFAULT_REPORT_OPTIONS: ReportOptions = {
  includeHoldings: true,
  includeClosed: true,
  includeAllocations: true,
  includeAccounts: true,
  includeTransactions: true,
  includeValidation: true,
  includeInsights: true,
};

export interface PortfolioAnalyticsBundle {
  top1Weight: number;
  top3Weight: number;
  top5Weight: number;
  stockAllocations: Array<{ name: string; stockName: string; value: number; sharePct: number }>;
  sectorAllocations: Array<{ name: string; count: number; value: number; sharePct: number }>;
  accountSummaries: Array<{
    account: string;
    holdingsCount: number;
    invested: number;
    current: number | null;
    unrealised: number | null;
    returnPct: number | null;
    realised: number;
    sharePct: number;
  }>;
  topGainers: Array<{ symbol: string; stockName: string; pnl: number; retPct: number }>;
  topLosers: Array<{ symbol: string; stockName: string; pnl: number; retPct: number }>;
  insights: string[];
  basisLabel: string;
}

/**
 * Formats currency safely for PDF Helvetica fonts (replaces ₹ with "Rs. " so glyphs never garble).
 */
function pdfMoney(value: number | null | undefined, currencySymbol: string, showSign = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
  const unit = currencySymbol === '₹' ? 'Rs. ' : currencySymbol;
  const isInr = currencySymbol === '₹';
  const sign = value < 0 ? '-' : showSign && value > 0 ? '+' : '';
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString(isInr ? 'en-IN' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${unit}${formatted}`;
}

function pdfPct(value: number | null | undefined, showSign = true): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : showSign && value > 0 ? '+' : '';
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

function safeFileSlug(title: string): string {
  return title
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'Portfolio';
}

export function computeAnalyticsBundle(portfolio: ComputedPortfolio): PortfolioAnalyticsBundle {
  const { summary, holdings, groupedHoldings, closedPositions, validation } = portfolio;
  const useCurrent = summary.currentPortfolioValue !== null && summary.currentPortfolioValue > 0;
  const basisLabel = useCurrent ? 'Current Market Value' : 'Invested Cost Basis';

  const stockTotals = groupedHoldings
    .map((h) => ({
      name: h.symbol,
      stockName: h.stockName,
      value: useCurrent ? h.currentValue ?? 0 : h.investedValue,
    }))
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value);

  const totalBasis = stockTotals.reduce((s, i) => s + i.value, 0);
  const stockAllocations = stockTotals.map((s) => ({
    ...s,
    sharePct: totalBasis > 0 ? (s.value / totalBasis) * 100 : 0,
  }));

  const sumTop = (n: number) =>
    stockAllocations.slice(0, n).reduce((s, r) => s + r.sharePct, 0);
  const top1Weight = sumTop(1);
  const top3Weight = sumTop(3);
  const top5Weight = sumTop(5);

  const sectorMap = new Map<string, { name: string; count: number; value: number }>();
  for (const h of holdings) {
    const v = useCurrent ? h.currentValue ?? 0 : h.investedValue;
    const cur = sectorMap.get(h.sector) || { name: h.sector, count: 0, value: 0 };
    cur.count += 1;
    cur.value += v;
    sectorMap.set(h.sector, cur);
  }
  const sectorAllocations = Array.from(sectorMap.values())
    .sort((a, b) => b.value - a.value)
    .map((s) => ({
      ...s,
      sharePct: totalBasis > 0 ? (s.value / totalBasis) * 100 : 0,
    }));

  const accMap = new Map<
    string,
    {
      account: string;
      holdingsCount: number;
      invested: number;
      pricedInvested: number;
      currentSum: number;
      pricedCount: number;
      realised: number;
    }
  >();

  for (const h of holdings) {
    let row = accMap.get(h.dematAccount);
    if (!row) {
      row = {
        account: h.dematAccount,
        holdingsCount: 0,
        invested: 0,
        pricedInvested: 0,
        currentSum: 0,
        pricedCount: 0,
        realised: 0,
      };
      accMap.set(h.dematAccount, row);
    }
    row.holdingsCount += 1;
    row.invested += h.investedValue;
    row.realised += h.realisedPnl;
    if (h.currentValue !== null) {
      row.pricedInvested += h.investedValue;
      row.currentSum += h.currentValue;
      row.pricedCount += 1;
    }
  }

  for (const c of closedPositions) {
    let row = accMap.get(c.dematAccount);
    if (!row) {
      row = {
        account: c.dematAccount,
        holdingsCount: 0,
        invested: 0,
        pricedInvested: 0,
        currentSum: 0,
        pricedCount: 0,
        realised: 0,
      };
      accMap.set(c.dematAccount, row);
    }
    row.realised += c.realisedPnl;
  }

  const accTotalBasis = Array.from(accMap.values()).reduce(
    (s, r) => s + (useCurrent ? r.currentSum : r.invested),
    0
  );

  const accountSummaries = Array.from(accMap.values())
    .map((r) => {
      const unrealised = r.pricedCount > 0 ? r.currentSum - r.pricedInvested : null;
      const returnPct =
        unrealised !== null && r.pricedInvested > 0
          ? (unrealised / r.pricedInvested) * 100
          : null;
      const basisVal = useCurrent ? r.currentSum : r.invested;
      return {
        account: r.account,
        holdingsCount: r.holdingsCount,
        invested: r.invested,
        current: r.pricedCount > 0 ? r.currentSum : null,
        unrealised,
        returnPct,
        realised: r.realised,
        sharePct: accTotalBasis > 0 ? (basisVal / accTotalBasis) * 100 : 0,
      };
    })
    .sort((a, b) => (b.current ?? b.invested) - (a.current ?? a.invested));

  const pricedStocks = groupedHoldings.filter(
    (h) => h.unrealisedPnl !== null && h.unrealisedReturnPct !== null
  );
  const topGainers = [...pricedStocks]
    .filter((h) => (h.unrealisedPnl ?? 0) > 0)
    .sort((a, b) => (b.unrealisedPnl ?? 0) - (a.unrealisedPnl ?? 0))
    .slice(0, 5)
    .map((h) => ({
      symbol: h.symbol,
      stockName: h.stockName,
      pnl: h.unrealisedPnl as number,
      retPct: h.unrealisedReturnPct as number,
    }));

  const topLosers = [...pricedStocks]
    .filter((h) => (h.unrealisedPnl ?? 0) < 0)
    .sort((a, b) => (a.unrealisedPnl ?? 0) - (b.unrealisedPnl ?? 0))
    .slice(0, 5)
    .map((h) => ({
      symbol: h.symbol,
      stockName: h.stockName,
      pnl: h.unrealisedPnl as number,
      retPct: h.unrealisedReturnPct as number,
    }));

  // Factual, data-driven observations strictly derived from workbook numbers
  const insights: string[] = [];
  if (stockAllocations.length > 0) {
    const top = stockAllocations[0];
    insights.push(
      `Largest holding is ${top.stockName} (${top.name}) at ${top.sharePct.toFixed(1)}% of portfolio (${basisLabel.toLowerCase()}).`
    );
  }
  if (stockAllocations.length >= 3) {
    insights.push(
      `Top 3 holdings account for ${top3Weight.toFixed(1)}% of the portfolio${
        stockAllocations.length >= 5 ? `; Top 5 account for ${top5Weight.toFixed(1)}%.` : '.'
      }`
    );
  }
  if (sectorAllocations.length > 0) {
    const lead = sectorAllocations[0];
    insights.push(
      `Dominant sector is ${lead.name} with ${lead.sharePct.toFixed(1)}% exposure across ${lead.count} position${lead.count === 1 ? '' : 's'}.`
    );
  }
  if (accountSummaries.length > 1) {
    const leadAcc = accountSummaries[0];
    insights.push(
      `Portfolio spans ${accountSummaries.length} Demat accounts; ${leadAcc.account} holds the largest share (${leadAcc.sharePct.toFixed(1)}%).`
    );
  }
  if (pricedStocks.length > 0) {
    const winners = pricedStocks.filter((h) => (h.unrealisedPnl ?? 0) >= 0).length;
    insights.push(
      `${winners} of ${pricedStocks.length} priced unique stocks are currently in unrealised profit (${(
        (winners / pricedStocks.length) *
        100
      ).toFixed(0)}% hit rate).`
    );
  }
  if (topGainers.length > 0) {
    const g = topGainers[0];
    insights.push(
      `Top unrealised contributor is ${g.symbol} at ${pdfMoney(g.pnl, summary.currencySymbol, true)} (${pdfPct(g.retPct, true)}).`
    );
  }
  if (topLosers.length > 0) {
    const l = topLosers[0];
    insights.push(
      `Largest unrealised drag is ${l.symbol} at ${pdfMoney(l.pnl, summary.currencySymbol, true)} (${pdfPct(l.retPct, true)}).`
    );
  }
  if (Math.abs(summary.realisedPnl) > 0.01) {
    insights.push(
      `Cumulative realised P&L from completed and partial sales stands at ${pdfMoney(
        summary.realisedPnl,
        summary.currencySymbol,
        true
      )}.`
    );
  }
  if (validation.unpricedSymbols.length > 0) {
    insights.push(
      `${validation.unpricedSymbols.length} symbol(s) lack a current market price and are excluded from market valuation totals.`
    );
  }

  return {
    top1Weight,
    top3Weight,
    top5Weight,
    stockAllocations,
    sectorAllocations,
    accountSummaries,
    topGainers,
    topLosers,
    insights,
    basisLabel,
  };
}

/**
 * Generates and downloads a formatted, multi-page institutional PDF report.
 */
export function exportPortfolioPdf(
  portfolio: ComputedPortfolio,
  prefs: DashboardPreferences,
  workbookTitle: string,
  lastSyncedAt: string | null,
  options: ReportOptions
): string {
  const analytics = computeAnalyticsBundle(portfolio);
  const { summary, holdings, closedPositions, transactions, validation } = portfolio;
  const sym = summary.currencySymbol;
  const dateStamp = new Date().toISOString().slice(0, 10);
  const generatedLabel = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;
  const footerReserved = 46;

  let y = 36;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - footerReserved) {
      doc.addPage();
      y = 40;
    }
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(title, marginX, y);
    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(subtitle, marginX, y + 12);
      y += 20;
    } else {
      y += 8;
    }
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.75);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 10;
  };

  // --- Title Banner ---
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 86, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('Investment Portfolio Report', marginX, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(workbookTitle, marginX, 54);

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  const syncMeta = lastSyncedAt
    ? `Synced ${new Date(lastSyncedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
    : 'Live Google Sheets sync';
  doc.text(
    `Generated ${generatedLabel}  |  Cost Basis: ${prefs.costBasisMethod === 'WAC' ? 'Weighted Avg Cost' : 'FIFO'}  |  ${syncMeta}`,
    marginX,
    70
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text('LEDGERVIEW', pageWidth - marginX, 36, { align: 'right' });

  y = 108;

  // --- KPI Summary Grid (5 cards in a single row) ---
  const kpis: Array<{ label: string; value: string; sub: string; color: [number, number, number] }> = [
    {
      label: 'Total Investment',
      value: pdfMoney(summary.totalInvestment, sym),
      sub: `${summary.totalHoldingsCount} active positions`,
      color: [15, 23, 42],
    },
    {
      label: 'Current Value',
      value: summary.currentPortfolioValue !== null ? pdfMoney(summary.currentPortfolioValue, sym) : 'Unavailable',
      sub: `${summary.pricedHoldingsCount}/${summary.totalHoldingsCount} priced`,
      color: [15, 23, 42],
    },
    {
      label: 'Total P&L',
      value: summary.totalPnl !== null ? pdfMoney(summary.totalPnl, sym, true) : 'Unavailable',
      sub: `Realised: ${pdfMoney(summary.realisedPnl, sym, true)}`,
      color:
        summary.totalPnl === null
          ? [100, 116, 139]
          : summary.totalPnl >= 0
          ? [5, 150, 105]
          : [220, 38, 38],
    },
    {
      label: 'Overall Returns',
      value: pdfPct(summary.unrealisedReturnPct, true),
      sub: `Incl. realised: ${pdfPct(summary.totalReturnPct, true)}`,
      color:
        summary.unrealisedReturnPct === null
          ? [100, 116, 139]
          : summary.unrealisedReturnPct >= 0
          ? [5, 150, 105]
          : [220, 38, 38],
    },
    {
      label: "Today's P&L",
      value: summary.todayPnl !== null ? pdfMoney(summary.todayPnl, sym, true) : 'Unavailable',
      sub: summary.todayPnlPct !== null ? pdfPct(summary.todayPnlPct, true) : 'No Prev Close data',
      color:
        summary.todayPnl === null
          ? [100, 116, 139]
          : summary.todayPnl >= 0
          ? [5, 150, 105]
          : [220, 38, 38],
    },
  ];

  const gap = 8;
  const cardW = (contentWidth - gap * 4) / 5;
  const cardH = 54;
  kpis.forEach((k, i) => {
    const cx = marginX + i * (cardW + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.6);
    doc.roundedRect(cx, y, cardW, cardH, 4, 4, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, cx + 8, y + 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...k.color);
    doc.text(k.value, cx + 8, y + 31, { maxWidth: cardW - 14 });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(100, 116, 139);
    doc.text(k.sub, cx + 8, y + 44, { maxWidth: cardW - 14 });
  });

  y += cardH + 22;

  // --- Key Portfolio Insights ---
  if (options.includeInsights && analytics.insights.length > 0) {
    drawSectionHeading(
      'Key Portfolio Insights',
      `Concentration & performance highlights computed directly from workbook records (Basis: ${analytics.basisLabel})`
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    for (const line of analytics.insights) {
      const wrapped = doc.splitTextToSize(`•  ${line}`, contentWidth - 8);
      ensureSpace(wrapped.length * 12 + 4);
      doc.text(wrapped, marginX + 4, y + 2);
      y += wrapped.length * 12 + 3;
    }
    y += 12;
  }

  // --- Demat Account Summary ---
  if (options.includeAccounts && analytics.accountSummaries.length > 0) {
    drawSectionHeading(
      'Demat Account Performance',
      'Valuation, unrealised P&L, and realised gains split by brokerage account'
    );

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: footerReserved },
      head: [['Demat Account', 'Positions', 'Invested Value', 'Current Value', 'Unrealised P&L', 'Return %', 'Realised P&L', 'Weight']],
      body: analytics.accountSummaries.map((a) => [
        a.account,
        String(a.holdingsCount),
        pdfMoney(a.invested, sym),
        a.current !== null ? pdfMoney(a.current, sym) : 'Unavailable',
        a.unrealised !== null ? pdfMoney(a.unrealised, sym, true) : '—',
        pdfPct(a.returnPct, true),
        pdfMoney(a.realised, sym, true),
        pdfPct(a.sharePct, false),
      ]),
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontSize: 7.4,
        fontStyle: 'bold',
        cellPadding: 5.5,
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [15, 23, 42],
        cellPadding: 5,
        lineColor: [226, 232, 240],
        lineWidth: { bottom: 0.4 },
      },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && (data.column.index === 4 || data.column.index === 5 || data.column.index === 6)) {
          const text = String(data.cell.raw || '');
          if (text.startsWith('+')) data.cell.styles.textColor = [5, 150, 105];
          else if (text.startsWith('-')) data.cell.styles.textColor = [220, 38, 38];
        }
      },
    });
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 20;
  }

  // --- Portfolio Allocation (Sector & Stock side-by-side or stacked) ---
  if (options.includeAllocations && analytics.sectorAllocations.length > 0) {
    drawSectionHeading(
      'Sector & Concentration Breakdown',
      `Top 1: ${analytics.top1Weight.toFixed(1)}%  |  Top 3: ${analytics.top3Weight.toFixed(1)}%  |  Top 5: ${analytics.top5Weight.toFixed(1)}%  (${analytics.basisLabel})`
    );

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: footerReserved },
      head: [['Sector', 'Positions', 'Exposure Value', 'Weight (%)']],
      body: analytics.sectorAllocations.map((s) => [
        s.name,
        String(s.count),
        pdfMoney(s.value, sym),
        pdfPct(s.sharePct, false),
      ]),
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontSize: 7.4,
        fontStyle: 'bold',
        cellPadding: 5,
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [15, 23, 42],
        cellPadding: 4.5,
        lineColor: [226, 232, 240],
        lineWidth: { bottom: 0.4 },
      },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
      },
    });
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 18;

    // Top gainers & losers summary table
    if (analytics.topGainers.length > 0 || analytics.topLosers.length > 0) {
      drawSectionHeading('Top Gainers & Losers', 'Based on unrealised P&L for priced holdings');
      const gRows = analytics.topGainers.map((g) => ['Gainer', g.symbol, g.stockName, pdfMoney(g.pnl, sym, true), pdfPct(g.retPct, true)]);
      const lRows = analytics.topLosers.map((l) => ['Loser', l.symbol, l.stockName, pdfMoney(l.pnl, sym, true), pdfPct(l.retPct, true)]);
      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX, bottom: footerReserved },
        head: [['Category', 'Symbol', 'Stock Name', 'Unrealised P&L', 'Return %']],
        body: [...gRows, ...lRows],
        theme: 'plain',
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [51, 65, 85],
          fontSize: 7.4,
          fontStyle: 'bold',
          cellPadding: 5,
        },
        bodyStyles: {
          fontSize: 7.4,
          textColor: [15, 23, 42],
          cellPadding: 4.5,
          lineColor: [226, 232, 240],
          lineWidth: { bottom: 0.4 },
        },
        columnStyles: {
          3: { halign: 'right' },
          4: { halign: 'right' },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && (data.column.index === 0 || data.column.index === 3 || data.column.index === 4)) {
            const cat = String(data.row.cells[0]?.raw || '');
            data.cell.styles.textColor = cat === 'Gainer' ? [5, 150, 105] : [220, 38, 38];
          }
        },
      });
      y = ((doc as any).lastAutoTable?.finalY ?? y) + 20;
    }
  }

  // --- Detailed Portfolio Holdings ---
  if (options.includeHoldings && holdings.length > 0) {
    drawSectionHeading(
      `Portfolio Holdings (${holdings.length})`,
      `Per-Demat position ledger using ${prefs.costBasisMethod === 'WAC' ? 'Weighted Average Cost' : 'FIFO'} methodology`
    );

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: footerReserved },
      head: [['Stock', 'Symbol', 'Account', 'Qty', 'Avg Price', 'CMP', 'Invested', 'Current', 'Unrealised P&L', 'Ret %']],
      body: holdings.map((h) => [
        h.stockName,
        h.symbol,
        h.dematAccount,
        formatQuantity(h.quantity),
        pdfMoney(h.avgBuyPrice, sym),
        h.currentPrice !== null ? pdfMoney(h.currentPrice, sym) : 'N/A',
        pdfMoney(h.investedValue, sym),
        h.currentValue !== null ? pdfMoney(h.currentValue, sym) : 'N/A',
        h.unrealisedPnl !== null ? pdfMoney(h.unrealisedPnl, sym, true) : '—',
        pdfPct(h.unrealisedReturnPct, true),
      ]),
      foot: [[
        `Total (${holdings.length})`,
        '',
        '',
        '',
        '',
        '',
        pdfMoney(summary.totalInvestment, sym),
        summary.currentPortfolioValue !== null ? pdfMoney(summary.currentPortfolioValue, sym) : 'N/A',
        summary.unrealisedPnl !== null ? pdfMoney(summary.unrealisedPnl, sym, true) : '—',
        pdfPct(summary.unrealisedReturnPct, true),
      ]],
      theme: 'plain',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 6.7,
        fontStyle: 'bold',
        cellPadding: 4.5,
      },
      bodyStyles: {
        fontSize: 6.6,
        textColor: [15, 23, 42],
        cellPadding: 4,
        lineColor: [226, 232, 240],
        lineWidth: { bottom: 0.35 },
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontSize: 6.8,
        fontStyle: 'bold',
        cellPadding: 4.5,
      },
      columnStyles: {
        0: { cellWidth: 96 },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right' },
        9: { halign: 'right' },
      },
      didParseCell: (data) => {
        if ((data.section === 'body' || data.section === 'foot') && (data.column.index === 8 || data.column.index === 9)) {
          const text = String(data.cell.raw || '');
          if (text.startsWith('+')) data.cell.styles.textColor = [5, 150, 105];
          else if (text.startsWith('-')) data.cell.styles.textColor = [220, 38, 38];
        }
      },
    });
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 20;
  }

  // --- Closed Positions ---
  if (options.includeClosed && closedPositions.length > 0) {
    drawSectionHeading(
      `Closed Positions (${closedPositions.length})`,
      'Fully exited stocks and realised profit / loss'
    );

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: footerReserved },
      head: [['Stock Name', 'Symbol', 'Account', 'Qty Sold', 'Buy Cost', 'Sell Proceeds', 'Realised P&L', 'Return %', 'Last Trade']],
      body: closedPositions.map((c) => [
        c.stockName,
        c.symbol,
        c.dematAccount,
        formatQuantity(c.totalSellQty),
        pdfMoney(c.totalBuyCost, sym),
        pdfMoney(c.totalSellProceeds, sym),
        pdfMoney(c.realisedPnl, sym, true),
        pdfPct(c.returnPct, true),
        formatDateShort(c.lastTransactionDate),
      ]),
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontSize: 7,
        fontStyle: 'bold',
        cellPadding: 4.5,
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [15, 23, 42],
        cellPadding: 4,
        lineColor: [226, 232, 240],
        lineWidth: { bottom: 0.35 },
      },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && (data.column.index === 6 || data.column.index === 7)) {
          const text = String(data.cell.raw || '');
          if (text.startsWith('+')) data.cell.styles.textColor = [5, 150, 105];
          else if (text.startsWith('-')) data.cell.styles.textColor = [220, 38, 38];
        }
      },
    });
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 20;
  }

  // --- Transaction History ---
  if (options.includeTransactions && transactions.length > 0) {
    const sortedTx = [...transactions].sort((a, b) => {
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      return b.rowNumber - a.rowNumber;
    });
    const cap = 250;
    const txSlice = sortedTx.slice(0, cap);

    drawSectionHeading(
      `Transaction History (${txSlice.length}${sortedTx.length > cap ? ` of ${sortedTx.length}` : ''})`,
      sortedTx.length > cap
        ? `Showing most recent ${cap} records in PDF. Export XLSX for the complete ledger.`
        : 'Complete verified Buy and Sell ledger sorted newest first'
    );

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: footerReserved },
      head: [['Date', 'Symbol', 'Action', 'Qty', 'Price', 'Gross Value', 'Charges', 'Realised P&L', 'Account']],
      body: txSlice.map((tx) => [
        formatDateShort(tx.date),
        tx.symbol,
        tx.type,
        formatQuantity(tx.quantity),
        pdfMoney(tx.price, sym),
        pdfMoney(tx.grossValue, sym),
        tx.charges > 0 ? pdfMoney(tx.charges, sym) : '—',
        tx.type === 'SELL' && tx.realisedPnl !== undefined
          ? pdfMoney(tx.realisedPnl, sym, true)
          : '—',
        tx.dematAccount,
      ]),
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontSize: 6.7,
        fontStyle: 'bold',
        cellPadding: 4.5,
      },
      bodyStyles: {
        fontSize: 6.5,
        textColor: [15, 23, 42],
        cellPadding: 3.6,
        lineColor: [226, 232, 240],
        lineWidth: { bottom: 0.3 },
      },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
      },
      didParseCell: (data) => {
        if (data.section === 'body') {
          if (data.column.index === 2) {
            const act = String(data.cell.raw || '');
            data.cell.styles.textColor = act === 'BUY' ? [5, 150, 105] : [220, 38, 38];
            data.cell.styles.fontStyle = 'bold';
          }
          if (data.column.index === 7) {
            const text = String(data.cell.raw || '');
            if (text.startsWith('+')) data.cell.styles.textColor = [5, 150, 105];
            else if (text.startsWith('-')) data.cell.styles.textColor = [220, 38, 38];
          }
        }
      },
    });
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 20;
  }

  // --- Data Validation & Reconciliation Summary ---
  if (options.includeValidation) {
    drawSectionHeading(
      'Data Validation & Audit Summary',
      'Checks executed against source Google Sheets records'
    );

    const mismatches = validation.reconciliationRows.filter(
      (r) => r.qtyDiff !== null && Math.abs(r.qtyDiff) > 1e-4
    ).length;

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: footerReserved },
      head: [['Audit Check', 'Count', 'Status']],
      body: [
        ['Unpriced Symbols (missing CMP)', String(validation.unpricedSymbols.length), validation.unpricedSymbols.length === 0 ? 'Passed' : validation.unpricedSymbols.join(', ')],
        ['Flagged Duplicate Rows', String(validation.duplicateRows.length), validation.duplicateRows.length === 0 ? 'Passed' : prefs.deduplicateExact ? 'Excluded from totals' : 'Included'],
        ['Unmatched Sell Quantities', String(validation.unmatchedSells.length), validation.unmatchedSells.length === 0 ? 'Passed' : 'Review opening balances'],
        ['Skipped Invalid Rows', String(validation.skippedRows.length), validation.skippedRows.length === 0 ? 'Passed' : 'Missing price/qty/date'],
        ['Summary Tab Quantity Mismatches', String(mismatches), validation.hasSummaryTab ? (mismatches === 0 ? 'Reconciled' : 'Check summary tab') : 'No summary tab present'],
      ],
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontSize: 7.4,
        fontStyle: 'bold',
        cellPadding: 4.5,
      },
      bodyStyles: {
        fontSize: 7.4,
        textColor: [15, 23, 42],
        cellPadding: 4.5,
        lineColor: [226, 232, 240],
        lineWidth: { bottom: 0.35 },
      },
      columnStyles: {
        1: { halign: 'right' },
      },
    });
    y = ((doc as any).lastAutoTable?.finalY ?? y) + 18;
  }

  // --- Closing Educational Disclaimer Box ---
  ensureSpace(48);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.6);
  doc.roundedRect(marginX, y, contentWidth, 38, 4, 4, 'FD');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);
  const discWrapped = doc.splitTextToSize(EDUCATIONAL_DISCLAIMER, contentWidth - 20);
  doc.text(discWrapped, marginX + 10, y + 16);

  // --- Running Footer with Disclaimer + Page X of Y on EVERY page ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 32, pageWidth - marginX, pageHeight - 32);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Footnote: For educational purposes only — not financial or investment advice.',
      marginX,
      pageHeight - 18
    );

    doc.setFont('helvetica', 'normal');
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 18,
      { align: 'right' }
    );
  }

  const filename = `LedgerView_${safeFileSlug(workbookTitle)}_Report_${dateStamp}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * Applies currency & percentage number formats to a column range in a SheetJS worksheet.
 */
function formatSheetColumns(
  ws: XLSX.WorkSheet,
  currencyCols: number[],
  pctCols: number[],
  startRow: number,
  endRow: number,
  currencySymbol: string
) {
  const numFmt = currencySymbol === '₹' ? '₹#,##0.00' : `${currencySymbol}#,##0.00`;
  for (let r = startRow; r <= endRow; r++) {
    for (const c of currencyCols) {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (ws[addr] && typeof ws[addr].v === 'number') {
        ws[addr].z = numFmt;
      }
    }
    for (const c of pctCols) {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (ws[addr] && typeof ws[addr].v === 'number') {
        ws[addr].z = '0.00"%"';
      }
    }
  }
}

function appendFootnote(aoa: Array<Array<string | number | null>>): Array<Array<string | number | null>> {
  return [...aoa, [], [EDUCATIONAL_DISCLAIMER]];
}

/**
 * Generates and downloads a formatted multi-sheet Excel (.xlsx) portfolio report.
 */
export function exportPortfolioXlsx(
  portfolio: ComputedPortfolio,
  prefs: DashboardPreferences,
  workbookTitle: string,
  lastSyncedAt: string | null,
  options: ReportOptions
): string {
  const analytics = computeAnalyticsBundle(portfolio);
  const { summary, holdings, closedPositions, transactions, validation } = portfolio;
  const sym = summary.currencySymbol;
  const dateStamp = new Date().toISOString().slice(0, 10);
  const wb = XLSX.utils.book_new();

  // Sheet 1: Executive Summary & Insights
  const summaryRows: Array<Array<string | number | null>> = [
    ['LedgerView — Personal Investment Portfolio Report'],
    ['Workbook', workbookTitle],
    ['Generated At', new Date().toLocaleString('en-IN')],
    ['Last Google Sheets Sync', lastSyncedAt ? new Date(lastSyncedAt).toLocaleString('en-IN') : '—'],
    ['Cost Basis Method', prefs.costBasisMethod === 'WAC' ? 'Weighted Average Cost (WAC)' : 'FIFO'],
    [],
    ['Key Portfolio Metric', 'Value', 'Notes'],
    ['Total Investment', Number(summary.totalInvestment.toFixed(2)), `${summary.totalHoldingsCount} active positions`],
    ['Current Portfolio Value', summary.currentPortfolioValue !== null ? Number(summary.currentPortfolioValue.toFixed(2)) : 'Unavailable', `${summary.pricedHoldingsCount}/${summary.totalHoldingsCount} holdings priced`],
    ['Unrealised Profit / Loss', summary.unrealisedPnl !== null ? Number(summary.unrealisedPnl.toFixed(2)) : 'Unavailable', 'Open holdings valuation minus remaining cost'],
    ['Realised Profit / Loss', Number(summary.realisedPnl.toFixed(2)), 'Completed and partial sales'],
    ['Total Profit / Loss', summary.totalPnl !== null ? Number(summary.totalPnl.toFixed(2)) : 'Unavailable', 'Unrealised + Realised'],
    ['Unrealised Return (%)', summary.unrealisedReturnPct !== null ? Number(summary.unrealisedReturnPct.toFixed(2)) : '—', 'Unrealised P&L / priced cost basis'],
    ['Total Return incl. Realised (%)', summary.totalReturnPct !== null ? Number(summary.totalReturnPct.toFixed(2)) : '—', 'Total P&L / total deployed basis'],
    ["Today's Profit / Loss", summary.todayPnl !== null ? Number(summary.todayPnl.toFixed(2)) : 'Unavailable', summary.todayPricedCount > 0 ? `${summary.todayPricedCount} priced stocks` : 'Prev Close / Day Change missing'],
    ['Top 1 Holding Weight (%)', Number(analytics.top1Weight.toFixed(2)), analytics.basisLabel],
    ['Top 3 Holdings Weight (%)', Number(analytics.top3Weight.toFixed(2)), analytics.basisLabel],
    ['Top 5 Holdings Weight (%)', Number(analytics.top5Weight.toFixed(2)), analytics.basisLabel],
  ];

  if (options.includeInsights && analytics.insights.length > 0) {
    summaryRows.push([], ['Portfolio Insights']);
    analytics.insights.forEach((ins, idx) => {
      summaryRows.push([`${idx + 1}.`, ins]);
    });
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(appendFootnote(summaryRows));
  formatSheetColumns(wsSummary, [1], [], 7, 11, sym);
  formatSheetColumns(wsSummary, [1], [], 14, 14, sym);
  formatSheetColumns(wsSummary, [], [1], 12, 13, sym);
  formatSheetColumns(wsSummary, [], [1], 15, 17, sym);
  wsSummary['!cols'] = [{ wch: 32 }, { wch: 24 }, { wch: 44 }];
  wsSummary['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary & Insights');

  // Sheet 2: Holdings
  if (options.includeHoldings) {
    const hRows: Array<Array<string | number | null>> = [
      ['Stock Name', 'NSE Symbol', 'Demat Account', 'Sector', 'Quantity', 'Avg Buy Price', 'Current Price', 'Invested Value', 'Current Value', 'Unrealised P&L', 'Returns (%)', 'Realised P&L', "Today's P&L"],
      ...holdings.map((h) => [
        h.stockName,
        h.symbol,
        h.dematAccount,
        h.sector,
        h.quantity,
        Number(h.avgBuyPrice.toFixed(2)),
        h.currentPrice !== null ? Number(h.currentPrice.toFixed(2)) : null,
        Number(h.investedValue.toFixed(2)),
        h.currentValue !== null ? Number(h.currentValue.toFixed(2)) : null,
        h.unrealisedPnl !== null ? Number(h.unrealisedPnl.toFixed(2)) : null,
        h.unrealisedReturnPct !== null ? Number(h.unrealisedReturnPct.toFixed(2)) : null,
        Number(h.realisedPnl.toFixed(2)),
        h.todayPnl !== null ? Number(h.todayPnl.toFixed(2)) : null,
      ]),
      [
        'TOTAL',
        '',
        '',
        '',
        null,
        null,
        null,
        Number(summary.totalInvestment.toFixed(2)),
        summary.currentPortfolioValue !== null ? Number(summary.currentPortfolioValue.toFixed(2)) : null,
        summary.unrealisedPnl !== null ? Number(summary.unrealisedPnl.toFixed(2)) : null,
        summary.unrealisedReturnPct !== null ? Number(summary.unrealisedReturnPct.toFixed(2)) : null,
        Number(summary.realisedPnl.toFixed(2)),
        summary.todayPnl !== null ? Number(summary.todayPnl.toFixed(2)) : null,
      ],
    ];
    const wsH = XLSX.utils.aoa_to_sheet(appendFootnote(hRows));
    formatSheetColumns(wsH, [5, 6, 7, 8, 9, 11, 12], [10], 1, holdings.length + 1, sym);
    wsH['!cols'] = [
      { wch: 30 }, { wch: 13 }, { wch: 15 }, { wch: 22 }, { wch: 10 }, { wch: 14 },
      { wch: 14 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 14 }, { wch: 14 },
    ];
    wsH['!autofilter'] = { ref: `A1:M${holdings.length + 1}` };
    XLSX.utils.book_append_sheet(wb, wsH, 'Holdings');
  }

  // Sheet 3: Allocations & Account Summary
  if (options.includeAllocations || options.includeAccounts) {
    const aRows: Array<Array<string | number | null>> = [];
    if (options.includeAccounts) {
      aRows.push(
        [`Demat Account Summary (Weight basis: ${analytics.basisLabel})`],
        ['Demat Account', 'Active Holdings', 'Invested Value', 'Current Value', 'Unrealised P&L', 'Return (%)', 'Realised P&L', 'Weight (%)'],
        ...analytics.accountSummaries.map((a) => [
          a.account,
          a.holdingsCount,
          Number(a.invested.toFixed(2)),
          a.current !== null ? Number(a.current.toFixed(2)) : null,
          a.unrealised !== null ? Number(a.unrealised.toFixed(2)) : null,
          a.returnPct !== null ? Number(a.returnPct.toFixed(2)) : null,
          Number(a.realised.toFixed(2)),
          Number(a.sharePct.toFixed(2)),
        ]),
        []
      );
    }

    const sectorStartRow = aRows.length;
    if (options.includeAllocations) {
      aRows.push(
        [`Sector Allocation (Basis: ${analytics.basisLabel})`],
        ['Sector', 'Positions', 'Exposure Value', 'Weight (%)'],
        ...analytics.sectorAllocations.map((s) => [
          s.name,
          s.count,
          Number(s.value.toFixed(2)),
          Number(s.sharePct.toFixed(2)),
        ]),
        [],
        [`Stock Allocation (Basis: ${analytics.basisLabel})`],
        ['NSE Symbol', 'Stock Name', 'Exposure Value', 'Weight (%)'],
        ...analytics.stockAllocations.map((s) => [
          s.name,
          s.stockName,
          Number(s.value.toFixed(2)),
          Number(s.sharePct.toFixed(2)),
        ])
      );
    }

    const wsA = XLSX.utils.aoa_to_sheet(appendFootnote(aRows));
    if (options.includeAccounts) {
      formatSheetColumns(wsA, [2, 3, 4, 6], [5, 7], 2, 1 + analytics.accountSummaries.length, sym);
    }
    if (options.includeAllocations) {
      formatSheetColumns(
        wsA,
        [2],
        [3],
        sectorStartRow + 2,
        sectorStartRow + 1 + analytics.sectorAllocations.length,
        sym
      );
      const stockStart = sectorStartRow + analytics.sectorAllocations.length + 5;
      formatSheetColumns(
        wsA,
        [2],
        [3],
        stockStart,
        stockStart + analytics.stockAllocations.length - 1,
        sym
      );
    }
    wsA['!cols'] = [
      { wch: 24 }, { wch: 28 }, { wch: 16 }, { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 15 }, { wch: 12 },
    ];
    XLSX.utils.book_append_sheet(wb, wsA, 'Allocations & Accounts');
  }

  // Sheet 4: Closed Positions
  if (options.includeClosed && closedPositions.length > 0) {
    const cRows: Array<Array<string | number | null>> = [
      ['Stock Name', 'NSE Symbol', 'Demat Account', 'Sector', 'Total Buy Qty', 'Total Sell Qty', 'Buy Cost', 'Sell Proceeds', 'Realised P&L', 'Return (%)', 'Last Trade Date'],
      ...closedPositions.map((c) => [
        c.stockName,
        c.symbol,
        c.dematAccount,
        c.sector,
        c.totalBuyQty,
        c.totalSellQty,
        Number(c.totalBuyCost.toFixed(2)),
        Number(c.totalSellProceeds.toFixed(2)),
        Number(c.realisedPnl.toFixed(2)),
        c.returnPct !== null ? Number(c.returnPct.toFixed(2)) : null,
        c.lastTransactionDate,
      ]),
    ];
    const wsC = XLSX.utils.aoa_to_sheet(appendFootnote(cRows));
    formatSheetColumns(wsC, [6, 7, 8], [9], 1, closedPositions.length, sym);
    wsC['!cols'] = [
      { wch: 30 }, { wch: 13 }, { wch: 15 }, { wch: 22 }, { wch: 13 }, { wch: 13 },
      { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 15 },
    ];
    XLSX.utils.book_append_sheet(wb, wsC, 'Closed Positions');
  }

  // Sheet 5: Complete Transaction History
  if (options.includeTransactions) {
    const sortedTx = [...transactions].sort((a, b) => {
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      return b.rowNumber - a.rowNumber;
    });
    const tRows: Array<Array<string | number | null>> = [
      ['Date', 'Stock Name', 'NSE Symbol', 'Type', 'Quantity', 'Price', 'Gross Value', 'Charges', 'Net Value', 'Realised P&L', 'Demat Account', 'Order ID', 'Source Tab', 'Row'],
      ...sortedTx.map((tx) => [
        tx.date,
        tx.stockName,
        tx.symbol,
        tx.type,
        tx.quantity,
        Number(tx.price.toFixed(2)),
        Number(tx.grossValue.toFixed(2)),
        Number(tx.charges.toFixed(2)),
        Number(tx.netValue.toFixed(2)),
        tx.type === 'SELL' && tx.realisedPnl !== undefined ? Number(tx.realisedPnl.toFixed(2)) : null,
        tx.dematAccount,
        tx.orderId,
        tx.sheetName,
        tx.rowNumber,
      ]),
    ];
    const wsT = XLSX.utils.aoa_to_sheet(appendFootnote(tRows));
    formatSheetColumns(wsT, [5, 6, 7, 8, 9], [], 1, sortedTx.length, sym);
    wsT['!cols'] = [
      { wch: 12 }, { wch: 28 }, { wch: 13 }, { wch: 7 }, { wch: 10 }, { wch: 13 },
      { wch: 15 }, { wch: 11 }, { wch: 15 }, { wch: 15 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 7 },
    ];
    wsT['!autofilter'] = { ref: `A1:N${sortedTx.length + 1}` };
    XLSX.utils.book_append_sheet(wb, wsT, 'Transactions');
  }

  // Sheet 6: Validation & Audit
  if (options.includeValidation) {
    const vRows: Array<Array<string | number | null>> = [
      ['Audit Check', 'Count', 'Details'],
      ['Unpriced Symbols', validation.unpricedSymbols.length, validation.unpricedSymbols.join(', ') || 'None'],
      ['Flagged Duplicate Rows', validation.duplicateRows.length, validation.duplicateRows.length === 0 ? 'None' : prefs.deduplicateExact ? 'Excluded from totals' : 'Included'],
      ['Unmatched Sell Rows', validation.unmatchedSells.length, validation.unmatchedSells.map((u) => `${u.symbol} (${u.sheetName}#${u.rowNumber})`).join(', ') || 'None'],
      ['Skipped Invalid Rows', validation.skippedRows.length, validation.skippedRows.map((s) => `${s.sheetName}#${s.rowNumber}: ${s.reason}`).join('; ') || 'None'],
    ];

    if (validation.reconciliationRows.length > 0) {
      vRows.push(
        [],
        ['Reconciliation Against Summary Tab'],
        ['Symbol', 'Demat Account', 'Sheet Qty', 'Computed Qty', 'Qty Diff', 'Sheet Value', 'Computed Value'],
        ...validation.reconciliationRows.map((r) => [
          r.symbol,
          r.dematAccount,
          r.sheetQty,
          r.computedQty,
          r.qtyDiff,
          r.sheetValue,
          r.computedValue,
        ])
      );
    }

    const wsV = XLSX.utils.aoa_to_sheet(appendFootnote(vRows));
    if (validation.reconciliationRows.length > 0) {
      formatSheetColumns(wsV, [5, 6], [], 8, 7 + validation.reconciliationRows.length, sym);
    }
    wsV['!cols'] = [{ wch: 28 }, { wch: 16 }, { wch: 48 }, { wch: 15 }, { wch: 12 }, { wch: 16 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsV, 'Validation & Audit');
  }

  const filename = `LedgerView_${safeFileSlug(workbookTitle)}_Report_${dateStamp}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
