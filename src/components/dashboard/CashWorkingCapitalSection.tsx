import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { ArrowDownLeft, ArrowUpRight, AlertTriangle, Activity } from 'lucide-react';
import { OwnerCashData } from '../../types';
import { formatTaka, formatCompactTaka, t } from './dashboardUtils';

interface CashWorkingCapitalSectionProps {
  cashData: OwnerCashData | null;
  onDrill: (metric: string) => void;
  isBn?: boolean;
}

export const CashWorkingCapitalSection: React.FC<CashWorkingCapitalSectionProps> = ({
  cashData,
  isBn = false,
}) => {
  if (!cashData) return null;

  const {
    total_cash_and_equivalents,
    period_cash_flow,
    working_capital_balances,
    ratios,
    forecast_30d,
    cash_conversion_cycle,
  } = cashData;

  return (
    <section id="section-cash" className="space-y-3">
      <div>
        <h2 className="text-[14px] font-bold text-[var(--text)]">
          {t('Cash Flow & Working Capital', isBn)}
        </h2>
        <p className="text-[11.5px] text-[var(--text-secondary)]">
          Actual journaled cash inflows/outflows for the period, liquidity ratios, CCC, and a 30-day rolling projection
        </p>
      </div>

      {/* Cash Flow Inflows vs Outflows + Working Capital Ratios & CCC */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)]">Period Cash Movement</h3>
            <span
              className={`font-num text-[14px] font-bold ${
                period_cash_flow.net_cash_flow >= 0 ? 'text-[var(--status-green)]' : 'text-[var(--status-red)]'
              }`}
            >
              Net: {period_cash_flow.net_cash_flow >= 0 ? '+' : ''}
              {formatTaka(period_cash_flow.net_cash_flow, isBn)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                <ArrowDownLeft className="w-3.5 h-3.5 text-[var(--status-green)]" /> Cash Inflows
              </div>
              <div className="font-num text-[16px] font-bold text-[var(--status-green)] mt-1">
                {formatTaka(period_cash_flow.inflows, isBn)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5 text-[var(--status-red)]" /> Cash Outflows
              </div>
              <div className="font-num text-[16px] font-bold text-[var(--status-red)] mt-1">
                {formatTaka(period_cash_flow.outflows, isBn)}
              </div>
            </div>
          </div>

          <div className="divide-y divide-[var(--border)] text-[11.5px]">
            {period_cash_flow.inflow_breakdown.map((i) => (
              <div key={`in-${i.label}`} className="py-1 flex justify-between">
                <span className="text-[var(--text-secondary)]">+ {i.label}</span>
                <span className="font-num font-semibold text-[var(--status-green)]">{formatTaka(i.amount, isBn)}</span>
              </div>
            ))}
            {period_cash_flow.outflow_breakdown.map((o) => (
              <div key={`out-${o.label}`} className="py-1 flex justify-between">
                <span className="text-[var(--text-secondary)]">− {o.label}</span>
                <span className="font-num font-semibold text-[var(--status-red)]">{formatTaka(o.amount, isBn)}</span>
              </div>
            ))}
            {period_cash_flow.inflow_breakdown.length === 0 && period_cash_flow.outflow_breakdown.length === 0 && (
              <div className="py-3 text-center text-[var(--text-secondary)]">
                No cash or bank journal movements in this period.
              </div>
            )}
          </div>
        </div>

        {/* Working Capital & Liquidity Ratios */}
        <div className="lg:col-span-7 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-[13.5px] font-bold text-[var(--text)] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[var(--accent)]" /> Working Capital Balances & Conversion Cycle
            </h3>
            <span className="font-num text-[12px] font-bold text-[var(--accent)]">
              CCC: {cash_conversion_cycle.available ? `${cash_conversion_cycle.ccc} days` : 'Insufficient history'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[12px]">
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">Current Ratio</div>
              <div className="font-num text-[15px] font-bold text-[var(--text)] mt-0.5">
                {ratios.current_ratio !== null ? `${ratios.current_ratio.toFixed(2)}×` : 'N/A'}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">Quick Ratio</div>
              <div className="font-num text-[15px] font-bold text-[var(--text)] mt-0.5">
                {ratios.quick_ratio !== null ? `${ratios.quick_ratio.toFixed(2)}×` : 'N/A'}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">DIO / DSO / DPO</div>
              <div className="font-num text-[13px] font-bold text-[var(--text)] mt-0.5">
                {cash_conversion_cycle.dio}d / {cash_conversion_cycle.dso}d / {cash_conversion_cycle.dpo}d
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">Cash Balance</div>
              <div className="font-num text-[15px] font-bold text-[var(--status-green)] mt-0.5">
                {formatTaka(total_cash_and_equivalents, isBn)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px] pt-2 border-t border-[var(--border)]">
            <div>
              <span className="text-[var(--text-secondary)] block">Receivables + COD</span>
              <strong className="font-num">
                {formatTaka(working_capital_balances.customer_receivables + working_capital_balances.courier_cod_awaiting, isBn)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Inventory Cost</span>
              <strong className="font-num">{formatTaka(working_capital_balances.inventory_at_cost, isBn)}</strong>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Supplier Payables</span>
              <strong className="font-num text-[var(--status-red)]">{formatTaka(working_capital_balances.supplier_payables, isBn)}</strong>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Cust Adv / Taxes</span>
              <strong className="font-num">
                {formatTaka(working_capital_balances.customer_advances + working_capital_balances.tax_and_other_liabilities, isBn)}
              </strong>
            </div>
          </div>
          {cash_conversion_cycle.note && (
            <p className="text-[11px] text-[var(--text-secondary)]">{cash_conversion_cycle.note}</p>
          )}
        </div>
      </div>

      {/* 30-Day Rolling Cash Forecast */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[13.5px] font-bold text-[var(--text)]">30-Day Rolling Cash Projection</h3>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]">
                {t('FORECAST', isBn)}
              </span>
              {forecast_30d.alert_triggered && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--status-red)]">
                  <AlertTriangle className="w-3.5 h-3.5" /> Projected low {formatTaka(forecast_30d.lowest_cash_amount, isBn)} ({forecast_30d.lowest_cash_date}) below {formatTaka(forecast_30d.minimum_threshold, isBn)} threshold
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{forecast_30d.basis_note}</p>
          </div>
          <div className="font-num text-[12px] text-[var(--text-secondary)] shrink-0">
            Lowest projected: <strong className="text-[var(--text)]">{formatTaka(forecast_30d.lowest_cash_amount, isBn)}</strong> on {forecast_30d.lowest_cash_date}
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={forecast_30d.points} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="mirageCashForecastGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--status-teal)" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="var(--status-teal)" stopOpacity={0} />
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
              <ReferenceLine
                y={forecast_30d.minimum_threshold}
                stroke="var(--status-red)"
                strokeDasharray="4 4"
                label={{ value: 'Min Cash', position: 'insideBottomRight', fill: 'var(--status-red)', fontSize: 11 }}
              />
              <Area
                type="monotone"
                dataKey="cash_balance"
                name="Projected Cash"
                stroke="var(--status-teal)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#mirageCashForecastGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
};
