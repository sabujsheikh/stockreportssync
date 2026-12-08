import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ChevronDown, ChevronUp, Crown, Award, AlertTriangle, Factory, Calendar } from 'lucide-react';
import { OwnerIntelligenceData } from '../../types';
import { formatTaka, formatCompactTaka, formatPct, t } from './dashboardUtils';

interface IntelligenceSectionProps {
  intelligenceData: OwnerIntelligenceData | null;
  onOpenAllTimeSales?: () => void;
  isBn?: boolean;
}

export const IntelligenceSection: React.FC<IntelligenceSectionProps> = ({
  intelligenceData,
  onOpenAllTimeSales,
  isBn = false,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  if (!intelligenceData) return null;

  const {
    top_retail_products,
    top_brands,
    top_customers,
    risk_customers,
    top_suppliers,
    seasonality_monthly,
    all_time_summary,
  } = intelligenceData;

  return (
    <section
      id="section-intelligence"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen(!isOpen);
          }
        }}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-[var(--surface-sunken)] border-b border-[var(--border)] cursor-pointer hover:bg-[var(--surface-hover)] transition-colors"
      >
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-[14px] font-bold text-[var(--text)]">
            {t('Customer, Supplier & Seasonality Intelligence', isBn)}
          </h2>
          <span className="text-[12px] font-num text-[var(--text-secondary)]">
            All-Time Orders: <strong className="text-[var(--text)]">{all_time_summary.total_orders}</strong> · Lifetime Rev:{' '}
            <strong className="text-[var(--accent)]">{formatCompactTaka(all_time_summary.total_revenue, isBn)}</strong>
          </span>
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
        )}
      </div>

      {isOpen && (
        <div className="p-4 space-y-4">
          {/* 12-Month Seasonality + Scoped All-Time Historical Bar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 p-4 rounded-xl border border-[var(--border)] space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[13.5px] font-bold text-[var(--text)] flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[var(--accent)]" /> 12-Month Revenue Seasonality (Retail vs Wholesale)
                </h3>
                {all_time_summary.peak_month && (
                  <span className="text-[11px] font-num text-[var(--text-secondary)]">
                    Peak: <strong className="text-[var(--status-green)]">{all_time_summary.peak_month.label}</strong> ({formatCompactTaka(all_time_summary.peak_month.revenue, isBn)})
                  </span>
                )}
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={seasonality_monthly} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} stroke="var(--border)" />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} stroke="var(--border)" tickFormatter={(v) => formatCompactTaka(v, isBn)} />
                    <Tooltip
                      formatter={(val: any, name: any) => [formatTaka(Number(val || 0), isBn), String(name)]}
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                        fontSize: '12px',
                        borderRadius: '8px',
                      }}
                    />
                    <Bar dataKey="retail_sales" name="Retail Sales" stackId="a" fill="var(--accent)" />
                    <Bar dataKey="wholesale_sales" name="Wholesale Sales" stackId="a" fill="var(--accent-secondary)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Scoped All-Time Summary Card */}
            <div className="lg:col-span-4 p-4 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border)] flex flex-col justify-between gap-3">
              <div>
                <h3 className="text-[13.5px] font-bold text-[var(--text)]">Lifetime Cumulative History</h3>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-num">
                  {all_time_summary.first_order_date || '—'} to {all_time_summary.latest_order_date || 'Today'}
                </p>
                <div className="mt-3 space-y-2 text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Lifetime Net Revenue</span>
                    <strong className="font-num text-[var(--text)]">{formatTaka(all_time_summary.total_revenue, isBn)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Lifetime Gross Profit</span>
                    <strong className="font-num text-[var(--status-green)]">{formatTaka(all_time_summary.total_gross_profit, isBn)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Retail / Wholesale Split</span>
                    <strong className="font-num">
                      {formatCompactTaka(all_time_summary.retail_revenue, isBn)} / {formatCompactTaka(all_time_summary.wholesale_revenue, isBn)}
                    </strong>
                  </div>
                </div>
              </div>
              {onOpenAllTimeSales && (
                <button
                  type="button"
                  onClick={onOpenAllTimeSales}
                  className="w-full py-2 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-[12px] font-semibold cursor-pointer hover:opacity-90"
                >
                  Load All-Time into Sales Analytics ↑
                </button>
              )}
            </div>
          </div>

          {/* Top Products, Brands, Customers, High-RTO Risk, Top Suppliers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-[var(--border)] rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-[var(--accent-secondary)]" />
                <h3 className="text-[13px] font-bold text-[var(--text)]">Top Retail Perfumes & Brands (Period)</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="dense-table">
                  <thead>
                    <tr>
                      <th>Perfume</th>
                      <th className="text-right">Units</th>
                      <th className="text-right">Revenue</th>
                      <th className="text-right">GP %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top_retail_products.slice(0, 6).map((p) => (
                      <tr key={p.product_id}>
                        <td>
                          <div className="font-semibold">{p.name}</div>
                          <div className="text-[11px] text-[var(--text-secondary)] font-num">{p.sku} · {p.brand}</div>
                        </td>
                        <td className="text-right font-num">{p.units_sold}</td>
                        <td className="text-right font-num font-bold">{formatTaka(p.revenue, isBn)}</td>
                        <td className="text-right font-num text-[var(--status-green)] font-semibold">{formatPct(p.margin_pct, isBn)}</td>
                      </tr>
                    ))}
                    {top_retail_products.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center text-[var(--text-secondary)] py-5">
                          No retail SKU sales in selected window.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {top_brands.length > 0 && (
                <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-t border-[var(--border)] flex items-center gap-3 flex-wrap text-[11.5px]">
                  <span className="font-bold text-[var(--text)] inline-flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-[var(--accent)]" /> Brands:
                  </span>
                  {top_brands.slice(0, 4).map((b) => (
                    <span key={b.brand} className="font-num text-[var(--text-secondary)]">
                      <strong className="text-[var(--text)]">{b.brand}</strong> ({formatPct(b.share_pct, isBn)})
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="border border-[var(--border)] rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center justify-between">
                  <h3 className="text-[13px] font-bold text-[var(--text)]">Top Customers & High-RTO Watch</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="dense-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th className="text-right">Orders</th>
                        <th className="text-right">Total Spent</th>
                        <th className="text-right">Open Due</th>
                      </tr>
                    </thead>
                    <tbody>
                      {top_customers.slice(0, 5).map((c) => (
                        <tr key={c.customer_id}>
                          <td>
                            <div className="font-semibold">{c.name}</div>
                            <div className="text-[11px] text-[var(--text-secondary)] font-num">{c.customer_type} · {c.phone}</div>
                          </td>
                          <td className="text-right font-num">{c.orders_count}</td>
                          <td className="text-right font-num font-bold">{formatTaka(c.total_spent, isBn)}</td>
                          <td className="text-right font-num text-[var(--status-amber)]">{formatTaka(c.outstanding_due, isBn)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {risk_customers.length > 0 && (
                  <div className="px-4 py-2 bg-[color-mix(in_srgb,var(--status-red)_8%,transparent)] border-t border-[var(--border)] text-[11.5px] flex items-center gap-2 flex-wrap">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--status-red)] shrink-0" />
                    <span className="font-semibold text-[var(--status-red)]">High-RTO / Cancellation Risk:</span>
                    {risk_customers.slice(0, 3).map((rc) => (
                      <span key={rc.customer_id} className="font-num text-[var(--text)]">
                        {rc.name} ({rc.rto_count} RTO / {rc.cancelled_count} canc.)
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-[var(--border)] rounded-xl overflow-hidden">
                <div className="px-4 py-2 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center gap-1.5">
                  <Factory className="w-4 h-4 text-[var(--accent)]" />
                  <h3 className="text-[13px] font-bold text-[var(--text)]">Top Import Suppliers</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="dense-table">
                    <thead>
                      <tr>
                        <th>Supplier</th>
                        <th className="text-right">POs</th>
                        <th className="text-right">Total Purchased</th>
                        <th className="text-right">Payable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {top_suppliers.slice(0, 4).map((s) => (
                        <tr key={s.supplier_id}>
                          <td>
                            <div className="font-semibold">{s.name}</div>
                            <div className="text-[11px] text-[var(--text-secondary)]">{s.country} · {s.currency}</div>
                          </td>
                          <td className="text-right font-num">{s.po_count}</td>
                          <td className="text-right font-num font-bold">{formatTaka(s.total_purchased_bdt, isBn)}</td>
                          <td className="text-right font-num">{formatTaka(s.outstanding_payable_bdt, isBn)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
