import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { ComputedPortfolio, DashboardPreferences } from '../types/portfolio';
import { formatCurrency, formatPercent } from '../utils/formatters';
import { AllocationDonut, AllocationSlice } from './AllocationDonut';

interface AnalyticsViewProps {
  portfolio: ComputedPortfolio;
  prefs: DashboardPreferences;
  onSelectStock: (symbol: string) => void;
}

function toSlices(entries: Array<{ name: string; value: number }>, max = 7): AllocationSlice[] {
  const valid = entries.filter((e) => e.value > 0).sort((a, b) => b.value - a.value);
  const total = valid.reduce((s, e) => s + e.value, 0);
  if (total <= 0) return [];
  const head = valid.slice(0, max);
  const tail = valid.slice(max);
  const result = head.map((e) => ({ name: e.name, value: e.value, percent: (e.value / total) * 100 }));
  if (tail.length > 0) {
    const tv = tail.reduce((s, e) => s + e.value, 0);
    result.push({ name: 'Others', value: tv, percent: (tv / total) * 100 });
  }
  return result;
}

export function AnalyticsView({
  portfolio,
  prefs,
  onSelectStock,
}: AnalyticsViewProps) {
  const { summary, holdings, groupedHoldings, closedPositions } = portfolio;
  const sym = summary.currencySymbol;
  const compact = prefs.compactNumbers;
  const isDark = prefs.theme === 'dark';
  const useCurrent = summary.currentPortfolioValue !== null && summary.currentPortfolioValue > 0;
  const basisLabel = useCurrent ? 'By current value' : 'By invested cost (prices unavailable)';

  const stockSlices = useMemo(
    () =>
      toSlices(
        groupedHoldings.map((h) => ({
          name: h.symbol,
          value: useCurrent ? h.currentValue ?? 0 : h.investedValue,
        }))
      ),
    [groupedHoldings, useCurrent]
  );

  const accountSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        account: string;
        invested: number;
        pricedInvested: number;
        current: number;
        pricedCount: number;
        holdingsCount: number;
        realised: number;
      }
    >();

    for (const h of holdings) {
      let row = map.get(h.dematAccount);
      if (!row) {
        row = {
          account: h.dematAccount,
          invested: 0,
          pricedInvested: 0,
          current: 0,
          pricedCount: 0,
          holdingsCount: 0,
          realised: 0,
        };
        map.set(h.dematAccount, row);
      }
      row.invested += h.investedValue;
      row.holdingsCount += 1;
      row.realised += h.realisedPnl;
      if (h.currentValue !== null) {
        row.pricedInvested += h.investedValue;
        row.current += h.currentValue;
        row.pricedCount += 1;
      }
    }

    for (const c of closedPositions) {
      let row = map.get(c.dematAccount);
      if (!row) {
        row = {
          account: c.dematAccount,
          invested: 0,
          pricedInvested: 0,
          current: 0,
          pricedCount: 0,
          holdingsCount: 0,
          realised: 0,
        };
        map.set(c.dematAccount, row);
      }
      row.realised += c.realisedPnl;
    }

    return Array.from(map.values())
      .map((r) => {
        const unrealised = r.pricedCount > 0 ? r.current - r.pricedInvested : null;
        const retPct =
          unrealised !== null && r.pricedInvested > 0
            ? (unrealised / r.pricedInvested) * 100
            : null;
        return { ...r, unrealised, retPct };
      })
      .sort((a, b) => (b.current || b.invested) - (a.current || a.invested));
  }, [holdings, closedPositions]);

  const accountSlices = useMemo(
    () =>
      toSlices(
        accountSummary.map((a) => ({
          name: a.account,
          value: useCurrent ? a.current : a.invested,
        }))
      ),
    [accountSummary, useCurrent]
  );

  const sectorSummary = useMemo(() => {
    const map = new Map<string, { name: string; value: number; count: number }>();
    for (const h of holdings) {
      const v = useCurrent ? h.currentValue ?? 0 : h.investedValue;
      const cur = map.get(h.sector) || { name: h.sector, value: 0, count: 0 };
      cur.value += v;
      cur.count += 1;
      map.set(h.sector, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.value - a.value);
  }, [holdings, useCurrent]);

  const sectorSlices = useMemo(() => toSlices(sectorSummary), [sectorSummary]);

  const concentration = useMemo(() => {
    const weights = groupedHoldings
      .map((h) => (useCurrent ? h.currentValue ?? 0 : h.investedValue))
      .filter((v) => v > 0)
      .sort((a, b) => b - a);
    const total = weights.reduce((s, v) => s + v, 0);
    if (total <= 0) return { top1: 0, top3: 0, top5: 0 };
    const sumTop = (n: number) =>
      (weights.slice(0, n).reduce((s, v) => s + v, 0) / total) * 100;
    return {
      top1: sumTop(1),
      top3: sumTop(3),
      top5: sumTop(5),
    };
  }, [groupedHoldings, useCurrent]);

  const pnlBars = useMemo(() => {
    return groupedHoldings
      .filter((h) => h.unrealisedPnl !== null)
      .map((h) => ({
        symbol: h.symbol,
        pnl: h.unrealisedPnl as number,
        retPct: h.unrealisedReturnPct ?? 0,
      }))
      .sort((a, b) => Math.abs(b.pnl) - Math.abs(a.pnl))
      .slice(0, 10)
      .sort((a, b) => b.pnl - a.pnl);
  }, [groupedHoldings]);

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Top Holding Weight</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
            {formatPercent(concentration.top1, false)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Largest single stock exposure
          </div>
        </div>
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Top 3 Holdings</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
            {formatPercent(concentration.top3, false)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Combined portfolio share
          </div>
        </div>
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Top 5 Holdings</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
            {formatPercent(concentration.top5, false)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {groupedHoldings.length} unique stocks
          </div>
        </div>
        <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Realised Profit / Loss</div>
          <div
            className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${
              summary.realisedPnl >= 0
                ? 'text-[#059669] dark:text-emerald-400'
                : 'text-[#DC2626] dark:text-red-400'
            }`}
          >
            {formatCurrency(summary.realisedPnl, sym, compact, true)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            From completed &amp; partial sales
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <AllocationDonut
          title="Individual Stock"
          subtitle={basisLabel}
          data={stockSlices}
          currencySymbol={sym}
          compact={compact}
          isDark={isDark}
          onSliceClick={onSelectStock}
        />
        <AllocationDonut
          title="Demat Account"
          subtitle={basisLabel}
          data={accountSlices}
          currencySymbol={sym}
          compact={compact}
          isDark={isDark}
        />
        <AllocationDonut
          title="Sector Exposure"
          subtitle={basisLabel}
          data={sectorSlices}
          currencySymbol={sym}
          compact={compact}
          isDark={isDark}
        />
      </section>

      {pnlBars.length > 0 && (
        <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              Unrealised Profit / Loss by Stock
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Top {pnlBars.length} holdings by absolute unrealised gain or loss (click bar for details)
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pnlBars} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1E293B' : '#E2E8F0'}
                  vertical={false}
                />
                <XAxis
                  dataKey="symbol"
                  tick={{
                    fontSize: 11,
                    fill: isDark ? '#94A3B8' : '#475569',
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
                  width={72}
                />
                <ReferenceLine y={0} stroke={isDark ? '#475569' : '#94A3B8'} />
                <Tooltip
                  formatter={(value: any, _name: any, item: any) => [
                    `${formatCurrency(Number(value), sym, compact, true)} (${formatPercent(item?.payload?.retPct, true)})`,
                    'Unrealised P&L',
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
                <Bar
                  dataKey="pnl"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={42}
                  onClick={(entry: any) => {
                    if (entry?.symbol) onSelectStock(entry.symbol);
                  }}
                >
                  {pnlBars.map((entry) => (
                    <Cell
                      key={entry.symbol}
                      fill={
                        entry.pnl >= 0
                          ? isDark
                            ? '#10B981'
                            : '#059669'
                          : isDark
                          ? '#F87171'
                          : '#DC2626'
                      }
                      className="cursor-pointer"
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
            Demat Account Summary
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Performance and valuation split by brokerage account
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]/60 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5 text-left font-medium">Demat Account</th>
                <th className="py-3 px-3 text-right font-medium">Active Holdings</th>
                <th className="py-3 px-3 text-right font-medium">Invested Value</th>
                <th className="py-3 px-3 text-right font-medium">Current Value</th>
                <th className="py-3 px-3 text-right font-medium">Unrealised P&amp;L</th>
                <th className="py-3 px-3 text-right font-medium">Return (%)</th>
                <th className="py-3 px-5 text-right font-medium">Realised P&amp;L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {accountSummary.map((row) => (
                <tr key={row.account} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="py-3 px-5 font-medium text-[#0F172A] dark:text-slate-100">
                    {row.account}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {row.holdingsCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatCurrency(row.invested, sym, compact)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-100 font-medium">
                    {row.pricedCount > 0
                      ? formatCurrency(row.current, sym, compact)
                      : '—'}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums ${
                      row.unrealised === null
                        ? 'text-slate-400 dark:text-slate-500'
                        : row.unrealised >= 0
                        ? 'text-[#059669] dark:text-emerald-400'
                        : 'text-[#DC2626] dark:text-red-400'
                    }`}
                  >
                    {row.unrealised !== null
                      ? formatCurrency(row.unrealised, sym, compact, true)
                      : '—'}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums ${
                      row.retPct === null
                        ? 'text-slate-400 dark:text-slate-500'
                        : row.retPct >= 0
                        ? 'text-[#059669] dark:text-emerald-400'
                        : 'text-[#DC2626] dark:text-red-400'
                    }`}
                  >
                    {row.retPct !== null ? formatPercent(row.retPct, true) : '—'}
                  </td>
                  <td
                    className={`py-3 px-5 text-right font-mono tabular-nums ${
                      row.realised >= 0
                        ? 'text-[#059669] dark:text-emerald-400'
                        : 'text-[#DC2626] dark:text-red-400'
                    }`}
                  >
                    {formatCurrency(row.realised, sym, compact, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
