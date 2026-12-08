import React, { useState, useEffect } from 'react';
import { X, Settings, Save, RefreshCw, Check } from 'lucide-react';
import { DashboardSettings } from '../../types';

interface OwnerSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: DashboardSettings | null;
  onSave: (newSettings: Partial<DashboardSettings>) => Promise<void>;
}

export const OwnerSettingsModal: React.FC<OwnerSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
}) => {
  const [formData, setFormData] = useState<DashboardSettings | null>(settings);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setFormData(settings);
    setSaveError(null);
  }, [settings]);

  if (!isOpen || !formData) return null;

  const financingPct = Math.round((formData.annual_financing_rate || 0) * 1000) / 10;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(formData);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 600);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save dashboard settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-[var(--surface)] text-[var(--text)] rounded-xl shadow-2xl border border-[var(--border)] w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--surface-sunken)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--accent-secondary)] shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[14px] font-bold text-[var(--text)] truncate">
                Owner Dashboard Control Rules
              </h2>
              <p className="text-[11.5px] text-[var(--text-secondary)] truncate">
                Configure cash safety floor, credit limits, stock thresholds & accrual basis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text)] rounded-lg hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-[12px]">
          {saveError && (
            <div className="p-2.5 rounded-lg border border-[color-mix(in_srgb,var(--status-red)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-red)_10%,transparent)] text-[var(--status-red)] text-[12px]">
              {saveError}
            </div>
          )}

          {/* Minimum Cash Threshold */}
          <div className="space-y-1.5">
            <label className="font-semibold text-[var(--text)] block">
              Minimum Cash Balance Safety Threshold (BDT ৳)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2 text-[var(--text-secondary)] font-bold">৳</span>
              <input
                type="number"
                value={formData.minimum_cash_threshold}
                onChange={(e) =>
                  setFormData({ ...formData, minimum_cash_threshold: Number(e.target.value) })
                }
                min={0}
                step={5000}
                className="erp-input w-full pl-7 pr-3 py-2 font-num font-semibold"
                required
              />
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Triggers warning alert when the 30-day cash forecast drops below this balance.
            </p>
          </div>

          {/* Credit Control & Financing */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-[var(--text)] block">Credit Warn (%)</label>
              <input
                type="number"
                value={formData.credit_limit_warn_pct}
                onChange={(e) =>
                  setFormData({ ...formData, credit_limit_warn_pct: Number(e.target.value) })
                }
                min={50}
                max={100}
                className="erp-input w-full px-3 py-2 font-num font-semibold"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-[var(--text)] block">Credit Breach (%)</label>
              <input
                type="number"
                value={formData.credit_limit_breach_pct}
                onChange={(e) =>
                  setFormData({ ...formData, credit_limit_breach_pct: Number(e.target.value) })
                }
                min={100}
                max={200}
                className="erp-input w-full px-3 py-2 font-num font-semibold"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-[var(--text)] block">Financing Rate (% p.a.)</label>
              <input
                type="number"
                value={financingPct}
                onChange={(e) => {
                  const pct = Math.max(0, Math.min(36, Number(e.target.value) || 0));
                  setFormData({ ...formData, annual_financing_rate: Math.round((pct / 100) * 1000) / 1000 });
                }}
                min={0}
                max={36}
                step={0.5}
                className="erp-input w-full px-3 py-2 font-num font-semibold"
                required
              />
            </div>
          </div>

          {/* Slow / Dead Stock */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-[var(--text)] block">Slow-Moving Stock (Days)</label>
              <input
                type="number"
                value={formData.slow_moving_days}
                onChange={(e) =>
                  setFormData({ ...formData, slow_moving_days: Number(e.target.value) })
                }
                min={30}
                max={365}
                className="erp-input w-full px-3 py-2 font-num font-semibold"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-[var(--text)] block">Dead Stock Threshold (Days)</label>
              <input
                type="number"
                value={formData.dead_stock_days}
                onChange={(e) =>
                  setFormData({ ...formData, dead_stock_days: Number(e.target.value) })
                }
                min={60}
                max={730}
                className="erp-input w-full px-3 py-2 font-num font-semibold"
                required
              />
            </div>
          </div>

          {/* Accounting Rules */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border)]">
            <div className="space-y-1">
              <label className="font-semibold text-[var(--text)] block">COD Revenue Recognition</label>
              <select
                value={formData.revenue_recognition_cod}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    revenue_recognition_cod: e.target.value as any,
                  })
                }
                className="erp-select w-full px-3 py-2"
              >
                <option value="delivery">Upon Delivery</option>
                <option value="dispatch">Upon Dispatch</option>
                <option value="order">Upon Order</option>
                <option value="payment">Upon Settlement</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-[var(--text)] block">DSO Calculation Method</label>
              <select
                value={formData.dso_method}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    dso_method: e.target.value as any,
                  })
                }
                className="erp-select w-full px-3 py-2"
              >
                <option value="countback">Countback (Credit Sales)</option>
                <option value="simple">Simple Ratio</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={formData.bad_debt_allowance_active}
              onChange={(e) =>
                setFormData({ ...formData, bad_debt_allowance_active: e.target.checked })
              }
              className="rounded border-[var(--border)]"
            />
            <span className="text-[12px] text-[var(--text-secondary)]">
              Apply 2% bad debt reserve in Wholesale Risk-Adjusted Margin
            </span>
          </label>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[var(--border)] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="erp-btn-secondary px-3 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="erp-btn-primary px-4 py-2 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving...
                </>
              ) : success ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Saved
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" /> Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
