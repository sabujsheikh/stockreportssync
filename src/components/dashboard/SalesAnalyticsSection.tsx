import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Table, LineChart as LineIcon } from 'lucide-react';
import { OwnerSalesData } from '../../types';
import { formatTaka, formatCompactTaka, formatPct, t } from './dashboardUtils';

interface SalesAnalyticsSectionProps {
  salesData: OwnerSalesData | null;
  onDrill: (metric: string) => void;
  allTimeActive?: boolean;
  onToggleAllTime?: () => void;
  isBn?: boolean;
}

const CHART_COLORS = [
  'var(--accent)',
  'var(--accent-secondary)',
  'var(--status-teal)',
  'var(--status-green)',
  'var(--status-amber)',
];

const DonutCard: React.FC<{
  title: string;
  subtitle?: string;
  items: Array<{ name: string; value: number; pct: number; meta?: string }>;
  emptyText: string;
  isBn: boolean;
}> = ({ title, subtitle, items, emptyText, isBn }) => {
  const hasData = items.some((i) => i.value > 0);
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col justify-between gap-3">
      <div>
        <h3 className="text-[13.5px] font-bold text-[var(--text)]">{title}</h3>
        {subtitle && <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
      </div>

      {!hasData ? (
        <div className="py-10 text-center text-[12px] text-[var(--text-secondary)]">{emptyText}</div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-36 h-36 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={items}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={38}
                  outerRadius={60}
                  paddingAngle={2}
                  stroke="none"
                >
                  {items.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: any) => formatTaka(Number(value || 0), isBn)}
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                    fontSize: '12px',
                    borderRadius: '8px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex-1 w-full space-y-2 min-w-0">
            {items.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--text)] truncate">{item.name}</div>
                    {item.meta && (
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">{item.meta}</div>
                    )}
                  </div>
                </div>
                <div className="text-right font-num shrink-0">
                  <div className="font-bold text-[var(--text)]">{formatCompactTaka(item.value, isBn)}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{formatPct(item.pct, isBn)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const SalesAnalyticsSection: React.FC<SalesAnalyticsSectionProps> = ({
  salesData,
  onDrill,
  allTimeActive = false,
  onToggleAllTime,
  isBn = false,
}) => {
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  if (!salesData) return null;

  const {
    trend,
    retail_vs_wholesale,
    retail_performance,
    channels,
    channel_x_segment,
    payment_mix,
    cod_pending_total,
    contribution_after_delivery,
    orders_summary,
    new_vs_repeat,
    discounts_and_returns,
  } = salesData;

  const channelDonutItems = channels.map((c) => ({
    name: c.label,
    value: c.sales,
    pct: c.pct,
    meta: `${c.orders} orders · AOV ${formatTaka(c.aov, isBn)}`,
  }));

  const segmentDonutItems = [
    {
      name: 'Retail',
      value: retail_vs_wholesale.retail_sales,
      pct: retail_vs_wholesale.retail_pct,
      meta: `${orders_summary.retail_orders} orders · GP ${formatPct(retail_vs_wholesale.retail_margin_pct, isBn)}`,
    },
    {
      name: 'Wholesale B2B',
      value: retail_vs_wholesale.wholesale_sales,
      pct: retail_vs_wholesale.wholesale_pct,
      meta: `${orders_summary.wholesale_orders} orders · GP ${formatPct(retail_vs_wholesale.wholesale_margin_pct, isBn)}`,
    },
  ];

  const paymentDonutItems = payment_mix.map((p) => ({
    name: p.label,
    value: p.amount,
    pct: p.pct,
  }));

  return (
    <section id="section-sales" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-bold text-[var(--text)]">
            {t('Sales, Channels & Payment Mix', isBn)}
          </h2>
          <p className="text-[11.5px] text-[var(--text-secondary)]">
            Revenue trajectory, Channel × Segment matrix (including Messenger Wholesale), and collected receipts vs pending COD
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onToggleAllTime && (
            <button
              type="button"
              onClick={onToggleAllTime}
              className={`px-2.5 py-1.5 rounded-lg border text-[11.5px] font-semibold cursor-pointer transition-colors ${
                allTimeActive
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:text-[var(--text)]'
              }`}
              title="Inspect All-Time Historical Sales Analytics only (never affects Balance Sheet or Action Center)"
            >
              {allTimeActive ? 'Showing All-Time Sales (Switch to Period)' : 'View All-Time Historical Sales'}
            </button>
          )}
          <div className="inline-flex bg-[var(--surface-sunken)] border border-[var(--border)] rounded-lg p-0.5 text-[11.5px]">
            <button
              type="button"
              onClick={() => setViewMode('chart')}
              className={`px-2.5 py-1 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer ${
                viewMode === 'chart'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <LineIcon className="w-3.5 h-3.5" /> Chart
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Table className="w-3.5 h-3.5" /> Table
            </button>
          </div>
        </div>
      </div>

      {/* Trajectory Chart / Table */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-[13.5px] font-bold text-[var(--text)]">
              Net Sales & Gross Profit Trajectory
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)] font-num">
              Total Orders: {orders_summary.total_orders} · Discounts: {formatTaka(discounts_and_returns.discounts_amount, isBn)} ({formatPct(discounts_and_returns.discount_pct, isBn)}) · Returns: {formatTaka(discounts_and_returns.returns_amount, isBn)} · RTO: {discounts_and_returns.rto_count}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDrill('net_sales')}
            className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline cursor-pointer self-start"
          >
            Drill into Orders →
          </button>
        </div>

        {viewMode === 'chart' ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="mirageSalesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} stroke="var(--border)" />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                  stroke="var(--border)"
                  tickFormatter={(v) => formatCompactTaka(v, isBn)}
                />
                <Tooltip
                  formatter={(value: any, name: any) => [formatTaka(Number(value || 0), isBn), String(name)]}
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                    fontSize: '12px',
                    borderRadius: '8px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="net_sales"
                  name="Net Sales"
                  stroke="var(--accent)"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#mirageSalesGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="gross_profit"
                  name="Gross Profit"
                  stroke="var(--status-green)"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-64">
            <table className="dense-table">
              <thead>
                <tr>
                  <th>Date / Bucket</th>
                  <th className="text-right">Orders</th>
                  <th className="text-right">Net Sales</th>
                  <th className="text-right">Gross Profit</th>
                </tr>
              </thead>
              <tbody>
                {trend.map((row, idx) => (
                  <tr key={idx}>
                    <td className="font-medium">{row.date}</td>
                    <td className="text-right font-num">{row.orders}</td>
                    <td className="text-right font-num font-semibold">{formatTaka(row.net_sales, isBn)}</td>
                    <td className="text-right font-num text-[var(--status-green)] font-semibold">
                      {formatTaka(row.gross_profit, isBn)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Three Donut Visuals: Channel Mix, Retail vs Wholesale, Actual Collected Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <DonutCard
          title="Sales Channel Mix"
          subtitle="Walk-in showroom vs Online Messenger"
          items={channelDonutItems}
          emptyText="No sales recorded in period"
          isBn={isBn}
        />
        <DonutCard
          title="Retail vs Wholesale Segment"
          subtitle="Includes Messenger Wholesale & POS Wholesale"
          items={segmentDonutItems}
          emptyText="No segment sales in period"
          isBn={isBn}
        />
        <div className="flex flex-col gap-3">
          <DonutCard
            title="Collected Payment Method Mix"
            subtitle="Cash / bKash / Nagad / Bank collected only"
            items={paymentDonutItems}
            emptyText="No direct collected receipts in period"
            isBn={isBn}
          />
          {cod_pending_total > 0 && (
            <div className="px-3.5 py-2.5 rounded-xl border border-[color-mix(in_srgb,var(--status-amber)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-amber)_10%,transparent)] flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[var(--text)]">Pending Courier COD (Excluded above)</span>
              <span className="font-num font-bold text-[var(--status-amber)]">
                {formatTaka(cod_pending_total, isBn)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Channel × Segment Matrix + Contribution & Customer Split + Retail Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)]">Channel × Segment Matrix</h3>
            <span className="text-[11px] font-semibold text-[var(--text-secondary)]">Exact reconciliation</span>
          </div>
          <div className="overflow-x-auto">
            <table className="dense-table">
              <thead>
                <tr>
                  <th>Channel</th>
                  <th className="text-right">Retail</th>
                  <th className="text-right">Wholesale</th>
                  <th className="text-right">Total Sales</th>
                  <th className="text-right">W/S Share</th>
                </tr>
              </thead>
              <tbody>
                {channel_x_segment.map((row) => (
                  <tr key={row.channel}>
                    <td className="font-semibold">{row.label}</td>
                    <td className="text-right font-num">{formatTaka(row.retail_sales, isBn)}</td>
                    <td className="text-right font-num">{formatTaka(row.wholesale_sales, isBn)}</td>
                    <td className="text-right font-num font-bold">{formatTaka(row.total_sales, isBn)}</td>
                    <td className="text-right font-num">{formatPct(row.wholesale_share_pct, isBn)}</td>
                  </tr>
                ))}
                {channel_x_segment.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-[var(--text-secondary)] py-6">
                      No channel activity in selected window.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="pt-2 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px]">
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">New Customers</div>
              <div className="font-num font-bold text-[var(--text)] mt-0.5">
                {formatTaka(new_vs_repeat.new_customers_sales, isBn)}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-num">
                {new_vs_repeat.new_count} accounts
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">Repeat Customers</div>
              <div className="font-num font-bold text-[var(--status-green)] mt-0.5">
                {formatTaka(new_vs_repeat.repeat_customers_sales, isBn)}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-num">
                {new_vs_repeat.repeat_count} accounts
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">Anonymous Walk-in</div>
              <div className="font-num font-bold text-[var(--text)] mt-0.5">
                {formatTaka(new_vs_repeat.unidentified_walkin_sales, isBn)}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-num">
                {new_vs_repeat.unidentified_count} POS tickets
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)]">
              Contribution After Delivery & Gateway Fees
            </h3>
            <span className="font-num text-[13px] font-bold text-[var(--status-green)]">
              {formatTaka(contribution_after_delivery.net_contribution, isBn)} ({formatPct(contribution_after_delivery.contribution_margin_pct, isBn)})
            </span>
          </div>

          <div className="divide-y divide-[var(--border)] text-[12px]">
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">Order Gross Profit</span>
              <span className="font-num font-semibold text-[var(--text)]">
                +{formatTaka(contribution_after_delivery.gross_profit, isBn)}
              </span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">Delivery Fees Charged to Customers</span>
              <span className="font-num font-semibold text-[var(--text)]">
                +{formatTaka(contribution_after_delivery.delivery_income, isBn)}
              </span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">Actual Courier Freight Charges</span>
              <span className="font-num font-semibold text-[var(--status-red)]">
                −{formatTaka(contribution_after_delivery.courier_freight_expense, isBn)}
              </span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">Courier COD & Payment Gateway Charges</span>
              <span className="font-num font-semibold text-[var(--status-red)]">
                −{formatTaka(contribution_after_delivery.cod_fees_expense + contribution_after_delivery.payment_gateway_fees, isBn)}
              </span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">RTO & Return Courier Losses</span>
              <span className="font-num font-semibold text-[var(--status-red)]">
                −{formatTaka(contribution_after_delivery.return_rto_costs, isBn)}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border)] space-y-2">
            <div className="text-[12px] font-bold text-[var(--text)]">Retail Performance Snapshot</div>
            <div className="grid grid-cols-2 gap-2 text-[11.5px]">
              <div className="p-2 rounded bg-[var(--surface-sunken)]">
                <span className="text-[var(--text-secondary)]">Walk-in Showroom:</span>{' '}
                <strong className="font-num text-[var(--text)]">
                  {formatTaka(retail_performance.walk_in_sales, isBn)}
                </strong>{' '}
                <span className="font-num text-[var(--text-secondary)]">({retail_performance.walk_in_orders})</span>
              </div>
              <div className="p-2 rounded bg-[var(--surface-sunken)]">
                <span className="text-[var(--text-secondary)]">Messenger Retail:</span>{' '}
                <strong className="font-num text-[var(--text)]">
                  {formatTaka(retail_performance.messenger_retail_sales, isBn)}
                </strong>{' '}
                <span className="font-num text-[var(--text-secondary)]">({retail_performance.messenger_retail_orders})</span>
              </div>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {contribution_after_delivery.basis_note}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
