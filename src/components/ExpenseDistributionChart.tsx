import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieChartIcon, RotateCcw } from 'lucide-react';
import { formatCompactIDR, formatIDR } from '../utils/formatters';

export type ExpenseChartMode = 'donut' | 'bar';

export interface ExpenseCategoryDatum {
  name: string;
  shortName: string;
  value: number;
  percentage: number;
  color: string;
}

interface ExpenseDistributionChartProps {
  spentByCategory: Record<string, number>;
  totalExpense: number;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  monthLabel?: string;
  onQuickAddExpense?: () => void;
}

const CHART_PALETTE = [
  '#F4F4F5', // Zinc 100
  '#38BDF8', // Sky 400
  '#34D399', // Emerald 400
  '#FBBF24', // Amber 400
  '#A78BFA', // Violet 400
  '#FB7185', // Rose 400
  '#94A3B8', // Slate 400
  '#64748B', // Slate 500
] as const;

function truncateCategoryLabel(label: string, max = 16): string {
  if (label.length <= max) return label;
  return `${label.slice(0, max - 1)}…`;
}

export function buildExpenseChartData(
  spentByCategory: Record<string, number>,
  totalExpense: number
): ExpenseCategoryDatum[] {
  const entries = Object.entries(spentByCategory)
    .filter(([, amount]) => Number.isFinite(amount) && amount > 0)
    .sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) return [];

  const denominator =
    totalExpense > 0
      ? totalExpense
      : entries.reduce((sum, [, amount]) => sum + amount, 0);

  return entries.map(([name, value], idx) => ({
    name,
    shortName: truncateCategoryLabel(name, 16),
    value,
    percentage: denominator > 0 ? (value / denominator) * 100 : 0,
    color: CHART_PALETTE[idx % CHART_PALETTE.length],
  }));
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
}

const ExpenseTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const raw = payload[0]?.payload as ExpenseCategoryDatum | undefined;
  if (!raw) return null;

  return (
    <div className="glass-modal rounded-xl px-3.5 py-2.5 min-w-[170px] space-y-1 pointer-events-none">
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-xs shrink-0"
          style={{ backgroundColor: raw.color }}
          aria-hidden="true"
        />
        <span className="text-xs font-medium text-[#FAFAFA] truncate">
          {raw.name}
        </span>
      </div>
      <div className="flex items-baseline justify-between gap-4 pt-0.5">
        <span className="text-xs font-mono font-semibold tabular-nums text-[#FAFAFA]">
          {formatIDR(raw.value)}
        </span>
        <span className="text-[11px] font-mono tabular-nums text-[#A1A1AA]">
          {raw.percentage.toFixed(1)}%
        </span>
      </div>
    </div>
  );
};

