import { useMemo, useState } from 'react';
import { FileText, FileSpreadsheet, CheckCircle2 } from 'lucide-react';
import { ComputedPortfolio, DashboardPreferences } from '../types/portfolio';
import {
  computeAnalyticsBundle,
  DEFAULT_REPORT_OPTIONS,
  EDUCATIONAL_DISCLAIMER,
  exportPortfolioPdf,
  exportPortfolioXlsx,
  ReportOptions,
} from '../utils/reportGenerator';
import {
  formatCurrency,
  formatPercent,
  formatPrice,
  formatQuantity,
  formatSyncTime,
} from '../utils/formatters';

interface ReportsViewProps {
  portfolio: ComputedPortfolio;
  prefs: DashboardPreferences;
  workbookTitle: string;
  lastSyncedAt: string | null;
}

const OPTION_LABELS: Array<{ key: keyof ReportOptions; label: string; hint: string }> = [
  { key: 'includeInsights', label: 'Key Insights', hint: 'Concentration, hit rate, contributors' },
  { key: 'includeAccounts', label: 'Demat Accounts', hint: 'Per-broker performance summary' },
  { key: 'includeAllocations', label: 'Allocations & Gainers', hint: 'Sector mix, top gainers & losers' },
  { key: 'includeHoldings', label: 'Active Holdings', hint: 'Full open position ledger' },
  { key: 'includeClosed', label: 'Closed Positions', hint: 'Exited trades & realised P&L' },
  { key: 'includeTransactions', label: 'Transaction History', hint: 'Chronological Buy / Sell log' },
  { key: 'includeValidation', label: 'Validation & Audit', hint: 'Missing prices, dupes & reconcile' },
];

