import { useState } from 'react';
import {
  FileSpreadsheet,
  ExternalLink,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  LogOut,
  Sun,
  Moon,
} from 'lucide-react';
import {
  ComputedPortfolio,
  DashboardPreferences,
  HoldingsFieldKey,
  PriceFieldKey,
  SheetRole,
  SheetTabRawData,
  TabMappingConfig,
  TxFieldKey,
  WorkbookConfig,
} from '../types/portfolio';
import {
  mapHistoryColumns,
  mapHoldingsColumns,
  mapPriceColumns,
  mapTransactionColumns,
} from '../utils/schemaDetector';
import { formatCurrency, formatQuantity, formatSyncTime } from '../utils/formatters';

interface SettingsViewProps {
  tabs: SheetTabRawData[];
  workbookConfig: WorkbookConfig;
  portfolio: ComputedPortfolio;
  prefs: DashboardPreferences;
  lastSyncedAt: string | null;
  userEmail: string | null;
  onUpdatePrefs: (next: DashboardPreferences) => void;
  onUpdateWorkbookConfig: (next: WorkbookConfig) => void;
  onResetAutoDetect: () => void;
  onOpenWorkbookPicker: () => void;
  onSignOut: () => void;
}

const TX_FIELD_LABELS: Array<{ key: TxFieldKey; label: string; required?: boolean }> = [
  { key: 'date', label: 'Date', required: true },
  { key: 'symbol', label: 'NSE Symbol / Ticker', required: true },
  { key: 'stockName', label: 'Stock / Company Name' },
  { key: 'type', label: 'Buy / Sell Type', required: true },
  { key: 'quantity', label: 'Quantity', required: true },
  { key: 'price', label: 'Transaction Price' },
  { key: 'value', label: 'Transaction Value' },
  { key: 'charges', label: 'Charges / Brokerage' },
  { key: 'dematAccount', label: 'Demat Account' },
  { key: 'sector', label: 'Sector' },
  { key: 'orderId', label: 'Order / Trade ID' },
  { key: 'exchange', label: 'Exchange' },
  { key: 'currentPrice', label: 'CMP (optional)' },
  { key: 'prevClose', label: 'Prev Close (optional)' },
  { key: 'dayChange', label: 'Day Change (optional)' },
  { key: 'dayChangePct', label: 'Day Change % (optional)' },
  { key: 'notes', label: 'Notes' },
];

const PRICE_FIELD_LABELS: Array<{ key: PriceFieldKey; label: string }> = [
  { key: 'symbol', label: 'NSE Symbol / Ticker' },
  { key: 'stockName', label: 'Stock / Company Name' },
  { key: 'currentPrice', label: 'Current Market Price (CMP)' },
  { key: 'prevClose', label: 'Previous Close' },
  { key: 'dayChange', label: 'Day Change' },
  { key: 'dayChangePct', label: 'Day Change %' },
  { key: 'sector', label: 'Sector' },
  { key: 'exchange', label: 'Exchange' },
];

const HOLDINGS_FIELD_LABELS: Array<{ key: HoldingsFieldKey; label: string }> = [
  { key: 'symbol', label: 'NSE Symbol / Ticker' },
  { key: 'stockName', label: 'Stock / Company Name' },
  { key: 'quantity', label: 'Quantity' },
  { key: 'avgPrice', label: 'Average Buy Price' },
  { key: 'currentPrice', label: 'Current Market Price' },
  { key: 'prevClose', label: 'Previous Close' },
  { key: 'dayChange', label: 'Day Change' },
  { key: 'dayChangePct', label: 'Day Change %' },
  { key: 'investedValue', label: 'Invested Value' },
  { key: 'currentValue', label: 'Current Value' },
  { key: 'dematAccount', label: 'Demat Account' },
  { key: 'sector', label: 'Sector' },
];