export const ExpenseDistributionChart: React.FC<ExpenseDistributionChartProps> = ({
  spentByCategory,
  totalExpense,
  selectedCategory,
  onSelectCategory,
  monthLabel,
  onQuickAddExpense,
}) => {
  const [chartMode, setChartMode] = useState<ExpenseChartMode>('donut');
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const chartData = useMemo(
    () => buildExpenseChartData(spentByCategory, totalExpense),
    [spentByCategory, totalExpense]
  );

  const effectiveTotal = useMemo(() => {
    if (totalExpense > 0) return totalExpense;
    return chartData.reduce((sum, item) => sum + item.value, 0);
  }, [totalExpense, chartData]);

  const focusedDatum = useMemo(() => {
    if (hoveredCategory) {
      return chartData.find((d) => d.name === hoveredCategory) ?? null;
    }
    if (selectedCategory !== 'all') {
      return chartData.find((d) => d.name === selectedCategory) ?? null;
    }
    return null;
  }, [chartData, hoveredCategory, selectedCategory]);

  const activeFilterName =
    selectedCategory !== 'all' && chartData.some((d) => d.name === selectedCategory)
      ? selectedCategory
      : null;

  const isMutedItem = (categoryName: string): boolean => {
    if (hoveredCategory) return hoveredCategory !== categoryName;
    if (activeFilterName) return activeFilterName !== categoryName;
    return false;
  };

  const isHighlightedItem = (categoryName: string): boolean =>
    hoveredCategory === categoryName || activeFilterName === categoryName;

  const handleCategoryToggle = (categoryName: string) => {
    onSelectCategory(categoryName);
  };

  return (
    <section
      aria-label="Distribusi pengeluaran per kategori"
      className="glass-surface rounded-xl p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#FAFAFA] tracking-tight">
            Distribusi Pengeluaran per Kategori
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA] mt-0.5">
            {monthLabel && <span>{monthLabel}</span>}
            {monthLabel && <span aria-hidden="true">·</span>}
            <span className="font-mono tabular-nums">
              {chartData.length} kategori
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#D4D4D8]">
              {formatIDR(effectiveTotal)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeFilterName && (
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 glass-input rounded-lg text-xs font-medium text-[#FAFAFA] hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset filter</span>
            </button>
          )}

          <div
            role="group"
            aria-label="Mode visualisasi"
            className="inline-flex p-0.5 glass-input rounded-lg shrink-0"
          >
            <button
              type="button"
              onClick={() => setChartMode('donut')}
              aria-pressed={chartMode === 'donut'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'donut'
                  ? 'bg-[#FAFAFA] text-[#090A0F]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              <PieChartIcon className="w-3.5 h-3.5" />
              <span>Donut</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode('bar')}
              aria-pressed={chartMode === 'bar'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'bar'
                  ? 'bg-[#FAFAFA] text-[#090A0F]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Batang</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {chartData.length === 0 ? (
        <div className="py-8 px-4 text-center border-t glass-divider space-y-3">
          <p className="text-sm font-medium text-[#D4D4D8]">
            Belum ada pengeluaran tercatat pada bulan ini
          </p>
          <p className="text-xs text-[#71717A] max-w-md mx-auto">
            Catat transaksi pengeluaran pertama untuk melihat proporsi dan kategori belanja secara interaktif.
          </p>
          {onQuickAddExpense && (
            <button
              type="button"
              onClick={onQuickAddExpense}
              className="inline-flex items-center justify-center min-h-[40px] px-4 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Catat Pengeluaran Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-2 border-t glass-divider">
          {/* Interactive Chart Canvas */}
          <div className="lg:col-span-5 min-w-0 relative">
            <div className="w-full h-[250px] min-w-0 relative">
              <ResponsiveContainer width="100%" height={250} minWidth={0}>
                {chartMode === 'donut' ? (
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={64}
                      outerRadius={96}
                      paddingAngle={chartData.length > 1 ? 2 : 0}
                      stroke="rgba(9, 10, 15, 0.9)"
                      strokeWidth={2}
                      isAnimationActive={false}
                      onClick={(entry) => {
                        if (entry?.name) handleCategoryToggle(String(entry.name));
                      }}
                      onMouseEnter={(entry) => {
                        if (entry?.name) setHoveredCategory(String(entry.name));
                      }}
                      onMouseLeave={() => setHoveredCategory(null)}
                      className="cursor-pointer outline-none"
                    >
                      {chartData.map((entry) => {
                        const muted = isMutedItem(entry.name);
                        const highlighted = isHighlightedItem(entry.name);
                        return (
                          <Cell
                            key={entry.name}
                            fill={entry.color}
                            fillOpacity={muted ? 0.25 : 1}
                            stroke={highlighted ? '#FAFAFA' : 'rgba(9, 10, 15, 0.9)'}
                            strokeWidth={highlighted ? 2 : 1.5}
                          />
                        );
                      })}
                    </Pie>
                    <Tooltip content={<ExpenseTooltip />} />
                  </PieChart>
                ) : (
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 6, right: 16, left: 4, bottom: 6 }}
                  >
                    <CartesianGrid
                      horizontal={false}
                      stroke="rgba(255, 255, 255, 0.08)"
                      strokeDasharray="3 3"
                    />
                    <XAxis
                      type="number"
                      tickFormatter={(val: number) => formatCompactIDR(val)}
                      tick={{ fill: '#A1A1AA', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                      axisLine={{ stroke: 'rgba(255, 255, 255, 0.12)' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      width={116}
                      tick={{ fill: '#D4D4D8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                      content={<ExpenseTooltip />}
                    />
                    <Bar
                      dataKey="value"
                      radius={[0, 6, 6, 0]}
                      maxBarSize={26}
                      isAnimationActive={false}
                      onClick={(entry) => {
                        const catName = (entry?.payload as ExpenseCategoryDatum | undefined)?.name;
                        if (catName) handleCategoryToggle(catName);
                      }}
                      onMouseEnter={(entry) => {
                        const catName = (entry?.payload as ExpenseCategoryDatum | undefined)?.name;
                        if (catName) setHoveredCategory(catName);
                      }}
                      onMouseLeave={() => setHoveredCategory(null)}
                      className="cursor-pointer"
                    >
                      {chartData.map((entry) => {
                        const muted = isMutedItem(entry.name);
                        const highlighted = isHighlightedItem(entry.name);
                        return (
                          <Cell
                            key={entry.name}
                            fill={entry.color}
                            fillOpacity={muted ? 0.25 : 0.92}
                            stroke={highlighted ? '#FAFAFA' : 'none'}
                            strokeWidth={highlighted ? 1.5 : 0}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                )}
              </ResponsiveContainer>

              {/* Center Metric Readout for Donut Mode */}
              {chartMode === 'donut' && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                  <span className="text-[11px] text-[#A1A1AA] max-w-[110px] truncate">
                    {focusedDatum ? focusedDatum.name : 'Total Keluar'}
                  </span>
                  <span className="text-sm font-mono font-semibold tabular-nums text-[#FAFAFA] mt-0.5">
                    {formatCompactIDR(focusedDatum ? focusedDatum.value : effectiveTotal)}
                  </span>
                  {focusedDatum && (
                    <span className="text-[11px] font-mono tabular-nums text-[#D4D4D8] mt-0.5">
                      {focusedDatum.percentage.toFixed(1)}%
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Category Breakdown */}
          <div className="lg:col-span-7 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2 px-2 pb-1 text-[11px] text-[#71717A]">
              <span>Klik kategori untuk memfilter daftar transaksi</span>
              {activeFilterName && (
                <span className="text-[#FAFAFA] font-medium">
                  Filter: {activeFilterName}
                </span>
              )}
            </div>

            <div className="divide-y glass-divider">
              {chartData.map((item) => {
                const isSelected = activeFilterName === item.name;
                const muted = isMutedItem(item.name);

                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handleCategoryToggle(item.name)}
                    onMouseEnter={() => setHoveredCategory(item.name)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    aria-pressed={isSelected}
                    className={`w-full min-h-[44px] px-2.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors rounded-lg cursor-pointer ${
                      isSelected
                        ? 'bg-white/[0.08] ring-1 ring-white/25'
                        : 'hover:bg-white/[0.04]'
                    } ${muted ? 'opacity-60' : 'opacity-100'}`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="text-xs sm:text-sm font-medium text-[#FAFAFA] truncate">
                          {item.name}
                        </span>
                        {isSelected && (
                          <span className="text-[11px] text-[#D4D4D8] shrink-0">
                            · Aktif
                          </span>
                        )}
                      </div>

                      <div className="h-1 w-full bg-white/[0.06] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-opacity duration-150"
                          style={{
                            width: `${Math.max(2, Math.min(100, item.percentage))}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-baseline gap-3 shrink-0 pl-2">
                      <span className="text-xs font-mono tabular-nums text-[#A1A1AA] w-12 text-right">
                        {item.percentage.toFixed(1)}%
                      </span>
                      <span className="text-xs sm:text-sm font-mono font-medium tabular-nums text-[#FAFAFA] min-w-[92px] text-right">
                        {formatIDR(item.value)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
