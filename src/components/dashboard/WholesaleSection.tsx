import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Users, ShieldAlert, Clock } from 'lucide-react';
import { OwnerWholesaleData } from '../../types';
import { formatTaka, formatPct, t } from './dashboardUtils';

interface WholesaleSectionProps {
  wholesaleData: OwnerWholesaleData | null;
  onDrill: (metric: string) => void;
  isBn?: boolean;
}

export const WholesaleSection: React.FC<WholesaleSectionProps> = ({
  wholesaleData,
  onDrill,
  isBn = false,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  if (!wholesaleData) return null;

  const {
    net_sales,
    gross_profit,
    margin_pct,
    active_accounts,
    average_order,
    risk_adjusted_margin,
    sales_concentration,
    receivable_exposure,
    reorder_watch,
  } = wholesaleData;

  return (
    <section
      id="section-wholesale"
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
          <h2 className="text-[14px] font-bold text-[var(--text)]">{t('Wholesale & B2B', isBn)}</h2>
          <span className="text-[12px] font-num text-[var(--text-secondary)]">
            Sales: <strong className="text-[var(--text)]">{formatTaka(net_sales, isBn)}</strong> · GP Margin:{' '}
            <strong className="text-[var(--status-green)]">{formatPct(margin_pct, isBn)}</strong> · Risk-Adj:{' '}
            <strong className="text-[var(--accent)]">
              {formatTaka(risk_adjusted_margin.risk_adjusted_margin, isBn)} ({formatPct(risk_adjusted_margin.margin_pct, isBn)})
            </strong>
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
          {/* Top Metrics Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Wholesale Net Sales</div>
              <div className="font-num text-[17px] font-bold text-[var(--text)] mt-1">{formatTaka(net_sales, isBn)}</div>
            </div>
            <div className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Gross Profit ({formatPct(margin_pct, isBn)})</div>
              <div className="font-num text-[17px] font-bold text-[var(--status-green)] mt-1">{formatTaka(gross_profit, isBn)}</div>
            </div>
            <div className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Active B2B Accounts</div>
              <div className="font-num text-[17px] font-bold text-[var(--text)] mt-1">{active_accounts}</div>
            </div>
            <div className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Average Order Size</div>
              <div className="font-num text-[17px] font-bold text-[var(--text)] mt-1">{formatTaka(average_order, isBn)}</div>
            </div>
            <div className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)] col-span-2 lg:col-span-1">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Risk-Adjusted Margin</div>
              <div className="font-num text-[17px] font-bold text-[var(--accent)] mt-1">
                {formatTaka(risk_adjusted_margin.risk_adjusted_margin, isBn)}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-num">
                Carry −{formatTaka(risk_adjusted_margin.credit_carrying_cost, isBn)} · Rate {risk_adjusted_margin.financing_rate}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Sales Concentration */}
            <div className="border border-[var(--border)] rounded-lg overflow-hidden">
              <div className="px-3 py-2 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center justify-between">
                <span className="text-[12.5px] font-bold text-[var(--text)] inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[var(--accent)]" /> Revenue Concentration
                </span>
                <button
                  type="button"
                  onClick={() => onDrill('customer_receivables')}
                  className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  All Accounts
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="dense-table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th className="text-right">Sales</th>
                      <th className="text-right">Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales_concentration.map((c) => (
                      <tr key={c.customer_id}>
                        <td>
                          <div className="font-semibold">{c.customer_name}</div>
                          <div className="text-[11px] text-[var(--text-secondary)] font-num">{c.phone}</div>
                        </td>
                        <td className="text-right font-num font-bold">{formatTaka(c.sales, isBn)}</td>
                        <td className="text-right font-num">{formatPct(c.share_pct, isBn)}</td>
                      </tr>
                    ))}
                    {sales_concentration.length === 0 && (
                      <tr>
                        <td colSpan={3} className="text-center text-[var(--text-secondary)] py-5">
                          No wholesale sales in this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Receivable Exposure */}
            <div className="border border-[var(--border)] rounded-lg overflow-hidden">
              <div className="px-3 py-2 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center justify-between">
                <span className="text-[12.5px] font-bold text-[var(--text)] inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[var(--status-amber)]" /> B2B Credit Exposure
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="dense-table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th className="text-right">Balance</th>
                      <th className="text-right">Overdue</th>
                      <th className="text-right">Limit Used</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receivable_exposure.map((r) => (
                      <tr key={r.customer_id}>
                        <td className="font-semibold">{r.customer_name}</td>
                        <td className="text-right font-num font-bold">{formatTaka(r.receivable, isBn)}</td>
                        <td className="text-right font-num text-[var(--status-red)] font-semibold">
                          {formatTaka(r.overdue, isBn)}
                        </td>
                        <td
                          className={`text-right font-num font-bold ${
                            r.limit_utilization_pct >= 100
                              ? 'text-[var(--status-red)]'
                              : r.limit_utilization_pct >= 80
                              ? 'text-[var(--status-amber)]'
                              : 'text-[var(--status-green)]'
                          }`}
                        >
                          {formatPct(r.limit_utilization_pct, isBn)}
                        </td>
                      </tr>
                    ))}
                    {receivable_exposure.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center text-[var(--text-secondary)] py-5">
                          No open wholesale receivables.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Reorder Cadence Watch */}
            <div className="border border-[var(--border)] rounded-lg overflow-hidden">
              <div className="px-3 py-2 bg-[var(--surface-sunken)] border-b border-[var(--border)]">
                <span className="text-[12.5px] font-bold text-[var(--text)] inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[var(--accent)]" /> Reorder Cadence Watch
                </span>
              </div>
              <div className="divide-y divide-[var(--border)]">
                {reorder_watch.map((rw) => (
                  <div key={rw.customer_id} className="p-2.5 flex items-center justify-between gap-2 text-[12px]">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--text)] truncate">{rw.customer_name}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] font-num">
                        {rw.days_since_last_order}d ago · Cadence:{' '}
                        {rw.typical_interval_days > 0 ? `${rw.typical_interval_days}d` : 'First order'}
                      </div>
                    </div>
                    <div className="text-right font-num shrink-0">
                      <div className="font-bold text-[var(--text)]">{formatTaka(rw.avg_order_value, isBn)}</div>
                      {rw.overdue_reorder_days > 0 && (
                        <div className="text-[11px] font-semibold text-[var(--status-amber)]">
                          +{rw.overdue_reorder_days}d overdue
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {reorder_watch.length === 0 && (
                  <div className="p-5 text-center text-[12px] text-[var(--text-secondary)]">
                    No repeat wholesale accounts overdue for reorder.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
