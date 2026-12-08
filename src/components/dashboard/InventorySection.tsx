import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Package, FlaskConical, ShieldAlert, CalendarClock } from 'lucide-react';
import { OwnerInventoryData } from '../../types';
import { formatTaka, formatPct, t } from './dashboardUtils';

interface InventorySectionProps {
  inventoryData: OwnerInventoryData | null;
  onDrill: (metric: string) => void;
  isBn?: boolean;
}

export const InventorySection: React.FC<InventorySectionProps> = ({
  inventoryData,
  onDrill,
  isBn = false,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  if (!inventoryData) return null;

  const {
    summary,
    statuses,
    by_warehouse,
    stock_age_layers,
    slow_and_dead,
    perfume_controls,
    reorder_suggestions,
    turnover_and_gmroi,
  } = inventoryData;

  return (
    <section
      id="section-inventory"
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
            {t('Inventory & Perfume Controls', isBn)}
          </h2>
          <span className="text-[12px] font-num text-[var(--text-secondary)]">
            On Hand: <strong className="text-[var(--text)]">{formatTaka(summary.on_hand_cost, isBn)}</strong> ({summary.total_units_on_hand} units) ·{' '}
            Low Stock: <strong className="text-[var(--status-amber)]">{statuses.low_count}</strong> (incl. {statuses.critical_count} Critical, {statuses.out_of_stock_count} OOS)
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
          {/* Warehouse Valuation & Turnover/GMROI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {by_warehouse.map((wh) => (
              <div key={wh.warehouse_id} className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)] truncate">{wh.warehouse_name}</div>
                <div className="font-num text-[16px] font-bold text-[var(--text)] mt-1">
                  {formatTaka(wh.on_hand_cost, isBn)}
                </div>
                <div className="text-[11px] font-num text-[var(--text-secondary)]">
                  Avail {formatTaka(wh.available_cost, isBn)} · {wh.sku_count} stocked SKUs
                </div>
              </div>
            ))}

            <div className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Turnover / DIO / GMROI</div>
              <div className="font-num text-[15px] font-bold text-[var(--accent)] mt-1">
                {turnover_and_gmroi.turnover_ratio !== null ? `${turnover_and_gmroi.turnover_ratio}×` : 'N/A'} ·{' '}
                {turnover_and_gmroi.dio !== null ? `${turnover_and_gmroi.dio}d` : '—'}
              </div>
              <div className="text-[11px] font-num text-[var(--text-secondary)]">
                GMROI: {turnover_and_gmroi.gmroi !== null ? `${turnover_and_gmroi.gmroi}×` : 'N/A'} · Sell-through:{' '}
                {turnover_and_gmroi.sell_through_pct !== null ? formatPct(turnover_and_gmroi.sell_through_pct, isBn) : 'N/A'}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Slow & Dead Stock Exposure</div>
              <div className="font-num text-[15px] font-bold text-[var(--status-amber)] mt-1">
                {formatTaka(slow_and_dead.slow_moving_cost + slow_and_dead.dead_stock_cost, isBn)}
              </div>
              <div className="text-[11px] font-num text-[var(--text-secondary)]">
                {slow_and_dead.slow_moving_skus} slow · {slow_and_dead.dead_stock_skus} dead
              </div>
            </div>
          </div>

          {/* Perfume-Specific Controls: Testers, Damaged Stock, Batches & Expiry */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-bold text-[var(--text)] flex items-center gap-1.5">
                  <FlaskConical className="w-4 h-4 text-[var(--accent)]" /> Showroom & Gift Testers
                </h3>
                <span className="font-num text-[12px] font-bold text-[var(--text)]">
                  {perfume_controls.testers.available_units} avail
                </span>
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)] font-num">
                Given with orders: <strong>{perfume_controls.testers.given_out_units}</strong> · Ledger Expense (6040):{' '}
                <strong>{formatTaka(perfume_controls.testers.ledger_tester_expense_bdt, isBn)}</strong>
              </div>
              <div className="divide-y divide-[var(--border)] text-[11.5px]">
                {perfume_controls.testers.items.map((ti) => (
                  <div key={ti.id} className="py-1 flex justify-between">
                    <span className="truncate pr-2 text-[var(--text)]">{ti.name}</span>
                    <span className="font-num font-semibold shrink-0">
                      {ti.available} avail ({ti.given_out} sent)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-bold text-[var(--text)] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[var(--status-red)]" /> Damaged & Breakage Control
                </h3>
                <button
                  type="button"
                  onClick={() => onDrill('damaged_stock')}
                  className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Inspect
                </button>
              </div>
              <div className="font-num text-[16px] font-bold text-[var(--status-red)]">
                {perfume_controls.damaged.total_units} damaged units ({formatTaka(perfume_controls.damaged.estimated_cost_bdt, isBn)})
              </div>
              <div className="text-[11.5px] font-num text-[var(--text-secondary)]">
                Import: {perfume_controls.damaged.by_source.import} · Returns: {perfume_controls.damaged.by_source.return} · In-house:{' '}
                {perfume_controls.damaged.by_source.in_house}
              </div>
              <div className="text-[11.5px] font-num text-[var(--text-secondary)]">
                GL Loss Posted (6050): <strong className="text-[var(--text)]">{formatTaka(perfume_controls.damaged.ledger_damaged_loss_bdt, isBn)}</strong>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-sunken)] space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-bold text-[var(--text)] flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4 text-[var(--status-amber)]" /> Batch, Maturation & Expiry
                </h3>
                <button
                  type="button"
                  onClick={() => onDrill('batches_expiry')}
                  className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Batches
                </button>
              </div>
              <div className="text-[12px] font-num text-[var(--text)] font-semibold">
                {perfume_controls.batches_and_expiry.total_active_batches} active batches ({perfume_controls.batches_and_expiry.total_batch_units} units) ·{' '}
                Maturing: {perfume_controls.batches_and_expiry.maturing_batches}
              </div>
              <div className="text-[11.5px] font-num text-[var(--text-secondary)]">
                Expired: <strong className="text-[var(--status-red)]">{perfume_controls.batches_and_expiry.expired_batches}</strong> · Near-expiry:{' '}
                <strong className="text-[var(--status-amber)]">{perfume_controls.batches_and_expiry.near_expiry_batches}</strong> · At-risk cost:{' '}
                {formatTaka(perfume_controls.batches_and_expiry.at_risk_cost_bdt, isBn)}
              </div>
              {perfume_controls.batches_and_expiry.alerts.slice(0, 3).map((al) => (
                <div key={al.batch_id} className="text-[11px] flex justify-between text-[var(--status-amber)]">
                  <span className="truncate">{al.batch_code} · {al.product_name}</span>
                  <span className="font-num font-bold shrink-0">{al.days_left <= 0 ? 'EXPIRED' : `${al.days_left}d`}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Batch-Derived Stock Age Layers + Reorder Suggestions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 p-3.5 rounded-xl border border-[var(--border)] space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-bold text-[var(--text)]">Stock Age Layers (Batch Receipts)</h3>
                <span className="text-[11px] font-num font-semibold text-[var(--text-secondary)]">
                  Batch Coverage: {formatPct(stock_age_layers.coverage_pct, isBn)}
                </span>
              </div>
              <div className="divide-y divide-[var(--border)] text-[12px]">
                <div className="py-1 flex justify-between">
                  <span className="text-[var(--text-secondary)]">0–90 Days (Fresh)</span>
                  <span className="font-num font-semibold text-[var(--status-green)]">{formatTaka(stock_age_layers.d0_90, isBn)}</span>
                </div>
                <div className="py-1 flex justify-between">
                  <span className="text-[var(--text-secondary)]">91–180 Days</span>
                  <span className="font-num font-semibold">{formatTaka(stock_age_layers.d91_180, isBn)}</span>
                </div>
                <div className="py-1 flex justify-between">
                  <span className="text-[var(--text-secondary)]">181–365 Days</span>
                  <span className="font-num font-semibold text-[var(--status-amber)]">{formatTaka(stock_age_layers.d181_365, isBn)}</span>
                </div>
                <div className="py-1 flex justify-between">
                  <span className="text-[var(--text-secondary)]">1+ Year Old</span>
                  <span className="font-num font-semibold text-[var(--status-red)]">
                    {formatTaka(stock_age_layers.y1_2 + stock_age_layers.y2_plus, isBn)}
                  </span>
                </div>
                {stock_age_layers.untracked_cost > 0 && (
                  <div className="py-1 flex justify-between">
                    <span className="text-[var(--text-secondary)]">Opening / Legacy Unbatched Stock</span>
                    <span className="font-num text-[var(--text-secondary)]">{formatTaka(stock_age_layers.untracked_cost, isBn)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 border border-[var(--border)] rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-center justify-between">
                <span className="text-[13px] font-bold text-[var(--text)] flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-[var(--accent)]" /> Reorder Alerts (Real 30d Sales Velocity)
                </span>
                <button
                  type="button"
                  onClick={() => onDrill('inventory_cost')}
                  className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Full Valuation
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="dense-table">
                  <thead>
                    <tr>
                      <th>SKU / Perfume</th>
                      <th className="text-right">Avail</th>
                      <th className="text-right">Cover</th>
                      <th className="text-right">Suggest Qty</th>
                      <th className="text-right">Est. Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reorder_suggestions.map((r) => (
                      <tr key={r.product_id}>
                        <td>
                          <div className="font-semibold">{r.name}</div>
                          <div className="text-[11px] text-[var(--text-secondary)] font-num">{r.sku} · {r.brand}</div>
                        </td>
                        <td className="text-right font-num font-bold text-[var(--status-red)]">{r.available_qty}</td>
                        <td className="text-right font-num">{r.cover_days}d</td>
                        <td className="text-right font-num font-bold">{r.suggested_reorder_qty}</td>
                        <td className="text-right font-num">{formatTaka(r.estimated_cost, isBn)}</td>
                      </tr>
                    ))}
                    {reorder_suggestions.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-center text-[var(--status-green)] py-5 font-semibold">
                          All active SKUs exceed lead-time stock cover.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
