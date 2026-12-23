import { useMemo, useState } from 'react';
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  AlertTriangle,
} from 'lucide-react';
import { ComputedPortfolio, DashboardPreferences, HoldingPosition } from '../types/portfolio';
import {
  downloadCsv,
  formatCurrency,
  formatDateShort,
  formatPercent,
  formatPrice,
  formatQuantity,
} from '../utils/formatters';

interface HoldingsViewProps {
  portfolio: ComputedPortfolio;
  prefs: DashboardPreferences;
  onSelectStock: (symbol: string) => void;
}

type SortField =
  | 'stockName'
  | 'currentValue'
  | 'investedValue'
  | 'unrealisedPnl'
  | 'unrealisedReturnPct'
  | 'quantity';

type StatusFilter = 'all' | 'profit' | 'loss' | 'unpriced';
type ViewMode = 'account' | 'consolidated' | 'closed';

export function HoldingsView({
  portfolio,
  prefs,
  onSelectStock,
}: HoldingsViewProps) {
  const { holdings, groupedHoldings, closedPositions, summary, methodUsed } = portfolio;
  const sym = summary.currencySymbol;
  const compact = prefs.compactNumbers;

  const [viewMode, setViewMode] = useState<ViewMode>('account');
  const [search, setSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortField, setSortField] = useState<SortField>('currentValue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'stockName' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#0F172A] dark:text-slate-100" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#0F172A] dark:text-slate-100" />
    );
  };

  const filteredHoldings = useMemo<HoldingPosition[]>(() => {
    const source = viewMode === 'consolidated' ? groupedHoldings : holdings;
    const q = search.trim().toLowerCase();

    const list = source.filter((h) => {
      if (q) {
        const hit =
          h.stockName.toLowerCase().includes(q) ||
          h.symbol.toLowerCase().includes(q) ||
          h.sector.toLowerCase().includes(q) ||
          h.dematAccount.toLowerCase().includes(q);
        if (!hit) return false;
      }

      if (accountFilter !== 'all') {
        const accounts = h.dematAccount.split(',').map((a) => a.trim());
        if (!accounts.includes(accountFilter)) return false;
      }

      if (statusFilter === 'profit' && (h.unrealisedPnl === null || h.unrealisedPnl < 0)) {
        return false;
      }
      if (statusFilter === 'loss' && (h.unrealisedPnl === null || h.unrealisedPnl >= 0)) {
        return false;
      }
      if (statusFilter === 'unpriced' && h.currentPrice !== null) {
        return false;
      }
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (sortField === 'stockName') {
        return a.stockName.localeCompare(b.stockName) * mult;
      }
      const valA = a[sortField];
      const valB = b[sortField];
      if (valA === null && valB === null) return 0;
      if (valA === null) return 1;
      if (valB === null) return -1;
      return (valA - valB) * mult;
    });

    return list;
  }, [holdings, groupedHoldings, viewMode, search, accountFilter, statusFilter, sortField, sortDir]);

  const filteredClosed = useMemo(() => {
    const q = search.trim().toLowerCase();
    return closedPositions.filter((c) => {
      if (accountFilter !== 'all' && c.dematAccount !== accountFilter) return false;
      if (q) {
        return (
          c.stockName.toLowerCase().includes(q) ||
          c.symbol.toLowerCase().includes(q) ||
          c.dematAccount.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [closedPositions, search, accountFilter]);

  const totals = useMemo(() => {
    let invested = 0;
    let pricedInvested = 0;
    let current = 0;
    let pricedCount = 0;
    for (const h of filteredHoldings) {
      invested += h.investedValue;
      if (h.currentValue !== null) {
        pricedInvested += h.investedValue;
        current += h.currentValue;
        pricedCount += 1;
      }
    }
    const pnl = pricedCount > 0 ? current - pricedInvested : null;
    const retPct = pnl !== null && pricedInvested > 0 ? (pnl / pricedInvested) * 100 : null;
    return { invested, current: pricedCount > 0 ? current : null, pnl, retPct, pricedCount };
  }, [filteredHoldings]);

  const handleExport = () => {
    if (viewMode === 'closed') {
      downloadCsv(
        'portfolio-closed-positions.csv',
        ['Stock Name', 'Symbol', 'Demat Account', 'Total Buy Qty', 'Total Sell Qty', 'Buy Cost', 'Sell Proceeds', 'Realised P&L', 'Return %', 'Last Trade'],
        filteredClosed.map((c) => [
          c.stockName,
          c.symbol,
          c.dematAccount,
          c.totalBuyQty,
          c.totalSellQty,
          c.totalBuyCost.toFixed(2),
          c.totalSellProceeds.toFixed(2),
          c.realisedPnl.toFixed(2),
          c.returnPct !== null ? c.returnPct.toFixed(2) : '',
          c.lastTransactionDate,
        ])
      );
      return;
    }

    downloadCsv(
      `portfolio-holdings-${viewMode}.csv`,
      [
        'Stock Name',
        'NSE Symbol',
        'Quantity',
        'Average Buy Price',
        'Current Market Price',
        'Invested Value',
        'Current Value',
        'Unrealised P&L',
        'Returns %',
        'Realised P&L',
        'Demat Account',
        'Sector',
      ],
      filteredHoldings.map((h) => [
        h.stockName,
        h.symbol,
        h.quantity,
        h.avgBuyPrice.toFixed(2),
        h.currentPrice !== null ? h.currentPrice.toFixed(2) : '',
        h.investedValue.toFixed(2),
        h.currentValue !== null ? h.currentValue.toFixed(2) : '',
        h.unrealisedPnl !== null ? h.unrealisedPnl.toFixed(2) : '',
        h.unrealisedReturnPct !== null ? h.unrealisedReturnPct.toFixed(2) : '',
        h.realisedPnl.toFixed(2),
        h.dematAccount,
        h.sector,
      ])
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg self-start">
            {(
              [
                { id: 'account', label: 'By Demat Account' },
                { id: 'consolidated', label: 'Consolidated' },
                { id: 'closed', label: `Closed (${closedPositions.length})` },
              ] as Array<{ id: ViewMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setViewMode(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === opt.id
                    ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-60">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search stock, symbol, sector..."
                className="w-full h-9 pl-9 pr-3 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] dark:focus:border-sky-500"
              />
            </div>

            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              aria-label="Filter by Demat account"
              className="h-9 px-3 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            >
              <option value="all">All Demat accounts</option>
              {summary.activeAccounts.map((acc) => (
                <option key={acc} value={acc}>
                  {acc}
                </option>
              ))}
            </select>

            {viewMode !== 'closed' && (
              <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] rounded-lg">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'profit', label: 'Profitable' },
                    { id: 'loss', label: 'Loss' },
                    ...(summary.totalHoldingsCount > summary.pricedHoldingsCount
                      ? [{ id: 'unpriced', label: 'Unpriced' }]
                      : []),
                  ] as Array<{ id: StatusFilter; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === opt.id
                        ? 'bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleExport}
              className="h-9 px-3 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'closed' ? (
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            {filteredClosed.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No fully exited positions match your filters.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]/60 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 text-left font-medium">Stock Name</th>
                    <th className="py-3 px-3 text-left font-medium">NSE Symbol</th>
                    <th className="py-3 px-3 text-right font-medium">Qty Sold</th>
                    <th className="py-3 px-3 text-right font-medium">Buy Cost</th>
                    <th className="py-3 px-3 text-right font-medium">Sell Proceeds</th>
                    <th className="py-3 px-3 text-right font-medium">Realised P&amp;L</th>
                    <th className="py-3 px-3 text-right font-medium">Return (%)</th>
                    <th className="py-3 px-3 text-left font-medium">Demat Account</th>
                    <th className="py-3 px-4 text-right font-medium">Last Trade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredClosed.map((c) => {
                    const isPos = c.realisedPnl >= 0;
                    return (
                      <tr
                        key={`${c.symbol}__${c.dematAccount}`}
                        onClick={() => onSelectStock(c.symbol)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 font-medium text-[#0F172A] dark:text-slate-100 max-w-[220px] truncate">
                          {c.stockName}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                          {c.symbol}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatQuantity(c.totalSellQty)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(c.totalBuyCost, sym, compact)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(c.totalSellProceeds, sym, compact)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-medium ${
                            isPos ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {formatCurrency(c.realisedPnl, sym, compact, true)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums ${
                            isPos ? 'text-[#059669] dark:text-emerald-400' : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {formatPercent(c.returnPct, true)}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {c.dematAccount}
                        </td>
                        <td className="py-3 px-4 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {formatDateShort(c.lastTransactionDate)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            {filteredHoldings.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No holdings match your current search or filter criteria.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]/60 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 text-left font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('stockName')}
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-slate-100"
                      >
                        Stock Name {renderSortIcon('stockName')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-left font-medium whitespace-nowrap">
                      NSE Symbol
                    </th>
                    <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('quantity')}
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-slate-100"
                      >
                        Qty {renderSortIcon('quantity')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                      Avg Buy Price
                    </th>
                    <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                      CMP
                    </th>
                    <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('investedValue')}
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-slate-100"
                      >
                        Invested Value {renderSortIcon('investedValue')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('currentValue')}
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-slate-100"
                      >
                        Current Value {renderSortIcon('currentValue')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('unrealisedPnl')}
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-slate-100"
                      >
                        P&amp;L {renderSortIcon('unrealisedPnl')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('unrealisedReturnPct')}
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-slate-100"
                      >
                        Returns (%) {renderSortIcon('unrealisedReturnPct')}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-left font-medium whitespace-nowrap">
                      Demat Account
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredHoldings.map((h) => {
                    const hasPnl = h.unrealisedPnl !== null;
                    const isPos = (h.unrealisedPnl ?? 0) >= 0;
                    return (
                      <tr
                        key={h.key}
                        onClick={() => onSelectStock(h.symbol)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 max-w-[220px]">
                          <div className="font-medium text-[#0F172A] dark:text-slate-100 truncate">
                            {h.stockName}
                          </div>
                          {h.sector && h.sector !== 'Unclassified' && (
                            <div className="text-xs text-slate-400 dark:text-slate-500 truncate">
                              {h.sector}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            {h.symbol}
                            {h.unmatchedSellQty > 0 && (
                              <span title="Unmatched sell quantity detected">
                                <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatQuantity(h.quantity)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatPrice(h.avgBuyPrice, sym)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {h.currentPrice !== null ? (
                            <span className="text-[#0F172A] dark:text-slate-100">
                              {formatPrice(h.currentPrice, sym)}
                            </span>
                          ) : (
                            <span className="text-xs font-sans text-amber-700 dark:text-amber-400">
                              Unavailable
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatCurrency(h.investedValue, sym, compact)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-100 font-medium whitespace-nowrap">
                          {formatCurrency(h.currentValue, sym, compact)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                            !hasPnl
                              ? 'text-slate-400 dark:text-slate-500'
                              : isPos
                              ? 'text-[#059669] dark:text-emerald-400'
                              : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {hasPnl
                            ? formatCurrency(h.unrealisedPnl, sym, compact, true)
                            : '—'}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                            !hasPnl
                              ? 'text-slate-400 dark:text-slate-500'
                              : isPos
                              ? 'text-[#059669] dark:text-emerald-400'
                              : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {hasPnl ? formatPercent(h.unrealisedReturnPct, true) : '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 max-w-[160px] truncate">
                          {h.dematAccount}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]/60 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                    <td colSpan={5} className="py-3 px-4">
                      Total ({filteredHoldings.length} position{filteredHoldings.length === 1 ? '' : 's'} · Cost basis: {methodUsed})
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(totals.invested, sym, compact)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(totals.current, sym, compact)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                        totals.pnl === null
                          ? 'text-slate-400'
                          : totals.pnl >= 0
                          ? 'text-[#059669] dark:text-emerald-400'
                          : 'text-[#DC2626] dark:text-red-400'
                      }`}
                    >
                      {totals.pnl !== null
                        ? formatCurrency(totals.pnl, sym, compact, true)
                        : '—'}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                        totals.retPct === null
                          ? 'text-slate-400'
                          : totals.retPct >= 0
                          ? 'text-[#059669] dark:text-emerald-400'
                          : 'text-[#DC2626] dark:text-red-400'
                      }`}
                    >
                      {totals.retPct !== null
                        ? formatPercent(totals.retPct, true)
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400 font-normal">
                      {totals.pricedCount}/{filteredHoldings.length} priced
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Click any row to inspect cost-basis calculation, Demat split, and transaction history. P&amp;L column reflects unrealised gains on open positions; realised gains are tracked separately under Closed positions and Overview.
      </p>
    </div>
  );
}
