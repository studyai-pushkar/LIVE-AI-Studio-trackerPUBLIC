import { useMemo, useState } from 'react';
import { Search, Download, ArrowDownLeft, ArrowUpRight, RotateCcw } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ComputedPortfolio, DashboardPreferences } from '../types/portfolio';
import {
  downloadCsv,
  formatCurrency,
  formatDateShort,
  formatPrice,
  formatQuantity,
} from '../utils/formatters';

interface TransactionHistoryViewProps {
  portfolio: ComputedPortfolio;
  prefs: DashboardPreferences;
  onSelectStock: (symbol: string) => void;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function TransactionHistoryView({
  portfolio,
  prefs,
  onSelectStock,
}: TransactionHistoryViewProps) {
  const { transactions, summary } = portfolio;
  const sym = summary.currencySymbol;
  const compact = prefs.compactNumbers;
  const isDark = prefs.theme === 'dark';

  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [accountFilter, setAccountFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [summaryGranularity, setSummaryGranularity] = useState<'monthly' | 'yearly'>('monthly');

  const uniqueSymbols = useMemo(() => {
    const map = new Map<string, string>();
    for (const tx of transactions) {
      if (!map.has(tx.symbol)) map.set(tx.symbol, tx.stockName);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [transactions]);

  const uniqueAccounts = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) set.add(tx.dematAccount);
    return Array.from(set).sort();
  }, [transactions]);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((tx) => {
        if (stockFilter !== 'all' && tx.symbol !== stockFilter) return false;
        if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
        if (accountFilter !== 'all' && tx.dematAccount !== accountFilter) return false;
        if (dateFrom && tx.date < dateFrom) return false;
        if (dateTo && tx.date > dateTo) return false;
        if (q) {
          const hit =
            tx.stockName.toLowerCase().includes(q) ||
            tx.symbol.toLowerCase().includes(q) ||
            tx.dematAccount.toLowerCase().includes(q) ||
            tx.orderId.toLowerCase().includes(q) ||
            tx.notes.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
        return b.rowNumber - a.rowNumber;
      });
  }, [transactions, search, stockFilter, typeFilter, accountFilter, dateFrom, dateTo]);

  const periodSummary = useMemo(() => {
    const buckets = new Map<
      string,
      { key: string; label: string; buyValue: number; sellValue: number; realisedPnl: number; count: number }
    >();

    for (const tx of filteredTx) {
      if (!tx.date || tx.date === '1970-01-01') continue;
      const year = tx.date.slice(0, 4);
      const monthIdx = Number(tx.date.slice(5, 7)) - 1;
      const key = summaryGranularity === 'yearly' ? year : tx.date.slice(0, 7);
      const label =
        summaryGranularity === 'yearly'
          ? year
          : `${MONTH_LABELS[monthIdx] || ''} ${year.slice(2)}`;

      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { key, label, buyValue: 0, sellValue: 0, realisedPnl: 0, count: 0 };
        buckets.set(key, bucket);
      }

      if (tx.type === 'BUY') {
        bucket.buyValue += tx.netValue;
      } else {
        bucket.sellValue += tx.netValue;
        bucket.realisedPnl += tx.realisedPnl ?? 0;
      }
      bucket.count += 1;
    }

    return Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [filteredTx, summaryGranularity]);

  const totals = useMemo(() => {
    let buy = 0;
    let sell = 0;
    let realised = 0;
    let charges = 0;
    for (const tx of filteredTx) {
      charges += tx.charges;
      if (tx.type === 'BUY') buy += tx.grossValue;
      else {
        sell += tx.grossValue;
        realised += tx.realisedPnl ?? 0;
      }
    }
    return { buy, sell, net: buy - sell, realised, charges };
  }, [filteredTx]);

