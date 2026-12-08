import React from 'react';
import { Truck, Clock, AlertTriangle } from 'lucide-react';
import { OwnerCourierData } from '../../types';
import { formatTaka, formatPct, t } from './dashboardUtils';

interface CourierCodSectionProps {
  courierData: OwnerCourierData | null;
  onDrill: (metric: string) => void;
  isBn?: boolean;
}

export const CourierCodSection: React.FC<CourierCodSectionProps> = ({
  courierData,
  onDrill,
  isBn = false,
}) => {
  if (!courierData) return null;

  const {
    pipeline,
    by_provider,
    aging_delivered_unsettled,
    settlement_lag,
    performance,
    variance_tracking,
  } = courierData;

  return (
    <section id="section-courier" className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-bold text-[var(--text)]">
            {t('Courier & COD Control', isBn)}
          </h2>
          <p className="text-[11.5px] text-[var(--text-secondary)]">
            Expected net payout = Gross delivered COD − courier delivery & COD fees
          </p>
        </div>
        <button
          type="button"
          onClick={() => onDrill('courier_cod')}
          className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline cursor-pointer self-start"
        >
          Drill Unsettled COD Parcels →
        </button>
      </div>

      {/* COD Funnel Pipeline */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
          <div className="text-[11px] font-semibold text-[var(--text-secondary)]">In Transit ({pipeline.booked_in_transit_count} parcels)</div>
          <div className="font-num text-[17px] font-bold text-[var(--text)] mt-1">
            {formatTaka(pipeline.booked_in_transit_cod, isBn)}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
          <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Delivered Unsettled Gross ({pipeline.delivered_unsettled_count})</div>
          <div className="font-num text-[17px] font-bold text-[var(--text)] mt-1">
            {formatTaka(pipeline.delivered_unsettled_gross, isBn)}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
          <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Expected Deductions</div>
          <div className="font-num text-[17px] font-bold text-[var(--status-red)] mt-1">
            −{formatTaka(pipeline.expected_deductions, isBn)}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--accent)]">
          <div className="text-[11px] font-semibold text-[var(--accent)]">Net Expected Remittance</div>
          <div className="font-num text-[17px] font-bold text-[var(--accent)] mt-1">
            {formatTaka(pipeline.net_expected_remittance, isBn)}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
          <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Settled Payouts Posted</div>
          <div className="font-num text-[17px] font-bold text-[var(--status-green)] mt-1">
            {formatTaka(pipeline.settled_received_total, isBn)}
          </div>
        </div>
      </div>

      {/* Multi-Provider Comparison + Aging + SLA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center justify-between">
            <span className="text-[13px] font-bold text-[var(--text)] flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[var(--accent)]" /> Provider Performance & Cost
            </span>
            <span className="text-[11px] font-num text-[var(--text-secondary)]">
              Success {formatPct(performance.delivery_success_rate, isBn)} · RTO {formatPct(performance.rto_rate, isBn)} ({performance.rto_count})
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="dense-table">
              <thead>
                <tr>
                  <th>Provider</th>
                  <th className="text-right">Parcels</th>
                  <th className="text-right">Delivered</th>
                  <th className="text-right">RTO Rate</th>
                  <th className="text-right">Avg Cost</th>
                  <th className="text-right">Unsettled COD</th>
                </tr>
              </thead>
              <tbody>
                {by_provider.map((p) => (
                  <tr key={p.provider}>
                    <td className="font-semibold">{p.label}</td>
                    <td className="text-right font-num">{p.total_parcels}</td>
                    <td className="text-right font-num text-[var(--status-green)] font-semibold">
                      {p.delivered_count} ({formatPct(p.success_rate_pct, isBn)})
                    </td>
                    <td className="text-right font-num text-[var(--status-amber)]">
                      {formatPct(p.rto_rate_pct, isBn)}
                    </td>
                    <td className="text-right font-num">
                      {p.avg_cost_per_parcel !== null ? formatTaka(p.avg_cost_per_parcel, isBn) : '—'}
                    </td>
                    <td className="text-right font-num font-bold">{formatTaka(p.unsettled_net_cod, isBn)}</td>
                  </tr>
                ))}
                {by_provider.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center text-[var(--text-secondary)] py-6">
                      No courier bookings recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[var(--accent)]" /> Delivered Unsettled Aging & SLA
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
            <div className="p-2 rounded bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">0–3 Days</div>
              <div className="font-num font-bold text-[var(--status-green)]">{formatTaka(aging_delivered_unsettled.d0_3, isBn)}</div>
            </div>
            <div className="p-2 rounded bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">4–7 Days</div>
              <div className="font-num font-bold text-[var(--status-amber)]">{formatTaka(aging_delivered_unsettled.d4_7, isBn)}</div>
            </div>
            <div className="p-2 rounded bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">8–14 Days</div>
              <div className="font-num font-bold text-[var(--status-red)]">{formatTaka(aging_delivered_unsettled.d8_14, isBn)}</div>
            </div>
            <div className="p-2 rounded bg-[var(--surface-sunken)]">
              <div className="text-[11px] text-[var(--text-secondary)]">15+ Days</div>
              <div className="font-num font-bold text-[var(--status-red)]">{formatTaka(aging_delivered_unsettled.d15_plus, isBn)}</div>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border)] space-y-1.5 text-[12px]">
            <div className="font-semibold text-[var(--text)]">Settlement Payout Lag vs 2.0d Promise</div>
            {settlement_lag.map((s) => (
              <div key={s.courier_id} className="flex justify-between">
                <span className="text-[var(--text-secondary)]">{s.courier_name} ({s.settled_count} batches)</span>
                <span className="font-num font-semibold text-[var(--text)]">
                  {s.avg_lag_days !== null ? `${s.avg_lag_days}d avg` : 'No settled batches yet'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Settlement Variances */}
      {variance_tracking.length > 0 && (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--status-amber)]" />
            <h3 className="text-[13px] font-bold text-[var(--text)]">Settlement Batch Reconciliation & Variances</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="dense-table">
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Courier</th>
                  <th>Date</th>
                  <th className="text-right">Expected Net</th>
                  <th className="text-right">Remitted</th>
                  <th className="text-right">Variance</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {variance_tracking.map((v) => (
                  <tr key={v.batch_id}>
                    <td className="font-num font-semibold">{v.batch_number}</td>
                    <td>{v.courier_name}</td>
                    <td className="font-num">{v.settlement_date}</td>
                    <td className="text-right font-num">{formatTaka(v.expected_net, isBn)}</td>
                    <td className="text-right font-num font-bold">{formatTaka(v.actual_remitted, isBn)}</td>
                    <td
                      className={`text-right font-num font-bold ${
                        Math.abs(v.variance_amount) > 10 ? 'text-[var(--status-red)]' : 'text-[var(--status-green)]'
                      }`}
                    >
                      {formatTaka(v.variance_amount, isBn)}
                    </td>
                    <td className="text-[var(--text-secondary)]">{v.reason_code}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
