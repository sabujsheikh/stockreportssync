import React from 'react';
import {
  Wallet,
  Landmark,
  Smartphone,
  ShieldCheck,
  AlertTriangle,
  ChevronRight,
} from 'lucide-react';
import { OwnerFinancialPosition, OwnerScorecard } from '../../types';
import { formatTaka, t } from './dashboardUtils';

interface FinancialPositionSectionProps {
  position?: OwnerFinancialPosition;
  scorecard?: OwnerScorecard;
  onDrill: (metric: string) => void;
  onNavigate: (path: string) => void;
  isBn?: boolean;
}

export const FinancialPositionSection: React.FC<FinancialPositionSectionProps> = ({
  position,
  scorecard,
  onDrill,
  onNavigate,
  isBn = false,
}) => {
  if (!position) return null;

  const { cash_accounts, till_closing_status, assets, liabilities, equity } = position;
  const hasPendingClosing =
    till_closing_status.pending_submission_count > 0 ||
    till_closing_status.pending_approval_count > 0;

  return (
    <section id="section-position" className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-bold text-[var(--text)]">
            {t('Financial Position & Liquidity', isBn)}
          </h2>
          <p className="text-[11.5px] text-[var(--text-secondary)]">
            Point-in-time live balances as of right now (unaffected by the reporting period selector)
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/accounting/balance-sheet')}
          className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
        >
          Open Balance Sheet <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Point-in-time Cash, A/R, COD, A/P, Inventory Executive Strip */}
      {scorecard && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => onDrill('cash_balance')}
            className="text-left bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3.5 hover:border-[var(--accent)] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              {t('Cash & equivalents', isBn)}
            </div>
            <div className="text-[19px] font-bold text-[var(--text)] font-num mt-1">
              {formatTaka(scorecard.cash_and_equivalents.value, isBn)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] font-num mt-1">
              Cash {formatTaka(assets.cash_breakdown.cash_in_hand, isBn)} · Bank/MFS{' '}
              {formatTaka(assets.cash_breakdown.bank_deposits + assets.cash_breakdown.mfs_wallets, isBn)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onDrill('customer_receivables')}
            className="text-left bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3.5 hover:border-[var(--accent)] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              {t('Customer receivables', isBn)}
            </div>
            <div className="text-[19px] font-bold text-[var(--text)] font-num mt-1">
              {formatTaka(scorecard.customer_receivables.value, isBn)}
            </div>
            <div className="text-[11px] font-num mt-1">
              {scorecard.customer_receivables.overdue > 0 ? (
                <span className="text-[var(--status-red)] font-semibold">
                  Overdue: {formatTaka(scorecard.customer_receivables.overdue, isBn)}
                </span>
              ) : (
                <span className="text-[var(--status-green)] font-semibold">
                  All current ({scorecard.customer_receivables.count} accounts)
                </span>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onDrill('courier_cod')}
            className="text-left bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3.5 hover:border-[var(--accent)] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              {t('Courier COD awaiting', isBn)}
            </div>
            <div className="text-[19px] font-bold text-[var(--text)] font-num mt-1">
              {formatTaka(scorecard.courier_cod_awaiting.net_expected, isBn)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] font-num mt-1">
              Gross {formatTaka(scorecard.courier_cod_awaiting.gross_cod, isBn)} ({scorecard.courier_cod_awaiting.parcel_count} parcels)
            </div>
          </button>

          <button
            type="button"
            onClick={() => onDrill('supplier_payables')}
            className="text-left bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3.5 hover:border-[var(--accent)] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              {t('Supplier payables', isBn)}
            </div>
            <div className="text-[19px] font-bold text-[var(--text)] font-num mt-1">
              {formatTaka(scorecard.supplier_payables.value, isBn)}
            </div>
            <div className="text-[11px] font-num mt-1">
              {scorecard.supplier_payables.overdue > 0 ? (
                <span className="text-[var(--status-red)] font-semibold">
                  Overdue: {formatTaka(scorecard.supplier_payables.overdue, isBn)}
                </span>
              ) : (
                <span className="text-[var(--text-secondary)]">
                  Due 7d: {formatTaka(scorecard.supplier_payables.due_in_7d, isBn)}
                </span>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onDrill('inventory_cost')}
            className="text-left bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3.5 hover:border-[var(--accent)] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              {t('Inventory at cost', isBn)}
            </div>
            <div className="text-[19px] font-bold text-[var(--text)] font-num mt-1">
              {formatTaka(scorecard.inventory_at_cost.on_hand_cost, isBn)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] font-num mt-1">
              Avail {formatTaka(scorecard.inventory_at_cost.available_cost, isBn)} · In Transit{' '}
              {formatTaka(scorecard.inventory_at_cost.in_transit_cost, isBn)}
            </div>
          </button>
        </div>
      )}

      {/* Detailed Cash Accounts, Till Control & Current Assets vs Liabilities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Liquid Accounts + Till Status */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13.5px] font-bold text-[var(--text)]">Liquid Cash & MFS Wallets</h3>
            <span className="text-[12px] font-bold font-num text-[var(--accent)]">
              {formatTaka(assets.cash_and_equivalents, isBn)}
            </span>
          </div>

          <div className="divide-y divide-[var(--border)]">
            {cash_accounts.map((acc) => (
              <div key={acc.id} className="py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {acc.account_type === 'cash' ? (
                    <Wallet className="w-3.5 h-3.5 text-[var(--status-green)] shrink-0" />
                  ) : acc.account_type === 'bank' ? (
                    <Landmark className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                  ) : (
                    <Smartphone className="w-3.5 h-3.5 text-[var(--status-teal)] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium text-[var(--text)] truncate">{acc.name}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] font-num">
                      {acc.chart_code || '1010'} {acc.account_number ? `· ${acc.account_number}` : ''}
                    </div>
                  </div>
                </div>
                <span className="font-num text-[13px] font-bold text-[var(--text)] shrink-0">
                  {formatTaka(acc.balance, isBn)}
                </span>
              </div>
            ))}
          </div>

          <div
            className={`p-2.5 rounded-lg border text-[11.5px] flex items-center justify-between gap-2 ${
              hasPendingClosing
                ? 'bg-[color-mix(in_srgb,var(--status-amber)_10%,transparent)] border-[color-mix(in_srgb,var(--status-amber)_30%,transparent)] text-[var(--status-amber)]'
                : 'bg-[var(--surface-sunken)] border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            <div>
              <div className="font-semibold text-[var(--text)]">Daily Till Closing Control</div>
              <div className="font-num">
                {hasPendingClosing
                  ? `${till_closing_status.pending_submission_count} open · ${till_closing_status.pending_approval_count} pending approval (${formatTaka(till_closing_status.unverified_cash_amount, isBn)})`
                  : `All closed/approved (Last: ${till_closing_status.last_approved_date || 'N/A'})`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/accounting/daily-closing')}
              className="text-[11px] font-bold text-[var(--accent)] hover:underline shrink-0 cursor-pointer"
            >
              Till View
            </button>
          </div>
        </div>

        {/* Current Assets Snapshot */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)]">Current Assets Breakdown</h3>
            <span className="text-[13px] font-bold font-num text-[var(--status-green)]">
              {formatTaka(assets.total_current_assets, isBn)}
            </span>
          </div>
          <div className="divide-y divide-[var(--border)] text-[12.5px]">
            <div className="py-2 flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Cash, Bank & MFS Liquidity</span>
              <span className="font-num font-semibold text-[var(--text)]">
                {formatTaka(assets.cash_and_equivalents, isBn)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                Customer Credit A/R (1110)
                {!assets.customer_receivables_reconciled && (
                  <span title="GL vs Subledger variance" className="inline-flex">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--status-amber)]" />
                  </span>
                )}
              </span>
              <span className="font-num font-semibold text-[var(--text)]">
                {formatTaka(assets.customer_receivables, isBn)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                Courier COD Clearing (1100)
                {!assets.courier_cod_reconciled && (
                  <span title="GL vs Booking variance" className="inline-flex">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--status-amber)]" />
                  </span>
                )}
              </span>
              <span className="font-num font-semibold text-[var(--text)]">
                {formatTaka(assets.courier_cod_clearing, isBn)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Supplier Advances Paid (1120)</span>
              <span className="font-num font-semibold text-[var(--text)]">
                {formatTaka(assets.supplier_advances, isBn)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                Physical Inventory at Cost (1200)
                {!assets.inventory_reconciled && (
                  <span title="GL vs Stock Valuation variance" className="inline-flex">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--status-amber)]" />
                  </span>
                )}
              </span>
              <span className="font-num font-semibold text-[var(--text)]">
                {formatTaka(assets.inventory_at_cost, isBn)}
              </span>
            </div>
            {assets.other_current_assets > 0 && (
              <div className="py-2 flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">VAT Input & Staff Advances</span>
                <span className="font-num font-semibold text-[var(--text)]">
                  {formatTaka(assets.other_current_assets, isBn)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Current Liabilities & Equity Tie-Out */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--text)]">Current Liabilities & Equity</h3>
            <span className="text-[13px] font-bold font-num text-[var(--status-red)]">
              {formatTaka(liabilities.total_current_liabilities, isBn)}
            </span>
          </div>
          <div className="divide-y divide-[var(--border)] text-[12.5px]">
            <div className="py-2 flex items-center justify-between">
              <span className="text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                Trade Supplier Payables (2010)
                {!liabilities.supplier_payables_reconciled && (
                  <span title="GL vs Supplier subledger variance" className="inline-flex">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--status-amber)]" />
                  </span>
                )}
              </span>
              <span className="font-num font-semibold text-[var(--text)]">
                {formatTaka(liabilities.supplier_payables, isBn)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Customer Advances Received (2020)</span>
              <span className="font-num font-semibold text-[var(--text)]">
                {formatTaka(liabilities.customer_advances, isBn)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">VAT, AIT, Tax & PF Payables</span>
              <span className="font-num font-semibold text-[var(--text)]">
                {formatTaka(liabilities.vat_and_tax_payables, isBn)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Owner Capital + Retained Earnings</span>
              <span className="font-num font-semibold text-[var(--text)]">
                {formatTaka(equity.total_equity, isBn)}
              </span>
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)] flex items-center justify-between text-[11.5px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text)]">
              {equity.balance_sheet_balanced ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-[var(--status-green)]" />
                  Balance Sheet Ties (A = L + E)
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-[var(--status-red)]" />
                  Balance Sheet Out of Balance
                </>
              )}
            </span>
            <span className="font-num font-semibold text-[var(--text-secondary)]">
              Capital {formatTaka(equity.owner_capital, isBn)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
