import { useEffect, useMemo } from 'react';
import { X, ArrowDownLeft, ArrowUpRight, AlertTriangle } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from 'recharts';
import { ComputedPortfolio, DashboardPreferences } from '../types/portfolio';
import {
  formatCurrency,
  formatDateShort,
  formatPercent,
  formatPrice,
  formatQuantity,
} from '../utils/formatters';

interface StockDetailDrawerProps {
  symbol: string | null;
  portfolio: ComputedPortfolio;
  prefs: DashboardPreferences;
  onClose: () => void;
}

export function StockDetailDrawer({
  symbol,
  portfolio,
  prefs,
  onClose,
}: StockDetailDrawerProps) {
  const sym = portfolio.summary.currencySymbol;
  const compact = prefs.compactNumbers;
  const isDark = prefs.theme === 'dark';

  useEffect(() => {
    if (!symbol) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [symbol, onClose]);

  const details = useMemo(() => {
    if (!symbol) return null;

    const grouped = portfolio.groupedHoldings.find((h) => h.symbol === symbol) || null;
    const accountRows = portfolio.holdings.filter((h) => h.symbol === symbol);
    const closedRows = portfolio.closedPositions.filter((c) => c.symbol === symbol);
    const stockTx = portfolio.transactions
      .filter((t) => t.symbol === symbol)
      .sort((a, b) => {
        if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
        if (a.type !== b.type) return a.type === 'BUY' ? -1 : 1;
        return a.rowNumber - b.rowNumber;
      });

    const quote = portfolio.priceMap[symbol] || null;
    const historySeries = portfolio.historyMap[symbol] || [];

    const totalRealised =
      accountRows.reduce((s, r) => s + r.realisedPnl, 0) +
      closedRows.reduce((s, r) => s + r.realisedPnl, 0);

    const stockName =
      grouped?.stockName ||
      closedRows[0]?.stockName ||
      quote?.stockName ||
      stockTx[0]?.stockName ||
      symbol;
    const sector =
      grouped?.sector || closedRows[0]?.sector || quote?.sector || 'Unclassified';

    const tradeTimeline = stockTx.map((tx) => ({
      date: formatDateShort(tx.date),
      avgCost: tx.avgCostAfter ?? tx.price,
      tradePrice: tx.price,
      qtyAfter: tx.qtyAfter ?? 0,
      type: tx.type,
    }));

    return {
      grouped,
      accountRows,
      closedRows,
      stockTxDesc: [...stockTx].reverse(),
      quote,
      historySeries,
      tradeTimeline,
      totalRealised,
      stockName,
      sector,
    };
  }, [symbol, portfolio]);

  if (!symbol || !details) return null;

  const {
    grouped,
    accountRows,
    stockTxDesc,
    historySeries,
    tradeTimeline,
    totalRealised,
    stockName,
    sector,
  } = details;

  const totalPnl =
    grouped && grouped.unrealisedPnl !== null
      ? grouped.unrealisedPnl + totalRealised
      : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${stockName} details`}
        className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#0F172A] h-full border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#0F172A] dark:text-slate-100 truncate">
              {stockName}
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
              {symbol} · {grouped?.exchange || 'NSE'} · {sector}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stock details"
            className="p-1.5 text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {grouped && grouped.currentPrice === null && (
            <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-lg px-4 py-2.5 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <span>
                Current market price unavailable for {symbol}. Add it to your price reference tab to compute live valuation and unrealised P&amp;L.
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] rounded-lg p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Quantity Held</div>
              <div className="mt-1 text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                {grouped ? formatQuantity(grouped.quantity) : '0 (Exited)'}
              </div>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] rounded-lg p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Avg Buy Price</div>
              <div className="mt-1 text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                {grouped ? formatPrice(grouped.avgBuyPrice, sym) : '—'}
              </div>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] rounded-lg p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Current Price</div>
              <div className="mt-1 text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                {grouped?.currentPrice !== null && grouped?.currentPrice !== undefined
                  ? formatPrice(grouped.currentPrice, sym)
                  : details.quote?.currentPrice !== null &&
                    details.quote?.currentPrice !== undefined
                  ? formatPrice(details.quote.currentPrice, sym)
                  : 'Unavailable'}
              </div>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] rounded-lg p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Investment</div>
              <div className="mt-1 text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                {grouped ? formatCurrency(grouped.investedValue, sym, compact) : formatCurrency(0, sym)}
              </div>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] rounded-lg p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Current Value</div>
              <div className="mt-1 text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                {grouped ? formatCurrency(grouped.currentValue, sym, compact) : '—'}
              </div>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] rounded-lg p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Unrealised P&amp;L</div>
              <div
                className={`mt-1 text-base font-semibold font-mono tabular-nums ${
                  !grouped || grouped.unrealisedPnl === null
                    ? 'text-slate-400 dark:text-slate-500'
                    : grouped.unrealisedPnl >= 0
                    ? 'text-[#059669] dark:text-emerald-400'
                    : 'text-[#DC2626] dark:text-red-400'
                }`}
              >
                {grouped && grouped.unrealisedPnl !== null
                  ? formatCurrency(grouped.unrealisedPnl, sym, compact, true)
                  : '—'}
              </div>
              {grouped?.unrealisedReturnPct !== null &&
                grouped?.unrealisedReturnPct !== undefined && (
                  <div
                    className={`text-xs font-mono tabular-nums ${
                      grouped.unrealisedReturnPct >= 0
                        ? 'text-[#059669] dark:text-emerald-400'
                        : 'text-[#DC2626] dark:text-red-400'
                    }`}
                  >
                    {formatPercent(grouped.unrealisedReturnPct, true)}
                  </div>
                )}
            </div>
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] rounded-lg p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Realised P&amp;L</div>
              <div
                className={`mt-1 text-base font-semibold font-mono tabular-nums ${
                  totalRealised >= 0
                    ? 'text-[#059669] dark:text-emerald-400'
                    : 'text-[#DC2626] dark:text-red-400'
                }`}
              >
                {formatCurrency(totalRealised, sym, compact, true)}
              </div>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] rounded-lg p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total P&amp;L</div>
              <div
                className={`mt-1 text-base font-semibold font-mono tabular-nums ${
                  totalPnl === null
                    ? 'text-slate-400 dark:text-slate-500'
                    : totalPnl >= 0
                    ? 'text-[#059669] dark:text-emerald-400'
                    : 'text-[#DC2626] dark:text-red-400'
                }`}
              >
                {totalPnl !== null
                  ? formatCurrency(totalPnl, sym, compact, true)
                  : '—'}
              </div>
            </div>
          </div>

          {accountRows.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 mb-2">
                Demat Account Breakdown
              </h3>
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-[#131C31]">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 dark:bg-[#0B1120]/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 px-3 text-left font-medium">Account</th>
                      <th className="py-2 px-3 text-right font-medium">Qty</th>
                      <th className="py-2 px-3 text-right font-medium">Avg Buy</th>
                      <th className="py-2 px-3 text-right font-medium">Invested</th>
                      <th className="py-2 px-3 text-right font-medium">Unrealised P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {accountRows.map((row) => (
                      <tr key={row.key}>
                        <td className="py-2 px-3 font-medium text-[#0F172A] dark:text-slate-100">
                          {row.dematAccount}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatQuantity(row.quantity)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatPrice(row.avgBuyPrice, sym)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(row.investedValue, sym, compact)}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono tabular-nums ${
                            row.unrealisedPnl === null
                              ? 'text-slate-400 dark:text-slate-500'
                              : row.unrealisedPnl >= 0
                              ? 'text-[#059669] dark:text-emerald-400'
                              : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {row.unrealisedPnl !== null
                            ? formatCurrency(row.unrealisedPnl, sym, compact, true)
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section>
            <div className="mb-2">
              <h3 className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                {historySeries.length >= 2
                  ? 'Historical Price Performance'
                  : 'Execution Price & Average Cost History'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {historySeries.length >= 2
                  ? `Derived from ${historySeries.length} historical closing prices in your workbook`
                  : 'No historical market price series found in workbook — showing actual recorded trade prices vs running average cost.'}
              </p>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] rounded-lg p-3 h-52">
              {historySeries.length >= 2 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={historySeries.map((pt) => ({
                      date: formatDateShort(pt.date),
                      price: pt.price,
                    }))}
                    margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={isDark ? '#38BDF8' : '#1E3A5F'} stopOpacity={0.18} />
                        <stop offset="95%" stopColor={isDark ? '#38BDF8' : '#1E3A5F'} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? '#1E293B' : '#E2E8F0'}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      tick={{
                        fontSize: 10,
                        fill: isDark ? '#94A3B8' : '#64748B',
                        fontFamily: 'IBM Plex Mono, monospace',
                      }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{
                        fontSize: 10,
                        fill: isDark ? '#94A3B8' : '#64748B',
                        fontFamily: 'IBM Plex Mono, monospace',
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={60}
                      tickFormatter={(v) => `${sym}${Math.round(Number(v))}`}
                    />
                    <Tooltip
                      formatter={(val: any) => [formatPrice(Number(val), sym), 'Close']}
                      contentStyle={{
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        color: isDark ? '#F1F5F9' : '#0F172A',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontFamily: 'IBM Plex Mono, monospace',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="price"
                      stroke={isDark ? '#38BDF8' : '#1E3A5F'}
                      strokeWidth={1.75}
                      fill="url(#priceFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : tradeTimeline.length >= 2 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={tradeTimeline} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? '#1E293B' : '#E2E8F0'}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      tick={{
                        fontSize: 10,
                        fill: isDark ? '#94A3B8' : '#64748B',
                        fontFamily: 'IBM Plex Mono, monospace',
                      }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={20}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{
                        fontSize: 10,
                        fill: isDark ? '#94A3B8' : '#64748B',
                        fontFamily: 'IBM Plex Mono, monospace',
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={60}
                      tickFormatter={(v) => `${sym}${Math.round(Number(v))}`}
                    />
                    <Tooltip
                      formatter={(val: any, name: any) => [
                        formatPrice(Number(val), sym),
                        name === 'tradePrice' ? 'Trade Price' : 'Avg Cost',
                      ]}
                      contentStyle={{
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        color: isDark ? '#F1F5F9' : '#0F172A',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontFamily: 'IBM Plex Mono, monospace',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="tradePrice"
                      stroke={isDark ? '#E2E8F0' : '#0F172A'}
                      strokeWidth={1.75}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="avgCost"
                      stroke={isDark ? '#64748B' : '#64748B'}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                  Add more transactions or a historical price sheet to view a trend chart.
                </div>
              )}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                Transaction History ({stockTxDesc.length})
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Cost basis: {portfolio.methodUsed}
              </span>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-[#131C31]">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 dark:bg-[#0B1120]/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-3 text-left font-medium">Date</th>
                      <th className="py-2.5 px-2 text-left font-medium">Action</th>
                      <th className="py-2.5 px-2 text-right font-medium">Qty</th>
                      <th className="py-2.5 px-2 text-right font-medium">Price</th>
                      <th className="py-2.5 px-2 text-right font-medium">Value</th>
                      <th className="py-2.5 px-2 text-right font-medium">Realised</th>
                      <th className="py-2.5 px-3 text-left font-medium">Account</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {stockTxDesc.map((tx) => {
                      const isBuy = tx.type === 'BUY';
                      const hasRealised = !isBuy && tx.realisedPnl !== undefined;
                      return (
                        <tr key={tx.id}>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {formatDateShort(tx.date)}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-0.5 font-semibold ${
                                isBuy
                                  ? 'text-[#059669] dark:text-emerald-400'
                                  : 'text-[#DC2626] dark:text-red-400'
                              }`}
                            >
                              {isBuy ? (
                                <ArrowDownLeft className="w-3 h-3" />
                              ) : (
                                <ArrowUpRight className="w-3 h-3" />
                              )}
                              {isBuy ? 'Buy' : 'Sell'}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {formatQuantity(tx.quantity)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {formatPrice(tx.price, sym)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
                            {formatCurrency(tx.grossValue, sym, compact)}
                          </td>
                          <td
                            className={`py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
                              !hasRealised
                                ? 'text-slate-300 dark:text-slate-600'
                                : (tx.realisedPnl ?? 0) >= 0
                                ? 'text-[#059669] dark:text-emerald-400'
                                : 'text-[#DC2626] dark:text-red-400'
                            }`}
                          >
                            {hasRealised
                              ? formatCurrency(tx.realisedPnl, sym, compact, true)
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {tx.dematAccount}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
