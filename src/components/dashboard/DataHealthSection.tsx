import React, { useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { DataHealthReport } from '../../types';
import { formatTaka, t } from './dashboardUtils';

interface DataHealthSectionProps {
  healthData: DataHealthReport | null;
  onRefresh: () => void;
  onNavigate: (path: string) => void;
  isRefreshing?: boolean;
  isBn?: boolean;
}

export const DataHealthSection: React.FC<DataHealthSectionProps> = ({
  healthData,
  onRefresh,
  onNavigate,
  isRefreshing = false,
  isBn = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!healthData) return null;

  const {
    overall_status,
    passed_count,
    warning_count,
    failed_count,
    affected_areas = [],
    missing_prerequisites = [],
    last_checked_at,
    checks,
  } = healthData;

  const isHealthy = overall_status === 'pass';

  return (
    <section
      id="section-health"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsExpanded(!isExpanded)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsExpanded(!isExpanded);
          }
        }}
        className={`w-full px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
          isHealthy
            ? 'bg-[var(--surface-sunken)] hover:bg-[var(--surface-hover)]'
            : 'bg-[color-mix(in_srgb,var(--status-amber)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-amber)_15%,transparent)]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {isHealthy ? (
            <ShieldCheck className="w-5 h-5 text-[var(--status-green)] shrink-0" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-[var(--status-amber)] shrink-0" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[14px] font-bold text-[var(--text)]">
                {t('Financial Data Trust & Integrity', isBn)}
              </h2>
              <span className={`font-num text-[11.5px] font-bold px-2 py-0.5 rounded ${isHealthy ? 'pill-green' : 'pill-amber'}`}>
                {passed_count}/{checks.length} Passed
                {warning_count > 0 ? ` · ${warning_count} Warn` : ''}
                {failed_count > 0 ? ` · ${failed_count} Fail` : ''}
              </span>
            </div>
            <p className="text-[11.5px] text-[var(--text-secondary)] truncate">
              {isHealthy
                ? 'All subledgers, general ledger balances, and stock valuations reconcile.'
                : `Discrepancy detected affecting: ${affected_areas.join(', ')}.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRefresh();
            }}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--surface-hover)]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Verify Now
          </button>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" />
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 border-t border-[var(--border)] space-y-4">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] font-num">
            <span>Last cross-check run: {last_checked_at ? new Date(last_checked_at).toLocaleString() : 'Now'}</span>
            <span>Tolerance: ±৳1–৳50 rounding policy</span>
          </div>

          <div className="overflow-x-auto">
            <table className="dense-table">
              <thead>
                <tr>
                  <th>Control Name</th>
                  <th className="text-center">Result</th>
                  <th className="text-right">Expected (GL)</th>
                  <th className="text-right">Actual (Subledger)</th>
                  <th className="text-right">Variance</th>
                  <th>Audit Note</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {checks.map((chk) => (
                  <tr key={chk.id}>
                    <td className="font-semibold">{chk.name}</td>
                    <td className="text-center">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded uppercase ${
                          chk.status === 'pass' ? 'pill-green' : chk.status === 'warn' ? 'pill-amber' : 'pill-red'
                        }`}
                      >
                        {chk.status}
                      </span>
                    </td>
                    <td className="text-right font-num">
                      {typeof chk.expected === 'number' ? formatTaka(chk.expected, isBn) : chk.expected}
                    </td>
                    <td className="text-right font-num">
                      {typeof chk.actual === 'number' ? formatTaka(chk.actual, isBn) : chk.actual}
                    </td>
                    <td
                      className={`text-right font-num font-bold ${
                        chk.difference && chk.difference > 0 ? 'text-[var(--status-red)]' : 'text-[var(--status-green)]'
                      }`}
                    >
                      {typeof chk.difference === 'number' ? formatTaka(chk.difference, isBn) : '—'}
                    </td>
                    <td className="text-[var(--text-secondary)] whitespace-normal min-w-[200px]">{chk.detail}</td>
                    <td className="text-right">
                      {chk.drill_link && (
                        <button
                          type="button"
                          onClick={() => onNavigate(chk.drill_link!)}
                          className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          Audit <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {missing_prerequisites.length > 0 && (
            <div className="p-3 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border)] space-y-1.5">
              <div className="text-[12px] font-bold text-[var(--text)] flex items-center gap-1.5">
                <Info className="w-4 h-4 text-[var(--accent)]" /> Explicit System Modeling Disclosures & Missing Prerequisites
              </div>
              <ul className="list-disc pl-5 text-[11.5px] text-[var(--text-secondary)] space-y-0.5">
                {missing_prerequisites.map((gap, i) => (
                  <li key={i}>{gap}</li>
                ))}
              </ul>
            </div>
          )}

          {!isHealthy && (
            <div className="p-2.5 rounded-lg bg-[color-mix(in_srgb,var(--status-amber)_10%,transparent)] text-[11.5px] text-[var(--text)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[var(--status-amber)] shrink-0" />
              <span>
                One or more controls reported a variance. Profit and balance metrics remain visible above with caution flags until reconciled.
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
