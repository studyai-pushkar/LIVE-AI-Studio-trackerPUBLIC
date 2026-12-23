import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { formatCurrency, formatPercent } from '../utils/formatters';

export interface AllocationSlice {
  name: string;
  value: number;
  percent: number;
}

const LIGHT_PALETTE = [
  '#0F172A',
  '#334155',
  '#1E3A5F',
  '#3B6998',
  '#64748B',
  '#94A3B8',
  '#CBD5E1',
];

const DARK_PALETTE = [
  '#E2E8F0',
  '#94A3B8',
  '#38BDF8',
  '#60A5FA',
  '#64748B',
  '#475569',
  '#334155',
];

interface AllocationDonutProps {
  title: string;
  subtitle: string;
  data: AllocationSlice[];
  currencySymbol: string;
  compact: boolean;
  isDark?: boolean;
  onSliceClick?: (name: string) => void;
}

export function AllocationDonut({
  title,
  subtitle,
  data,
  currencySymbol,
  compact,
  isDark = false,
  onSliceClick,
}: AllocationDonutProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;

  return (
    <div className="bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
      </div>

      {data.length === 0 || total <= 0 ? (
        <div className="flex-1 min-h-[200px] flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
          No priced holdings available
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-5 flex-1">
          <div className="w-40 h-40 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={1.5}
                  stroke={isDark ? '#131C31' : '#ffffff'}
                  strokeWidth={1.5}
                  onClick={
                    onSliceClick
                      ? (entry) => {
                          if (entry?.name && entry.name !== 'Others') {
                            onSliceClick(entry.name);
                          }
                        }
                      : undefined
                  }
                >
                  {data.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={palette[idx % palette.length]}
                      className={
                        onSliceClick && entry.name !== 'Others'
                          ? 'cursor-pointer outline-none'
                          : 'outline-none'
                      }
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: any, name: any) => {
                    const num = Number(value);
                    const pct = total > 0 ? (num / total) * 100 : 0;
                    return [
                      `${formatCurrency(num, currencySymbol, compact)} (${pct.toFixed(1)}%)`,
                      name,
                    ];
                  }}
                  contentStyle={{
                    backgroundColor: isDark ? '#0F172A' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    color: isDark ? '#F1F5F9' : '#0F172A',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono, monospace',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.16)',
                  }}
                  itemStyle={{ color: isDark ? '#F1F5F9' : '#0F172A' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="w-full min-w-0 space-y-2">
            {data.map((slice, idx) => {
              const clickable = onSliceClick && slice.name !== 'Others';
              return (
                <button
                  key={slice.name}
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && onSliceClick?.(slice.name)}
                  className={`w-full flex items-center justify-between gap-2 text-left text-xs ${
                    clickable ? 'hover:opacity-75 cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: palette[idx % palette.length] }}
                    />
                    <span className="text-slate-700 dark:text-slate-300 truncate">{slice.name}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#0F172A] dark:text-slate-100 shrink-0">
                    {formatPercent(slice.percent, false)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
