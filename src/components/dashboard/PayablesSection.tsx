import React from 'react';
import { Calendar, Ship, Globe2, PackageCheck } from 'lucide-react';
import { OwnerPayablesData } from '../../types';
import { formatTaka, formatPct, t } from './dashboardUtils';

interface PayablesSectionProps {
  payablesData: OwnerPayablesData | null;
  onDrill: (metric: string) => void;
  isBn?: boolean;
}

export const PayablesSection: React.FC<PayablesSectionProps> = ({
  payablesData,
  onDrill,
  isBn = false,
}) => {
  if (!payablesData) return null;

  const {
    aging,
    due_calendar,
    top_suppliers,
    import_pipeline,
    open_po_commitments_bdt,
    landed_cost_breakdown,
    advances_to_suppliers,
    fx_exposure,
    dpo,
  } = payablesData;

  const calendarWindows = [
    { label: 'Overdue', amount: due_calendar.overdue, cls: 'text-[var(--status-red)]' },
    { label: 'Due 0–7d', amount: due_calendar.d0_7, cls: 'text-[var(--status-amber)]' },
    { label: 'Due 8–14d', amount: due_calendar.d8_14, cls: 'text-[var(--accent)]' },
    { label: 'Due 15–30d', amount: due_calendar.d15_30, cls: 'text-[var(--text)]' },
    { label: '30+ Days', amount: due_calendar.d30_plus, cls: 'text-[var(--status-green)]' },
  ];

  return (
    <section id="section-payables" className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-bold text-[var(--text)]">
            {t('Supplier Payables, Imports & FX', isBn)}
          </h2>
          <p className="text-[11.5px] text-[var(--text-secondary)]">
            Trade supplier A/P separated strictly from Supplier Advances and Open PO Commitments
          </p>
        </div>
        <button
          type="button"
          onClick={() => onDrill('supplier_payables')}
          className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline cursor-pointer self-start"
        >
          Drill Supplier Payables →
        </button>
      </div>

      {/* Due Calendar + Summary Separation Strip */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-[13.5px] font-bold text-[var(--text)] flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[var(--accent)]" /> Supplier Due Calendar
          </h3>
          <span className="font-num text-[12.5px] font-semibold text-[var(--text-secondary)]">
            Trade A/P: <strong className="text-[var(--text)]">{formatTaka(aging.total_open, isBn)}</strong> · Advances:{' '}
            <strong className="text-[var(--status-teal)]">{formatTaka(advances_to_suppliers.total_amount, isBn)}</strong> · Open POs:{' '}
            <strong className="text-[var(--accent)]">{formatTaka(open_po_commitments_bdt, isBn)}</strong> · DPO:{' '}
            <strong className="text-[var(--text)]">{dpo !== null ? `${dpo}d` : 'N/A'}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {calendarWindows.map((w) => (
            <div key={w.label} className="p-2.5 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">{w.label}</div>
              <div className={`font-num text-[14.5px] font-bold mt-1 ${w.cls}`}>
                {formatTaka(w.amount, isBn)}
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">{aging.terms_basis_note}</p>
      </div>

      {/* Top Suppliers + Import Pipeline & Landed Cost + FX Exposure */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-b border-[var(--border)]">
            <h3 className="text-[13px] font-bold text-[var(--text)]">Top Supplier Payables</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="dense-table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th className="text-right">Balance</th>
                  <th className="text-right">Due 7d</th>
                  <th className="text-right">Share</th>
                </tr>
              </thead>
              <tbody>
                {top_suppliers.map((s) => (
                  <tr key={s.supplier_id}>
                    <td>
                      <div className="font-semibold">{s.supplier_name}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] font-num">{s.currency}</div>
                    </td>
                    <td className="text-right font-num font-bold">{formatTaka(s.balance, isBn)}</td>
                    <td className="text-right font-num text-[var(--status-amber)] font-semibold">
                      {formatTaka(s.due_in_7d, isBn)}
                    </td>
                    <td className="text-right font-num">{formatPct(s.share_pct, isBn)}</td>
                  </tr>
                ))}
                {top_suppliers.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-[var(--text-secondary)] py-6">
                      Zero unpaid supplier balances.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Import Pipeline & Landed Cost Breakdown */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <h3 className="text-[13.5px] font-bold text-[var(--text)] flex items-center gap-1.5">
            <Ship className="w-4 h-4 text-[var(--accent)]" /> Import PO Pipeline & Landed Cost
          </h3>
          <div className="divide-y divide-[var(--border)] text-[12px]">
            {import_pipeline.map((stage) => (
              <div key={stage.stage} className="py-1.5 flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[var(--text)]">{stage.label}</span>
                  <span className="text-[11px] text-[var(--text-secondary)] font-num ml-1.5">({stage.count})</span>
                </div>
                <span className="font-num font-bold text-[var(--text)]">{formatTaka(stage.value_bdt, isBn)}</span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--border)] space-y-1 text-[11.5px]">
            <div className="font-bold text-[var(--text)] flex items-center gap-1">
              <PackageCheck className="w-3.5 h-3.5 text-[var(--status-teal)]" /> Landed Cost Overhead ({formatPct(landed_cost_breakdown.landed_overhead_pct, isBn)})
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">FOB Perfume Subtotal</span>
              <span className="font-num font-semibold">{formatTaka(landed_cost_breakdown.fob_subtotal_bdt, isBn)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Air/Sea Freight & Shipping</span>
              <span className="font-num font-semibold">{formatTaka(landed_cost_breakdown.freight_total_bdt, isBn)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Customs Duty & Clearance</span>
              <span className="font-num font-semibold">{formatTaka(landed_cost_breakdown.customs_duty_total_bdt, isBn)}</span>
            </div>
          </div>
        </div>

        {/* FX Exposure & Supplier Advances */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <h3 className="text-[13.5px] font-bold text-[var(--text)] flex items-center gap-1.5">
            <Globe2 className="w-4 h-4 text-[var(--accent)]" /> Foreign Currency (FX) Exposure
          </h3>
          {fx_exposure.length === 0 ? (
            <div className="py-5 text-center text-[12px] text-[var(--text-secondary)]">
              No open foreign-currency payables or PO commitments.
            </div>
          ) : (
            <div className="space-y-2.5">
              {fx_exposure.map((fx) => (
                <div key={fx.currency} className="p-2.5 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)] text-[12px]">
                  <div className="flex items-center justify-between font-bold text-[var(--text)]">
                    <span>{fx.currency} Exposure</span>
                    <span className="font-num">@ {fx.fx_rate} BDT</span>
                  </div>
                  <div className="mt-1 flex justify-between text-[11.5px]">
                    <span className="text-[var(--text-secondary)]">Open A/P ({fx.amount_fc.toLocaleString()} {fx.currency})</span>
                    <span className="font-num font-semibold">{formatTaka(fx.amount_bdt, isBn)}</span>
                  </div>
                  {fx.open_po_bdt > 0 && (
                    <div className="flex justify-between text-[11.5px]">
                      <span className="text-[var(--text-secondary)]">Open POs ({fx.open_po_fc.toLocaleString()} {fx.currency})</span>
                      <span className="font-num font-semibold">{formatTaka(fx.open_po_bdt, isBn)}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {advances_to_suppliers.total_amount > 0 && (
            <div className="pt-2 border-t border-[var(--border)] space-y-1 text-[11.5px]">
              <div className="font-bold text-[var(--text)]">Prepayments to Suppliers (Asset 1120)</div>
              {advances_to_suppliers.suppliers.map((a) => (
                <div key={a.supplier_id} className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">{a.supplier_name}</span>
                  <span className="font-num font-semibold text-[var(--status-teal)]">
                    {formatTaka(a.amount, isBn)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
