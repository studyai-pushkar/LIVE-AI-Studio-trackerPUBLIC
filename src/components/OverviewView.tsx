import { ArrowUpRight, ArrowDownRight, AlertTriangle, ChevronRight } from 'lucide-react';
import { ComputedPortfolio, DashboardPreferences, NavSection } from '../types/portfolio';
import {
  formatCurrency,
  formatDateShort,
  formatPercent,
  formatPrice,
  formatQuantity,
} from '../utils/formatters';
import { AllocationDonut, AllocationSlice } from './AllocationDonut';

interface OverviewViewProps {
  portfolio: ComputedPortfolio;
  prefs: DashboardPreferences;
  onSelectStock: (symbol: string) => void;
  onNavigate: (section: NavSection) => void;
}

function buildSlices(
  items: Array<{ name: string; value: number }>,
  maxSlices = 6
): AllocationSlice[] {
  const positive = items.filter((i) => i.value > 0);
  const total = positive.reduce((s, i) => s + i.value, 0);
  if (total <= 0) return [];

  const sorted = positive.sort((a, b) => b.value - a.value);
  const top = sorted.slice(0, maxSlices);
  const rest = sorted.slice(maxSlices);

  const slices: AllocationSlice[] = top.map((item) => ({
    name: item.name,
    value: item.value,
    percent: (item.value / total) * 100,
  }));

  if (rest.length > 0) {
    const restVal = rest.reduce((s, i) => s + i.value, 0);
    slices.push({
      name: 'Others',
      value: restVal,
      percent: (restVal / total) * 100,
    });
  }

  return slices;
}