export function ReportsView({
  portfolio,
  prefs,
  workbookTitle,
  lastSyncedAt,
}: ReportsViewProps) {
  const [options, setOptions] = useState<ReportOptions>(DEFAULT_REPORT_OPTIONS);
  const [lastExport, setLastExport] = useState<{ format: 'PDF' | 'XLSX'; filename: string } | null>(null);
  const [isExporting, setIsExporting] = useState<'PDF' | 'XLSX' | null>(null);

  const analytics = useMemo(() => computeAnalyticsBundle(portfolio), [portfolio]);
  const { summary, holdings, closedPositions, transactions } = portfolio;
  const sym = summary.currencySymbol;
  const compact = prefs.compactNumbers;

  const toggleOption = (key: keyof ReportOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExportPdf = () => {
    setIsExporting('PDF');
    try {
      const filename = exportPortfolioPdf(
        portfolio,
        prefs,
        workbookTitle,
        lastSyncedAt,
        options
      );
      setLastExport({ format: 'PDF', filename });
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportXlsx = () => {
    setIsExporting('XLSX');
    try {
      const filename = exportPortfolioXlsx(
        portfolio,
        prefs,
        workbookTitle,
        lastSyncedAt,
        options
      );
      setLastExport({ format: 'XLSX', filename });
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Export Control Header */}
      <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
              Portfolio Report Generator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Export formatted insights, analytics, holdings, and audit summaries from{' '}
              <span className="font-medium text-[#0F172A] dark:text-slate-200">
                {workbookTitle}
              </span>{' '}
              in PDF or multi-sheet Excel (.xlsx) format.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExporting !== null}
              className="h-10 px-4 bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] text-xs font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <FileText className="w-4 h-4" />
              {isExporting === 'PDF' ? 'Generating PDF...' : 'Download PDF Report'}
            </button>

            <button
              type="button"
              onClick={handleExportXlsx}
              disabled={isExporting !== null}
              className="h-10 px-4 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-100 text-xs font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
              {isExporting === 'XLSX' ? 'Generating XLSX...' : 'Download Excel (.xlsx)'}
            </button>
          </div>
        </div>

        {/* Section Checkboxes */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-3">
            Sections included in export
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {OPTION_LABELS.map((item) => (
              <label
                key={item.key}
                className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
              >
                <input
                  type="checkbox"
                  checked={options[item.key]}
                  onChange={() => toggleOption(item.key)}
                  className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-[#0F172A] focus:ring-[#1E3A5F]"
                />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#0F172A] dark:text-slate-100">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.hint}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {lastExport && (
          <div
            role="status"
            className="flex items-center gap-2 text-xs text-[#059669] dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 rounded-lg px-3.5 py-2.5"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Exported {lastExport.format}:{' '}
              <span className="font-mono">{lastExport.filename}</span>
            </span>
          </div>
        )}
      </section>

      {/* Live Executive Report Preview */}
      <article className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {/* Preview Dark Banner */}
        <div className="bg-[#0F172A] dark:bg-[#070C17] text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs text-slate-400 font-medium">Live Report Preview</div>
            <h3 className="text-lg font-semibold mt-0.5">Investment Portfolio Report</h3>
            <div className="text-xs text-slate-300 mt-1 tabular-nums">
              {workbookTitle} · Cost basis: {prefs.costBasisMethod === 'WAC' ? 'Weighted Avg Cost' : 'FIFO'} · Synced {formatSyncTime(lastSyncedAt)}
            </div>
          </div>
          <div className="text-xs font-mono text-slate-400">
            {summary.totalHoldingsCount} open · {closedPositions.length} closed · {transactions.length} trades
          </div>
        </div>

        <div className="p-6 space-y-7">
          {/* KPI Snapshot */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Investment</div>
              <div className="text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100 mt-1">
                {formatCurrency(summary.totalInvestment, sym, compact)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Current Value</div>
              <div className="text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100 mt-1">
                {summary.currentPortfolioValue !== null
                  ? formatCurrency(summary.currentPortfolioValue, sym, compact)
                  : 'Unavailable'}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Total P&amp;L</div>
              <div
                className={`text-base font-semibold font-mono tabular-nums mt-1 ${
                  summary.totalPnl === null
                    ? 'text-slate-400'
                    : summary.totalPnl >= 0
                    ? 'text-[#059669] dark:text-emerald-400'
                    : 'text-[#DC2626] dark:text-red-400'
                }`}
              >
                {summary.totalPnl !== null
                  ? formatCurrency(summary.totalPnl, sym, compact, true)
                  : 'Unavailable'}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Overall Returns</div>
              <div
                className={`text-base font-semibold font-mono tabular-nums mt-1 ${
                  summary.unrealisedReturnPct === null
                    ? 'text-slate-400'
                    : summary.unrealisedReturnPct >= 0
                    ? 'text-[#059669] dark:text-emerald-400'
                    : 'text-[#DC2626] dark:text-red-400'
                }`}
              >
                {formatPercent(summary.unrealisedReturnPct, true)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Realised P&amp;L</div>
              <div
                className={`text-base font-semibold font-mono tabular-nums mt-1 ${
                  summary.realisedPnl >= 0
                    ? 'text-[#059669] dark:text-emerald-400'
                    : 'text-[#DC2626] dark:text-red-400'
                }`}
              >
                {formatCurrency(summary.realisedPnl, sym, compact, true)}
              </div>
            </div>
          </div>

          {/* Key Insights */}
          {options.includeInsights && analytics.insights.length > 0 && (
            <section>
              <h4 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100 pb-2 border-b border-slate-200 dark:border-slate-800">
                Key Portfolio Insights
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {analytics.insights.map((line, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="text-slate-400 font-mono text-xs mt-0.5 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Demat Account Summary */}
          {options.includeAccounts && analytics.accountSummaries.length > 0 && (
            <section>
              <h4 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100 pb-2 border-b border-slate-200 dark:border-slate-800">
                Demat Account Performance
              </h4>
              <div className="overflow-x-auto mt-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 text-left font-medium">Account</th>
                      <th className="py-2 px-2 text-right font-medium">Positions</th>
                      <th className="py-2 px-2 text-right font-medium">Invested</th>
                      <th className="py-2 px-2 text-right font-medium">Current</th>
                      <th className="py-2 px-2 text-right font-medium">Unrealised</th>
                      <th className="py-2 px-2 text-right font-medium">Realised</th>
                      <th className="py-2 pl-2 text-right font-medium">Weight</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                    {analytics.accountSummaries.map((a) => (
                      <tr key={a.account}>
                        <td className="py-2 pr-3 font-sans font-medium text-[#0F172A] dark:text-slate-100">
                          {a.account}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-400">
                          {a.holdingsCount}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-700 dark:text-slate-300">
                          {formatCurrency(a.invested, sym, compact)}
                        </td>
                        <td className="py-2 px-2 text-right text-[#0F172A] dark:text-slate-100">
                          {formatCurrency(a.current, sym, compact)}
                        </td>
                        <td
                          className={`py-2 px-2 text-right ${
                            a.unrealised === null
                              ? 'text-slate-400'
                              : a.unrealised >= 0
                              ? 'text-[#059669] dark:text-emerald-400'
                              : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {a.unrealised !== null
                            ? formatCurrency(a.unrealised, sym, compact, true)
                            : '—'}
                        </td>
                        <td
                          className={`py-2 px-2 text-right ${
                            a.realised >= 0
                              ? 'text-[#059669] dark:text-emerald-400'
                              : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {formatCurrency(a.realised, sym, compact, true)}
                        </td>
                        <td className="py-2 pl-2 text-right text-slate-600 dark:text-slate-400">
                          {formatPercent(a.sharePct, false)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Sector Allocation preview */}
          {options.includeAllocations && analytics.sectorAllocations.length > 0 && (
            <section>
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <h4 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                  Sector Allocation &amp; Concentration
                </h4>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Top 1: {analytics.top1Weight.toFixed(1)}% · Top 3: {analytics.top3Weight.toFixed(1)}% · Top 5: {analytics.top5Weight.toFixed(1)}%
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2.5 mt-3 text-xs">
                {analytics.sectorAllocations.map((s) => (
                  <div key={s.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-700 dark:text-slate-300 truncate">
                        {s.name}
                      </span>
                      <span className="font-mono tabular-nums text-[#0F172A] dark:text-slate-100 shrink-0">
                        {formatPercent(s.sharePct, false)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1E3A5F] dark:bg-sky-400 rounded-full"
                        style={{ width: `${Math.min(100, s.sharePct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Holdings preview */}
          {options.includeHoldings && holdings.length > 0 && (
            <section>
              <h4 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100 pb-2 border-b border-slate-200 dark:border-slate-800">
                Holdings Snapshot ({holdings.length})
              </h4>
              <div className="overflow-x-auto mt-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 text-left font-medium">Stock</th>
                      <th className="py-2 px-2 text-left font-medium">Account</th>
                      <th className="py-2 px-2 text-right font-medium">Qty</th>
                      <th className="py-2 px-2 text-right font-medium">Avg Buy</th>
                      <th className="py-2 px-2 text-right font-medium">CMP</th>
                      <th className="py-2 px-2 text-right font-medium">Current</th>
                      <th className="py-2 pl-2 text-right font-medium">Unrealised P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                    {holdings.slice(0, 12).map((h) => (
                      <tr key={h.key}>
                        <td className="py-2 pr-3 font-sans">
                          <span className="font-medium text-[#0F172A] dark:text-slate-100">
                            {h.symbol}
                          </span>
                          <span className="text-slate-400 ml-1.5 hidden sm:inline">
                            {h.stockName}
                          </span>
                        </td>
                        <td className="py-2 px-2 font-sans text-slate-600 dark:text-slate-400">
                          {h.dematAccount}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-700 dark:text-slate-300">
                          {formatQuantity(h.quantity)}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-700 dark:text-slate-300">
                          {formatPrice(h.avgBuyPrice, sym)}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-700 dark:text-slate-300">
                          {h.currentPrice !== null ? formatPrice(h.currentPrice, sym) : 'Unavailable'}
                        </td>
                        <td className="py-2 px-2 text-right text-[#0F172A] dark:text-slate-100">
                          {formatCurrency(h.currentValue, sym, compact)}
                        </td>
                        <td
                          className={`py-2 pl-2 text-right ${
                            h.unrealisedPnl === null
                              ? 'text-slate-400'
                              : h.unrealisedPnl >= 0
                              ? 'text-[#059669] dark:text-emerald-400'
                              : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {h.unrealisedPnl !== null
                            ? `${formatCurrency(h.unrealisedPnl, sym, compact, true)} (${formatPercent(h.unrealisedReturnPct, true)})`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {holdings.length > 12 && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                    Showing first 12 of {holdings.length} holdings in preview. All {holdings.length} positions are included in the PDF and Excel exports.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Mandatory Educational Footnote */}
          <footer className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs italic text-slate-500 dark:text-slate-400 leading-relaxed">
              {EDUCATIONAL_DISCLAIMER}
            </p>
          </footer>
        </div>
      </article>
    </div>
  );
}
