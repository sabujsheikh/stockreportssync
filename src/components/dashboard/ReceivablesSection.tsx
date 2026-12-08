import React from 'react';
import { FileCheck, AlertOctagon, Clock, Info } from 'lucide-react';
import { OwnerReceivablesData } from '../../types';
import { formatTaka, formatPct, t } from './dashboardUtils';

interface ReceivablesSectionProps {
  receivablesData: OwnerReceivablesData | null;
  onDrill: (metric: string) => void;
  isBn?: boolean;
}

export const ReceivablesSection: React.FC<ReceivablesSectionProps> = ({
  receivablesData,
  onDrill,
  isBn = false,
}) => {
  if (!receivablesData) return null;

  const {
    aging,
    top_overdue,
    credit_limit_breaches,
    scheduled_collections,
    metrics,
    cheques,
    unapplied_advances,
  } = receivablesData;

  const buckets = [
    { label: 'Current', amount: aging.current, cls: 'text-[var(--status-green)]' },
    { label: '1–30 Days', amount: aging.d1_30, cls: 'text-[var(--status-amber)]' },
    { label: '31–60 Days', amount: aging.d31_60, cls: 'text-[var(--status-amber)]' },
    { label: '61–90 Days', amount: aging.d61_90, cls: 'text-[var(--status-red)]' },
    { label: '90+ Days', amount: aging.d90_plus, cls: 'text-[var(--status-red)]' },
  ];

  return (
    <section id="section-receivables" className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-bold text-[var(--text)]">
            {t('Customer Receivables & Credit', isBn)}
          </h2>
          <p className="text-[11.5px] text-[var(--text-secondary)]">
            Direct customer credit accounts only (Courier COD clearing & anonymous walk-in excluded)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onDrill('customer_receivables')}
          className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline cursor-pointer self-start"
        >
          Drill Customer A/R Ledger →
        </button>
      </div>

      {/* Key Metrics + Aging Buckets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)]">Receivables Aging Breakdown</h3>
            <span className="font-num text-[13px] font-bold text-[var(--text)]">
              Total Open: {formatTaka(aging.total_open, isBn)} · Overdue:{' '}
              <span className="text-[var(--status-red)]">{formatTaka(aging.total_overdue, isBn)}</span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {buckets.map((b) => (
              <div key={b.label} className="p-2.5 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">{b.label}</div>
                <div className={`font-num text-[14.5px] font-bold mt-1 ${b.cls}`}>
                  {formatTaka(b.amount, isBn)}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--border)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
            <div>
              <span className="text-[11px] text-[var(--text-secondary)] block">DSO (Countback · Credit Only)</span>
              <strong className="font-num text-[14px] text-[var(--text)]">
                {metrics.dso_countback !== null ? `${metrics.dso_countback} days` : 'Insufficient history'}
              </strong>
            </div>
            <div>
              <span className="text-[11px] text-[var(--text-secondary)] block">Collection Effectiveness (CEI)</span>
              <strong className="font-num text-[14px] text-[var(--status-green)]">
                {metrics.cei_pct !== null ? formatPct(metrics.cei_pct, isBn) : 'N/A'}
              </strong>
            </div>
            <div>
              <span className="text-[11px] text-[var(--text-secondary)] block">Scheduled 0–30 Days</span>
              <strong className="font-num text-[14px] text-[var(--accent)]">
                {formatTaka(scheduled_collections.in_7d + scheduled_collections.in_14d + scheduled_collections.in_30d, isBn)}
              </strong>
            </div>
            <div>
              <span className="text-[11px] text-[var(--text-secondary)] block">Unapplied Customer Advances</span>
              <strong className="font-num text-[14px] text-[var(--status-teal)]">
                {formatTaka(unapplied_advances.total_amount, isBn)}
              </strong>
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-secondary)]">{aging.terms_basis_note}</p>
        </div>

        {/* Cheque Control Honest State + Expected Schedule */}
        <div className="lg:col-span-5 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <h3 className="text-[13.5px] font-bold text-[var(--text)] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[var(--accent)]" /> Expected Collection Schedule
          </h3>
          <div className="divide-y divide-[var(--border)] text-[12px]">
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--status-red)] font-semibold">Past Due / Collect Immediately</span>
              <span className="font-num font-bold text-[var(--status-red)]">{formatTaka(scheduled_collections.overdue, isBn)}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">Due Within 7 Days</span>
              <span className="font-num font-semibold text-[var(--text)]">{formatTaka(scheduled_collections.in_7d, isBn)}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">Due Days 8–14</span>
              <span className="font-num font-semibold text-[var(--text)]">{formatTaka(scheduled_collections.in_14d, isBn)}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--text-secondary)]">Due Days 15–30</span>
              <span className="font-num font-semibold text-[var(--text)]">{formatTaka(scheduled_collections.in_30d, isBn)}</span>
            </div>
          </div>

          {!cheques.supported ? (
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)] text-[11.5px] text-[var(--text-secondary)] flex items-start gap-2">
              <Info className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[var(--text)]">Post-Dated Cheque Control Not Configured</div>
                <div>{cheques.unavailable_reason}</div>
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)] text-[12px] flex justify-between">
              <span>Cheques Held ({cheques.held_count})</span>
              <span className="font-num font-bold">{formatTaka(cheques.held_amount, isBn)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Overdue Customer Accounts + Credit Breaches */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center justify-between">
            <span className="text-[13px] font-bold text-[var(--text)] flex items-center gap-1.5">
              <FileCheck className="w-4 h-4 text-[var(--accent)]" /> Customer Open Balances
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="dense-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th className="text-right">Balance</th>
                  <th className="text-right">Overdue</th>
                  <th className="text-right">Age</th>
                  <th className="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {top_overdue.map((c) => (
                  <tr key={c.customer_id}>
                    <td>
                      <div className="font-semibold">{c.customer_name}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] font-num">{c.phone}</div>
                    </td>
                    <td className="text-right font-num font-bold">{formatTaka(c.balance, isBn)}</td>
                    <td className="text-right font-num text-[var(--status-red)] font-semibold">
                      {formatTaka(c.overdue_amount, isBn)}
                    </td>
                    <td className="text-right font-num">{c.oldest_due_days}d</td>
                    <td className="text-center">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          c.overdue_amount > 0 ? 'pill-red' : 'pill-green'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {top_overdue.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-[var(--text-secondary)] py-6">
                      Zero open direct customer receivables.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center justify-between">
            <span className="text-[13px] font-bold text-[var(--text)] flex items-center gap-1.5">
              <AlertOctagon className="w-4 h-4 text-[var(--status-red)]" /> Credit Limit Breaches & Advances
            </span>
            <span className="text-[11px] font-num font-semibold text-[var(--text-secondary)]">
              {credit_limit_breaches.length} breached
            </span>
          </div>
          {credit_limit_breaches.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="dense-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th className="text-right">Balance</th>
                    <th className="text-right">Limit</th>
                    <th className="text-right">Excess</th>
                  </tr>
                </thead>
                <tbody>
                  {credit_limit_breaches.map((b) => (
                    <tr key={b.customer_id}>
                      <td className="font-semibold">{b.customer_name}</td>
                      <td className="text-right font-num font-bold">{formatTaka(b.balance, isBn)}</td>
                      <td className="text-right font-num">{formatTaka(b.credit_limit, isBn)}</td>
                      <td className="text-right font-num font-bold text-[var(--status-red)]">
                        +{formatTaka(b.breach_amount, isBn)} ({formatPct(b.utilization_pct, isBn)})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-4 space-y-3 text-[12px]">
              <div className="text-[var(--status-green)] font-semibold">
                No customer accounts currently exceed policy credit limits.
              </div>
              {unapplied_advances.count > 0 && (
                <div className="pt-2 border-t border-[var(--border)]">
                  <div className="font-semibold text-[var(--text)] mb-1">
                    Unapplied Customer Advances ({unapplied_advances.count} accounts · Liability 2020)
                  </div>
                  <div className="space-y-1">
                    {unapplied_advances.customers.map((ua) => (
                      <div key={ua.customer_id} className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">{ua.customer_name}</span>
                        <span className="font-num font-semibold text-[var(--status-teal)]">
                          {formatTaka(ua.amount, isBn)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