  const hasFilters =
    search !== '' ||
    stockFilter !== 'all' ||
    typeFilter !== 'ALL' ||
    accountFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  const resetFilters = () => {
    setSearch('');
    setStockFilter('all');
    setTypeFilter('ALL');
    setAccountFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const handleExport = () => {
    downloadCsv(
      'portfolio-transaction-history.csv',
      [
        'Date',
        'Stock Name',
        'Symbol',
        'Type',
        'Quantity',
        'Price',
        'Gross Value',
        'Charges',
        'Net Value',
        'Realised P&L',
        'Demat Account',
        'Order ID',
        'Sheet Tab',
        'Row',
      ],
      filteredTx.map((tx) => [
        tx.date,
        tx.stockName,
        tx.symbol,
        tx.type,
        tx.quantity,
        tx.price.toFixed(2),
        tx.grossValue.toFixed(2),
        tx.charges.toFixed(2),
        tx.netValue.toFixed(2),
        tx.realisedPnl !== undefined ? tx.realisedPnl.toFixed(2) : '',
        tx.dematAccount,
        tx.orderId,
        tx.sheetName,
        tx.rowNumber,
      ])
    );
  };

  const chartData = periodSummary.slice(-18);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stock, ticker, order ID, notes..."
              className="w-full h-9 pl-9 pr-3 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            aria-label="Filter by stock"
            className="h-9 px-3 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-slate-100 max-w-[180px]"
          >
            <option value="all">All stocks</option>
            {uniqueSymbols.map(([s, name]) => (
              <option key={s} value={s}>
                {s} — {name}
              </option>
            ))}
          </select>

          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            aria-label="Filter by Demat account"
            className="h-9 px-3 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-slate-100"
          >
            <option value="all">All Demat accounts</option>
            {uniqueAccounts.map((acc) => (
              <option key={acc} value={acc}>
                {acc}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg">
            {(['ALL', 'BUY', 'SELL'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                }`}
              >
                {t === 'ALL' ? 'All' : t === 'BUY' ? 'Buy' : 'Sell'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <label className="flex items-center gap-1.5">
              <span>From</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-8 px-2 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-md text-xs text-[#0F172A] dark:text-slate-100 font-mono"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>To</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-8 px-2 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-md text-xs text-[#0F172A] dark:text-slate-100 font-mono"
              />
            </label>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="h-8 px-3 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Buy Volume</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
            {formatCurrency(totals.buy, sym, compact)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {filteredTx.filter((t) => t.type === 'BUY').length} buy trades
          </div>
        </div>
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Sell Volume</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
            {formatCurrency(totals.sell, sym, compact)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {filteredTx.filter((t) => t.type === 'SELL').length} sell trades
          </div>
        </div>
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Net Capital Deployed</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
            {formatCurrency(totals.net, sym, compact, true)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Buy minus Sell value
          </div>
        </div>
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Realised P&amp;L (Filtered)</div>
          <div
            className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
              totals.realised >= 0
                ? 'text-[#059669] dark:text-emerald-400'
                : 'text-[#DC2626] dark:text-red-400'
            }`}
          >
            {formatCurrency(totals.realised, sym, compact, true)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {totals.charges > 0 ? `Charges: ${formatCurrency(totals.charges, sym, compact)}` : `${filteredTx.length} total trades`}
          </div>
        </div>
      </div>

      {periodSummary.length > 0 && (
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                Activity Summary
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {summaryGranularity === 'monthly'
                  ? 'Monthly buy and sell turnover'
                  : 'Yearly buy and sell turnover'}
              </p>
            </div>
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg">
              {(['monthly', 'yearly'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSummaryGranularity(g)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors capitalize ${
                    summaryGranularity === g
                      ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1E293B' : '#E2E8F0'}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{
                    fontSize: 11,
                    fill: isDark ? '#94A3B8' : '#64748B',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={{ stroke: isDark ? '#334155' : '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{
                    fontSize: 11,
                    fill: isDark ? '#94A3B8' : '#64748B',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(Number(v), sym, true)}
                  width={68}
                />
                <Tooltip
                  formatter={(value: any, name: any) => [
                    formatCurrency(Number(value), sym, compact),
                    name,
                  ]}
                  contentStyle={{
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    color: isDark ? '#F1F5F9' : '#0F172A',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  cursor={{ fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.04)' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="buyValue"
                  name="Buy Volume"
                  fill={isDark ? '#E2E8F0' : '#0F172A'}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="sellValue"
                  name="Sell Volume"
                  fill={isDark ? '#475569' : '#94A3B8'}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-[#0F172A] dark:text-slate-100 text-sm">
            Complete Transaction Ledger
          </span>
          <span className="font-mono tabular-nums">
            {filteredTx.length} record{filteredTx.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="overflow-x-auto">
          {filteredTx.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No transactions match your filter criteria.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]/60 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Date</th>
                  <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Stock</th>
                  <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Action</th>
                  <th className="py-3 px-3 text-right font-medium whitespace-nowrap">Qty</th>
                  <th className="py-3 px-3 text-right font-medium whitespace-nowrap">Price</th>
                  <th className="py-3 px-3 text-right font-medium whitespace-nowrap">Value</th>
                  <th className="py-3 px-3 text-right font-medium whitespace-nowrap">Realised P&amp;L</th>
                  <th className="py-3 px-3 text-left font-medium whitespace-nowrap">Demat Account</th>
                  <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredTx.map((tx) => {
                  const isBuy = tx.type === 'BUY';
                  const hasRealised = !isBuy && tx.realisedPnl !== undefined;
                  const isRealisedPos = (tx.realisedPnl ?? 0) >= 0;
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => onSelectStock(tx.symbol)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatDateShort(tx.date)}
                      </td>
                      <td className="py-2.5 px-3 max-w-[200px]">
                        <div className="font-medium text-[#0F172A] dark:text-slate-100 truncate">
                          {tx.stockName}
                        </div>
                        <div className="text-xs font-mono text-slate-400 dark:text-slate-500">
                          {tx.symbol}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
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
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatQuantity(tx.quantity)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatPrice(tx.price, sym)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(tx.grossValue, sym, compact)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          !hasRealised
                            ? 'text-slate-300 dark:text-slate-600'
                            : isRealisedPos
                            ? 'text-[#059669] dark:text-emerald-400'
                            : 'text-[#DC2626] dark:text-red-400'
                        }`}
                      >
                        {hasRealised
                          ? formatCurrency(tx.realisedPnl, sym, compact, true)
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {tx.dematAccount}
                      </td>
                      <td className="py-2.5 px-4 text-right text-xs text-slate-400 dark:text-slate-500 font-mono whitespace-nowrap">
                        {tx.sheetName} #{tx.rowNumber}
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
