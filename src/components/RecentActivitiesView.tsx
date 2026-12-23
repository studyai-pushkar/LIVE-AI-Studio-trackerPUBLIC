import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { ComputedPortfolio, DashboardPreferences } from '../types/portfolio';
import {
  formatCurrency,
  formatDateShort,
  formatPrice,
  formatQuantity,
} from '../utils/formatters';

interface RecentActivitiesViewProps {
  portfolio: ComputedPortfolio;
  prefs: DashboardPreferences;
  onSelectStock: (symbol: string) => void;
}

export function RecentActivitiesView({
  portfolio,
  prefs,
  onSelectStock,
}: RecentActivitiesViewProps) {
  const { transactions, summary } = portfolio;
  const sym = summary.currencySymbol;
  const compact = prefs.compactNumbers;
  const [limit, setLimit] = useState<number>(15);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');

  const recent = useMemo(() => {
    return [...transactions]
      .filter((tx) => typeFilter === 'ALL' || tx.type === typeFilter)
      .sort((a, b) => {
        if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
        return b.rowNumber - a.rowNumber;
      })
      .slice(0, limit);
  }, [transactions, typeFilter, limit]);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
            Latest {limit} transactions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Sorted by most recent execution date first
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg">
            {(['ALL', 'BUY', 'SELL'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                }`}
              >
                {t === 'ALL' ? 'All' : t === 'BUY' ? 'Buy' : 'Sell'}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg">
            {[10, 15, 25].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setLimit(n)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap ${
                  limit === n
                    ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          {recent.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No recent transactions match this filter.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]/60 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Date</th>
                  <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Stock Name</th>
                  <th className="py-3 px-3 text-left font-medium whitespace-nowrap">NSE Ticker</th>
                  <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Action</th>
                  <th className="py-3 px-3 text-right font-medium whitespace-nowrap">Quantity</th>
                  <th className="py-3 px-3 text-right font-medium whitespace-nowrap">Price</th>
                  <th className="py-3 px-3 text-right font-medium whitespace-nowrap">Transaction Value</th>
                  <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Demat Account</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {recent.map((tx) => {
                  const isBuy = tx.type === 'BUY';
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => onSelectStock(tx.symbol)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatDateShort(tx.date)}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#0F172A] dark:text-slate-100 max-w-[220px] truncate">
                        {tx.stockName}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {tx.symbol}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isBuy
                              ? 'text-[#059669] dark:text-emerald-400'
                              : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {isBuy ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          )}
                          {isBuy ? 'Buy' : 'Sell'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatQuantity(tx.quantity)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatPrice(tx.price, sym)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-100 font-medium whitespace-nowrap">
                        {formatCurrency(tx.grossValue, sym, compact)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {tx.dematAccount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