export function OverviewView({
  portfolio,
  prefs,
  onSelectStock,
  onNavigate,
}: OverviewViewProps) {
  const { summary, groupedHoldings, holdings, transactions, validation, methodUsed } =
    portfolio;
  const sym = summary.currencySymbol;
  const compact = prefs.compactNumbers;
  const isDark = prefs.theme === 'dark';

  const useCurrentValue = summary.currentPortfolioValue !== null && summary.currentPortfolioValue > 0;
  const basisLabel = useCurrentValue ? 'By current value' : 'By invested cost (prices unavailable)';

  const stockSlices = buildSlices(
    groupedHoldings.map((h) => ({
      name: h.symbol,
      value: useCurrentValue ? h.currentValue ?? 0 : h.investedValue,
    }))
  );

  const accountTotals = new Map<string, number>();
  for (const h of holdings) {
    const v = useCurrentValue ? h.currentValue ?? 0 : h.investedValue;
    accountTotals.set(h.dematAccount, (accountTotals.get(h.dematAccount) || 0) + v);
  }
  const accountSlices = buildSlices(
    Array.from(accountTotals.entries()).map(([name, value]) => ({ name, value }))
  );

  const sectorTotals = new Map<string, number>();
  for (const h of holdings) {
    const v = useCurrentValue ? h.currentValue ?? 0 : h.investedValue;
    sectorTotals.set(h.sector, (sectorTotals.get(h.sector) || 0) + v);
  }
  const sectorSlices = buildSlices(
    Array.from(sectorTotals.entries()).map(([name, value]) => ({ name, value }))
  );

  const topHoldings = groupedHoldings.slice(0, 6);
  const recentTx = [...transactions]
    .sort((a, b) => {
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      return b.rowNumber - a.rowNumber;
    })
    .slice(0, 6);

  const hasAlerts =
    validation.unpricedSymbols.length > 0 ||
    validation.unmatchedSells.length > 0 ||
    validation.duplicateRows.length > 0 ||
    validation.skippedRows.length > 0;

  return (
    <div className="space-y-6">
      {hasAlerts && (
        <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-start sm:items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              {[
                validation.unpricedSymbols.length > 0 &&
                  `${validation.unpricedSymbols.length} unpriced symbol${validation.unpricedSymbols.length > 1 ? 's' : ''}`,
                validation.duplicateRows.length > 0 &&
                  `${validation.duplicateRows.length} duplicate row${validation.duplicateRows.length > 1 ? 's' : ''} ${prefs.deduplicateExact ? 'excluded' : 'included'}`,
                validation.unmatchedSells.length > 0 &&
                  `${validation.unmatchedSells.length} unmatched sell${validation.unmatchedSells.length > 1 ? 's' : ''}`,
                validation.skippedRows.length > 0 &&
                  `${validation.skippedRows.length} skipped row${validation.skippedRows.length > 1 ? 's' : ''}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-xs font-semibold text-amber-900 dark:text-amber-200 hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Inspect in Settings
          </button>
        </div>
      )}

      {/* Top 5 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Investment</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight text-[#0F172A] dark:text-slate-100">
            {formatCurrency(summary.totalInvestment, sym, compact)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.totalHoldingsCount} active position{summary.totalHoldingsCount === 1 ? '' : 's'} · {methodUsed}
          </div>
        </div>

        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Current Portfolio Value</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight text-[#0F172A] dark:text-slate-100">
            {summary.currentPortfolioValue !== null
              ? formatCurrency(summary.currentPortfolioValue, sym, compact)
              : 'Unavailable'}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.pricedHoldingsCount} of {summary.totalHoldingsCount} holdings priced
          </div>
        </div>

        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Profit / Loss</div>
          <div
            className={`mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight flex items-center gap-1 ${
              summary.totalPnl === null
                ? 'text-[#0F172A] dark:text-slate-100'
                : summary.totalPnl >= 0
                ? 'text-[#059669] dark:text-emerald-400'
                : 'text-[#DC2626] dark:text-red-400'
            }`}
          >
            {summary.totalPnl !== null ? (
              <>
                {summary.totalPnl >= 0 ? (
                  <ArrowUpRight className="w-5 h-5 shrink-0" />
                ) : (
                  <ArrowDownRight className="w-5 h-5 shrink-0" />
                )}
                <span>{formatCurrency(summary.totalPnl, sym, compact, true)}</span>
              </>
            ) : (
              <span>Unavailable</span>
            )}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
            {summary.unrealisedPnl !== null
              ? `U: ${formatCurrency(summary.unrealisedPnl, sym, true, true)} · R: ${formatCurrency(summary.realisedPnl, sym, true, true)}`
              : `Realised: ${formatCurrency(summary.realisedPnl, sym, true, true)}`}
          </div>
        </div>

        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Overall Returns (%)</div>
          <div
            className={`mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight flex items-center gap-1 ${
              summary.unrealisedReturnPct === null
                ? 'text-[#0F172A] dark:text-slate-100'
                : summary.unrealisedReturnPct >= 0
                ? 'text-[#059669] dark:text-emerald-400'
                : 'text-[#DC2626] dark:text-red-400'
            }`}
          >
            {summary.unrealisedReturnPct !== null ? (
              <span>{formatPercent(summary.unrealisedReturnPct, true)}</span>
            ) : (
              <span>—</span>
            )}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.totalReturnPct !== null
              ? `Incl. realised: ${formatPercent(summary.totalReturnPct, true)}`
              : 'Unrealised on priced cost'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Today&apos;s Profit / Loss</div>
          <div
            className={`mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight flex items-center gap-1 ${
              summary.todayPnl === null
                ? 'text-slate-400 dark:text-slate-500'
                : summary.todayPnl >= 0
                ? 'text-[#059669] dark:text-emerald-400'
                : 'text-[#DC2626] dark:text-red-400'
            }`}
          >
            {summary.todayPnl !== null ? (
              <>
                {summary.todayPnl >= 0 ? (
                  <ArrowUpRight className="w-5 h-5 shrink-0" />
                ) : (
                  <ArrowDownRight className="w-5 h-5 shrink-0" />
                )}
                <span>{formatCurrency(summary.todayPnl, sym, compact, true)}</span>
              </>
            ) : (
              <span>Unavailable</span>
            )}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.todayPnlPct !== null
              ? `${formatPercent(summary.todayPnlPct, true)} · ${summary.todayPricedCount}/${summary.totalHoldingsCount} stocks`
              : 'Needs Prev Close or Day Change'}
          </div>
        </div>
      </section>

      {/* Portfolio Allocation Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <AllocationDonut
          title="Allocation by Stock"
          subtitle={basisLabel}
          data={stockSlices}
          currencySymbol={sym}
          compact={compact}
          isDark={isDark}
          onSliceClick={onSelectStock}
        />
        <AllocationDonut
          title="Allocation by Demat Account"
          subtitle={basisLabel}
          data={accountSlices}
          currencySymbol={sym}
          compact={compact}
          isDark={isDark}
        />
        <AllocationDonut
          title="Sector Allocation"
          subtitle={basisLabel}
          data={sectorSlices}
          currencySymbol={sym}
          compact={compact}
          isDark={isDark}
        />
      </section>

      {/* Holdings & Recent Activities Preview */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">Top Holdings</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Consolidated across Demat accounts
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('holdings')}
              className="text-xs font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline flex items-center gap-0.5 whitespace-nowrap"
            >
              View all ({groupedHoldings.length})
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            {topHoldings.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No active holdings found in the connected workbook.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5 text-left font-medium">Stock</th>
                    <th className="py-2.5 px-3 text-right font-medium">Qty</th>
                    <th className="py-2.5 px-3 text-right font-medium">CMP</th>
                    <th className="py-2.5 px-3 text-right font-medium">Current</th>
                    <th className="py-2.5 px-5 text-right font-medium">Unrealised P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {topHoldings.map((h) => {
                    const isPos = (h.unrealisedPnl ?? 0) >= 0;
                    return (
                      <tr
                        key={h.symbol}
                        onClick={() => onSelectStock(h.symbol)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-5">
                          <div className="font-medium text-[#0F172A] dark:text-slate-100 truncate max-w-[190px]">
                            {h.stockName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {h.symbol}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatQuantity(h.quantity)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {h.currentPrice !== null ? (
                            formatPrice(h.currentPrice, sym)
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400 text-xs font-sans">Missing</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                          {formatCurrency(h.currentValue, sym, compact)}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums">
                          {h.unrealisedPnl !== null ? (
                            <div>
                              <div className={isPos ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'}>
                                {formatCurrency(h.unrealisedPnl, sym, compact, true)}
                              </div>
                              <div
                                className={`text-xs ${
                                  isPos ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'
                                }`}
                              >
                                {formatPercent(h.unrealisedReturnPct, true)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="xl:col-span-5 bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">Recent Activities</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Latest recorded trades</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('recent')}
              className="text-xs font-medium text-[#1E3A5F] dark:text-sky-400 hover:underline flex items-center gap-0.5 whitespace-nowrap"
            >
              View all
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1">
            {recentTx.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No transactions found.
              </div>
            ) : (
              recentTx.map((tx) => {
                const isBuy = tx.type === 'BUY';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onSelectStock(tx.symbol)}
                    className="w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span
                          className={`text-xs font-semibold font-mono ${
                            isBuy ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {tx.type}
                        </span>
                        <span className="font-medium text-[#0F172A] dark:text-slate-100 truncate">
                          {tx.stockName}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                        {formatDateShort(tx.date)} · {tx.symbol} · {tx.dematAccount}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-sm text-[#0F172A] dark:text-slate-100">
                        {formatCurrency(tx.grossValue, sym, compact)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {formatQuantity(tx.quantity)} @ {formatPrice(tx.price, sym)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