export function SettingsView({
  tabs,
  workbookConfig,
  portfolio,
  prefs,
  lastSyncedAt,
  userEmail,
  onUpdatePrefs,
  onUpdateWorkbookConfig,
  onResetAutoDetect,
  onOpenWorkbookPicker,
  onSignOut,
}: SettingsViewProps) {
  const [expandedTab, setExpandedTab] = useState<string | null>(
    tabs[0]?.meta.title || null
  );
  const { validation, summary } = portfolio;
  const sym = summary.currencySymbol;

  const updateTabMapping = (tabTitle: string, patch: Partial<TabMappingConfig>) => {
    const current = workbookConfig.tabMappings[tabTitle];
    if (!current) return;
    onUpdateWorkbookConfig({
      ...workbookConfig,
      updatedAt: new Date().toISOString(),
      tabMappings: {
        ...workbookConfig.tabMappings,
        [tabTitle]: { ...current, ...patch },
      },
    });
  };

  const handleHeaderRowChange = (tab: SheetTabRawData, newRowIdx: number) => {
    const headers = tab.values[newRowIdx] || [];
    updateTabMapping(tab.meta.title, {
      headerRowIndex: newRowIdx,
      txColumns: mapTransactionColumns(headers),
      priceColumns: mapPriceColumns(headers),
      holdingsColumns: mapHoldingsColumns(headers),
      historyColumns: mapHistoryColumns(headers),
    });
  };

  const sheetUrl = `https://docs.google.com/spreadsheets/d/${workbookConfig.spreadsheetId}/edit`;

  const issueCount =
    validation.unpricedSymbols.length +
    validation.unmatchedSells.length +
    validation.skippedRows.length +
    validation.duplicateRows.length;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Connected Workbook */}
      <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-slate-600 dark:text-slate-400 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                {workbookConfig.spreadsheetTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {tabs.length} tab{tabs.length === 1 ? '' : 's'} detected · Last synced at {formatSyncTime(lastSyncedAt)} · Read-only connection
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Open sheet
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={onOpenWorkbookPicker}
              className="h-9 px-3.5 bg-[#0F172A] dark:bg-slate-100 text-white dark:text-[#0F172A] rounded-lg text-xs font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap"
            >
              Switch workbook
            </button>
          </div>
        </div>
      </section>

      {/* Calculation, Appearance & Sync Preferences */}
      <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
            Appearance, Calculation &amp; Sync Preferences
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Changes apply immediately across the dashboard and exports.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Theme appearance
            </label>
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg">
              <button
                type="button"
                onClick={() => onUpdatePrefs({ ...prefs, theme: 'light' })}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  prefs.theme === 'light'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
              <button
                type="button"
                onClick={() => onUpdatePrefs({ ...prefs, theme: 'dark' })}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  prefs.theme === 'dark'
                    ? 'bg-slate-800 text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Cost-basis methodology
            </label>
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg w-full sm:w-auto">
              {(
                [
                  { id: 'WAC', label: 'Weighted Avg Cost' },
                  { id: 'FIFO', label: 'FIFO' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdatePrefs({ ...prefs, costBasisMethod: opt.id })
                  }
                  className={`flex-1 sm:flex-none px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    prefs.costBasisMethod === opt.id
                      ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              {prefs.costBasisMethod === 'WAC'
                ? 'Remaining holding cost uses quantity-weighted average purchase cost, matching Zerodha Console & Groww.'
                : 'Oldest purchase lots are matched against sales first (First-In, First-Out).'}
            </p>
          </div>

          <div>
            <label htmlFor="auto-refresh-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Automatic refresh interval
            </label>
            <select
              id="auto-refresh-select"
              value={prefs.autoRefreshMinutes}
              onChange={(e) =>
                onUpdatePrefs({
                  ...prefs,
                  autoRefreshMinutes: Number(e.target.value),
                })
              }
              className="h-9 px-3 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-slate-100 w-full sm:w-56"
            >
              <option value={0}>Manual refresh only</option>
              <option value={1}>Every 1 minute</option>
              <option value={5}>Every 5 minutes</option>
              <option value={15}>Every 15 minutes</option>
              <option value={30}>Every 30 minutes</option>
            </select>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              New Buy and Sell rows appear automatically without redeployment.
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.deduplicateExact}
                onChange={(e) =>
                  onUpdatePrefs({ ...prefs, deduplicateExact: e.target.checked })
                }
                className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-[#0F172A] focus:ring-[#1E3A5F]"
              />
              <div>
                <div className="text-xs font-medium text-[#0F172A] dark:text-slate-100">
                  Exclude exact duplicate transactions
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Deduplicates rows matching identical Order ID or trade details.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.compactNumbers}
                onChange={(e) =>
                  onUpdatePrefs({ ...prefs, compactNumbers: e.target.checked })
                }
                className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-[#0F172A] focus:ring-[#1E3A5F]"
              />
              <div>
                <div className="text-xs font-medium text-[#0F172A] dark:text-slate-100">
                  Compact currency notation
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Displays large amounts using compact units (e.g., ₹12.45L, ₹1.20Cr).
                </div>
              </div>
            </label>
          </div>
        </div>
      </section>

      {/* Workbook Inspector & Adaptive Column Mapping */}
      <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              Workbook Schema &amp; Column Mapping
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Inspect every sheet tab and adjust how your actual column headings map to portfolio calculations.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetAutoDetect}
            className="h-8 px-3 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset auto-detect
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {tabs.map((tab) => {
            const mapping = workbookConfig.tabMappings[tab.meta.title];
            if (!mapping) return null;
            const isOpen = expandedTab === tab.meta.title;
            const headers = tab.values[mapping.headerRowIndex] || [];
            const headerOptions = headers.map((h, i) => ({
              index: i,
              label: h?.trim() ? `${h.trim()} (Col ${String.fromCharCode(65 + (i % 26))})` : `Column ${i + 1}`,
            }));
            const sampleRows = tab.values.slice(
              mapping.headerRowIndex + 1,
              mapping.headerRowIndex + 4
            );

            return (
              <div key={tab.meta.title}>
                <button
                  type="button"
                  onClick={() => setExpandedTab(isOpen ? null : tab.meta.title)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0F172A] dark:text-slate-100 truncate">
                        {tab.meta.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {Math.max(0, tab.values.length - mapping.headerRowIndex - 1)} rows · Header row #{mapping.headerRowIndex + 1} · Role: {mapping.role}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400 capitalize shrink-0">
                    {mapping.role === 'ignore' ? 'Ignored' : mapping.role}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-3 bg-slate-50/50 dark:bg-[#0B1120]/50 border-t border-slate-100 dark:border-slate-800 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                          Tab role
                        </label>
                        <select
                          value={mapping.role}
                          onChange={(e) =>
                            updateTabMapping(tab.meta.title, {
                              role: e.target.value as SheetRole,
                            })
                          }
                          className="w-full h-9 px-2.5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-slate-100"
                        >
                          <option value="transactions">Transactions ledger</option>
                          <option value="prices">Market prices / CMP</option>
                          <option value="holdings">Holdings summary (reconcile)</option>
                          <option value="history">Historical prices</option>
                          <option value="ignore">Ignore tab</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                          Header row
                        </label>
                        <select
                          value={mapping.headerRowIndex}
                          onChange={(e) =>
                            handleHeaderRowChange(tab, Number(e.target.value))
                          }
                          className="w-full h-9 px-2.5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-slate-100"
                        >
                          {Array.from(
                            { length: Math.min(tab.values.length || 1, 15) },
                            (_, i) => (
                              <option key={i} value={i}>
                                Row {i + 1}: {(tab.values[i] || []).filter(Boolean).slice(0, 3).join(', ').slice(0, 38) || '(blank)'}
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      {(mapping.role === 'transactions' || mapping.role === 'holdings') && (
                        <div>
                          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                            Default Demat account
                          </label>
                          <input
                            type="text"
                            value={mapping.defaultDematAccount}
                            onChange={(e) =>
                              updateTabMapping(tab.meta.title, {
                                defaultDematAccount: e.target.value,
                              })
                            }
                            placeholder="Primary Demat"
                            className="w-full h-9 px-2.5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-slate-100"
                          />
                        </div>
                      )}
                    </div>

                    {mapping.role === 'transactions' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {TX_FIELD_LABELS.map(({ key, label, required }) => (
                          <div key={key}>
                            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                              {label}
                              {required ? ' *' : ''}
                            </label>
                            <select
                              value={
                                mapping.txColumns[key] !== undefined
                                  ? String(mapping.txColumns[key])
                                  : ''
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                const next = { ...mapping.txColumns };
                                if (val === '') delete next[key];
                                else next[key] = Number(val);
                                updateTabMapping(tab.meta.title, { txColumns: next });
                              }}
                              className="w-full h-8 px-2 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-md text-xs text-[#0F172A] dark:text-slate-100"
                            >
                              <option value="">— Not mapped —</option>
                              {headerOptions.map((opt) => (
                                <option key={opt.index} value={String(opt.index)}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}

                    {mapping.role === 'prices' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {PRICE_FIELD_LABELS.map(({ key, label }) => (
                          <div key={key}>
                            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                              {label}
                            </label>
                            <select
                              value={
                                mapping.priceColumns[key] !== undefined
                                  ? String(mapping.priceColumns[key])
                                  : ''
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                const next = { ...mapping.priceColumns };
                                if (val === '') delete next[key];
                                else next[key] = Number(val);
                                updateTabMapping(tab.meta.title, { priceColumns: next });
                              }}
                              className="w-full h-8 px-2 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-md text-xs text-[#0F172A] dark:text-slate-100"
                            >
                              <option value="">— Not mapped —</option>
                              {headerOptions.map((opt) => (
                                <option key={opt.index} value={String(opt.index)}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}

                    {mapping.role === 'holdings' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {HOLDINGS_FIELD_LABELS.map(({ key, label }) => (
                          <div key={key}>
                            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                              {label}
                            </label>
                            <select
                              value={
                                mapping.holdingsColumns[key] !== undefined
                                  ? String(mapping.holdingsColumns[key])
                                  : ''
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                const next = { ...mapping.holdingsColumns };
                                if (val === '') delete next[key];
                                else next[key] = Number(val);
                                updateTabMapping(tab.meta.title, { holdingsColumns: next });
                              }}
                              className="w-full h-8 px-2 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-md text-xs text-[#0F172A] dark:text-slate-100"
                            >
                              <option value="">— Not mapped —</option>
                              {headerOptions.map((opt) => (
                                <option key={opt.index} value={String(opt.index)}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}

                    {headers.length > 0 && sampleRows.length > 0 && (
                      <div className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-[#131C31] overflow-x-auto">
                        <table className="w-full text-[11px]">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-[#0B1120]/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                              {headers.slice(0, 10).map((h, i) => (
                                <th key={i} className="py-1.5 px-2.5 text-left font-medium whitespace-nowrap">
                                  {h || `Col ${i + 1}`}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono text-slate-600 dark:text-slate-300">
                            {sampleRows.map((row, ri) => (
                              <tr key={ri}>
                                {headers.slice(0, 10).map((_, ci) => (
                                  <td key={ci} className="py-1.5 px-2.5 whitespace-nowrap max-w-[160px] truncate">
                                    {row[ci] || '—'}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Data Validation & Reconciliation Report */}
      <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              Data Validation &amp; Reconciliation
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Audits missing prices, duplicate rows, unmatched sales, and skipped entries from your sheet.
            </p>
          </div>
          {issueCount === 0 ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] dark:text-emerald-400 whitespace-nowrap">
              <CheckCircle2 className="w-4 h-4" />
              All checks passed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-400 whitespace-nowrap">
              <AlertTriangle className="w-4 h-4" />
              {issueCount} item{issueCount === 1 ? '' : 's'} to review
            </span>
          )}
        </div>

        {validation.unpricedSymbols.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 mb-1.5">
              Missing market prices ({validation.unpricedSymbols.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono leading-relaxed">
              {validation.unpricedSymbols.join(', ')}
            </p>
          </div>
        )}

        {validation.duplicateRows.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 mb-2">
              Flagged duplicate rows ({validation.duplicateRows.length}) —{' '}
              {prefs.deduplicateExact ? 'excluded from totals' : 'currently included'}
            </h3>
            <div className="max-h-40 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {validation.duplicateRows.map((d) => (
                <div key={d.id} className="px-3 py-2 flex items-center justify-between gap-2 font-mono">
                  <span className="text-[#0F172A] dark:text-slate-100">
                    {d.date} · {d.type} {formatQuantity(d.quantity)} {d.symbol} @ {d.price}
                  </span>
                  <span className="text-slate-400 shrink-0">
                    {d.sheetName} #{d.rowNumber}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {validation.unmatchedSells.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 mb-2">
              Unmatched sell quantities ({validation.unmatchedSells.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
              Sell quantity exceeded available buy history in the workbook (check for missing opening balance or earlier buy rows).
            </p>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono">
              {validation.unmatchedSells.map((u, idx) => (
                <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2">
                  <span>
                    {u.symbol} ({u.dematAccount}) — {formatQuantity(u.unmatchedQty)} unmatched
                  </span>
                  <span className="text-slate-400">
                    {u.sheetName} #{u.rowNumber}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {validation.skippedRows.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 mb-2">
              Skipped invalid rows ({validation.skippedRows.length})
            </h3>
            <div className="max-h-40 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {validation.skippedRows.map((s, idx) => (
                <div key={idx} className="px-3 py-2 flex items-center justify-between gap-3">
                  <span className="text-slate-700 dark:text-slate-300 truncate">
                    {s.reason} — <span className="font-mono text-slate-400">{s.rawPreview}</span>
                  </span>
                  <span className="font-mono text-slate-400 shrink-0">
                    {s.sheetName} #{s.rowNumber}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {validation.reconciliationRows.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 mb-2">
              Reconciliation against summary tab
            </h3>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#0B1120]/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 px-3 text-left font-medium">Symbol</th>
                    <th className="py-2 px-3 text-right font-medium">Sheet Qty</th>
                    <th className="py-2 px-3 text-right font-medium">Computed Qty</th>
                    <th className="py-2 px-3 text-right font-medium">Qty Diff</th>
                    <th className="py-2 px-3 text-right font-medium">Sheet Value</th>
                    <th className="py-2 px-3 text-right font-medium">Computed Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {validation.reconciliationRows.map((r, i) => {
                    const mismatch = r.qtyDiff !== null && Math.abs(r.qtyDiff) > 1e-4;
                    return (
                      <tr key={i} className={mismatch ? 'bg-amber-50/40 dark:bg-amber-950/25' : ''}>
                        <td className="py-2 px-3 text-[#0F172A] dark:text-slate-100 font-medium">
                          {r.symbol}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                          {r.sheetQty !== null ? formatQuantity(r.sheetQty) : '—'}
                        </td>
                        <td className="py-2 px-3 text-right text-[#0F172A] dark:text-slate-100">
                          {formatQuantity(r.computedQty)}
                        </td>
                        <td
                          className={`py-2 px-3 text-right ${
                            mismatch
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-[#059669] dark:text-emerald-400'
                          }`}
                        >
                          {r.qtyDiff !== null ? formatQuantity(r.qtyDiff) : '—'}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                          {formatCurrency(r.sheetValue, sym)}
                        </td>
                        <td className="py-2 px-3 text-right text-[#0F172A] dark:text-slate-100">
                          {formatCurrency(r.computedValue, sym)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Account Session */}
      <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">Google Account</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Signed in as {userEmail || 'Google user'} · Access token stored in memory only
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="h-9 px-3.5 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </section>
    </div>
  );
}
