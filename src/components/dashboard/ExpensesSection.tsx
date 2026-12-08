import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Receipt, TrendingDown } from 'lucide-react';
import { OwnerExpensesData } from '../../types';
import { formatTaka, formatCompactTaka, formatPct, t } from './dashboardUtils';

interface ExpensesSectionProps {
  expensesData: OwnerExpensesData | null;
  onDrill: (metric: string) => void;
  onNavigate: (path: string) => void;
  isBn?: boolean;
}

const EXP_COLORS = [
  'var(--accent)',
  'var(--status-amber)',
  'var(--status-red)',
  'var(--status-teal)',
  'var(--accent-secondary)',
  'var(--status-green)',
  'var(--status-gray)',
];

export const ExpensesSection: React.FC<ExpensesSectionProps> = ({
  expensesData,
  onDrill,
  onNavigate,
  isBn = false,
}) => {
  if (!expensesData) return null;

  const { period_total, expense_to_sales_pct, categories, monthly_trend, pnl_summary, budgets } = expensesData;

  return (
    <section id="section-expenses" className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-bold text-[var(--text)]">
            {t('Expenses, Margins & Budgets', isBn)}
          </h2>
          <p className="text-[11.5px] text-[var(--text-secondary)]">
            Operating expense breakdown from General Ledger & payroll, P&L margins, and expense budget tracking
          </p>
        </div>
        <button
          type="button"
          onClick={() => onDrill('expenses')}
          className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline cursor-pointer self-start"
        >
          Drill Operating Expenses →
        </button>
      </div>

      {/* P&L Margin Waterfall + Expense Composition Donut + 6-Month Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)] flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-[var(--accent)]" /> P&L Margin Waterfall
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('/accounting/reports')}
              className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Full P&L
            </button>
          </div>
          <div className="divide-y divide-[var(--border)] text-[12px]">
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">P&L Net Revenue</span>
              <span className="font-num font-bold text-[var(--text)]">{formatTaka(pnl_summary.net_revenue, isBn)}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">Cost of Goods Sold (COGS)</span>
              <span className="font-num text-[var(--status-red)] font-semibold">−{formatTaka(pnl_summary.cogs, isBn)}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="font-semibold text-[var(--text)]">Gross Profit ({formatPct(pnl_summary.gross_margin_pct, isBn)})</span>
              <span className="font-num font-bold text-[var(--status-green)]">{formatTaka(pnl_summary.gross_profit, isBn)}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">Operating Expenses</span>
              <span className="font-num text-[var(--status-red)] font-semibold">−{formatTaka(pnl_summary.operating_expenses, isBn)}</span>
            </div>
            <div className="py-2 flex justify-between font-bold">
              <span className="text-[var(--text)]">Operating / Net Profit ({formatPct(pnl_summary.net_margin_pct, isBn)})</span>
              <span className={`font-num ${pnl_summary.net_profit >= 0 ? 'text-[var(--status-green)]' : 'text-[var(--status-red)]'}`}>
                {formatTaka(pnl_summary.net_profit, isBn)}
              </span>
            </div>
          </div>
        </div>

        {/* Expense Composition Donut */}
        <div className="lg:col-span-4 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)]">Expense Composition</h3>
            <span className="font-num text-[12px] font-bold text-[var(--text)]">
              {formatTaka(period_total, isBn)}
              {expense_to_sales_pct !== null ? ` (${formatPct(expense_to_sales_pct, isBn)} of rev)` : ''}
            </span>
          </div>
          {categories.length === 0 ? (
            <div className="py-10 text-center text-[12px] text-[var(--text-secondary)]">
              No operating expenses recorded in selected period.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="w-32 h-32 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories}
                      dataKey="amount"
                      nameKey="label"
                      innerRadius={34}
                      outerRadius={56}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categories.map((_, idx) => (
                        <Cell key={idx} fill={EXP_COLORS[idx % EXP_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any) => formatTaka(Number(val || 0), isBn)}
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
              <div className="flex-1 w-full space-y-1.5 min-w-0">
                {categories.slice(0, 5).map((c, idx) => (
                  <div key={c.key} className="flex items-center justify-between gap-2 text-[11.5px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: EXP_COLORS[idx % EXP_COLORS.length] }}
                      />
                      <span className="truncate text-[var(--text)]">{c.label}</span>
                    </div>
                    <span className="font-num font-semibold text-[var(--text)] shrink-0">
                      {formatCompactTaka(c.amount, isBn)} ({formatPct(c.pct, isBn)})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 6-Month Expense Trend */}
        <div className="lg:col-span-4 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)] flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-[var(--status-amber)]" /> 6-Month Expense Trend
            </h3>
          </div>
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly_trend} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} stroke="var(--border)" />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} stroke="var(--border)" tickFormatter={(v) => formatCompactTaka(v, isBn)} />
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
                <Bar dataKey="expenses" name="Operating Expenses" fill="var(--status-amber)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Budgets vs Actual */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-[13px] font-bold text-[var(--text)]">Expense Budget Controls</h3>
          <button
            type="button"
            onClick={() => onNavigate('/accounting/expenses')}
            className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
          >
            Manage Budgets →
          </button>
        </div>
        {!budgets.configured ? (
          <p className="text-[12px] text-[var(--text-secondary)]">
            No monthly or daily expense budgets configured in Accounting → Expenses. Configure category caps to monitor variances here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {budgets.items.map((b) => (
              <div key={b.id} className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)] space-y-1.5 text-[12px]">
                <div className="flex justify-between font-semibold">
                  <span className="truncate">{b.category_name}</span>
                  <span
                    className={`font-num ${
                      b.status === 'exceeded'
                        ? 'text-[var(--status-red)]'
                        : b.status === 'near_budget'
                        ? 'text-[var(--status-amber)]'
                        : 'text-[var(--status-green)]'
                    }`}
                  >
                    {formatPct(b.used_pct, isBn)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, b.used_pct)}%`,
                      backgroundColor:
                        b.status === 'exceeded'
                          ? 'var(--status-red)'
                          : b.status === 'near_budget'
                          ? 'var(--status-amber)'
                          : 'var(--status-green)',
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-num text-[var(--text-secondary)]">
                  <span>Spent {formatTaka(b.spent_amount, isBn)}</span>
                  <span>Cap {formatTaka(b.budget_amount, isBn)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
