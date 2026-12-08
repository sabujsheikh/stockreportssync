import React, { useState } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  Info,
  Clock,
  Check,
  ExternalLink,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ActionCenterItem } from '../../types';
import { formatTaka, t } from './dashboardUtils';

interface ActionCenterSectionProps {
  items: ActionCenterItem[];
  monitoringGaps?: string[];
  onAction: (itemId: string, action: 'approve' | 'snooze' | 'resolve' | 'hold', reason?: string) => void;
  onNavigate: (link: string) => void;
  isBn?: boolean;
}

export const ActionCenterSection: React.FC<ActionCenterSectionProps> = ({
  items,
  monitoringGaps = [],
  onAction,
  onNavigate,
  isBn = false,
}) => {
  const [filterSev, setFilterSev] = useState<'all' | 'critical' | 'warning' | 'info'>('all');
  const [expanded, setExpanded] = useState<boolean>(false);

  const visibleItems = items.filter((item) => item.status !== 'resolved');
  const filtered =
    filterSev === 'all' ? visibleItems : visibleItems.filter((item) => item.severity === filterSev);

  const displayList = expanded ? filtered : filtered.slice(0, 6);
  const criticalCount = visibleItems.filter((i) => i.severity === 'critical').length;
  const warningCount = visibleItems.filter((i) => i.severity === 'warning').length;
  const infoCount = visibleItems.filter((i) => i.severity === 'info').length;

  return (
    <section
      id="section-actions"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[var(--surface-sunken)]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="text-[14px] font-bold text-[var(--text)] tracking-tight">
            {t('Needs your attention', isBn)}
          </h2>
          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
            Live period-independent exceptions
          </span>
          {visibleItems.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] font-semibold font-num">
              {criticalCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-[color-mix(in_srgb,var(--status-red)_12%,transparent)] text-[var(--status-red)]">
                  {criticalCount} critical
                </span>
              )}
              {warningCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-[color-mix(in_srgb,var(--status-amber)_12%,transparent)] text-[var(--status-amber)]">
                  {warningCount} warning
                </span>
              )}
              {infoCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)]">
                  {infoCount} info
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
          {(['all', 'critical', 'warning', 'info'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setFilterSev(sev)}
              className={`px-2.5 py-1 rounded font-semibold capitalize cursor-pointer border transition-colors ${
                filterSev === sev
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)]'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:text-[var(--text)]'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="p-4 flex items-center gap-2.5 text-[12.5px] text-[var(--status-green)] font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>No open operational or financial exceptions requiring owner intervention right now.</span>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)]">
          {displayList.map((item) => {
            const isCrit = item.severity === 'critical';
            const isWarn = item.severity === 'warning';
            const iconColor = isCrit
              ? 'text-[var(--status-red)]'
              : isWarn
              ? 'text-[var(--status-amber)]'
              : 'text-[var(--accent)]';

            return (
              <div
                key={item.id}
                className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[var(--surface-hover)] transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`mt-0.5 shrink-0 ${iconColor}`}>
                    {isCrit ? (
                      <ShieldAlert className="w-4 h-4" />
                    ) : isWarn ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <Info className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-semibold text-[var(--text)]">
                        {item.title}
                      </span>
                      <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--surface-sunken)] text-[var(--text-secondary)]">
                        {item.department}
                      </span>
                      {item.status === 'snoozed' && (
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          (Snoozed)
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0 pl-7 lg:pl-0">
                  {typeof item.amount === 'number' && item.amount > 0 && (
                    <span className="font-num text-[13px] font-bold text-[var(--text)] mr-1">
                      {formatTaka(item.amount, isBn)}
                    </span>
                  )}
                  <div className="flex items-center gap-1.5">
                    {item.link && (
                      <button
                        type="button"
                        onClick={() => onNavigate(item.link!)}
                        className="px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-sunken)] hover:bg-[var(--surface-hover)] text-[11.5px] font-semibold text-[var(--text)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAction(item.id, 'snooze')}
                      className="p-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] cursor-pointer"
                      title="Snooze 7 days"
                    >
                      <Clock className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAction(item.id, 'resolve')}
                      className="p-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:bg-[color-mix(in_srgb,var(--status-green)_14%,transparent)] text-[var(--status-green)] cursor-pointer"
                      title="Mark acknowledged / resolved"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(filtered.length > 6 || monitoringGaps.length > 0) && (
        <div className="px-4 py-2.5 bg-[var(--surface-sunken)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11.5px]">
          {filtered.length > 6 ? (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer w-fit"
            >
              {expanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" /> Show top 6 only
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" /> Show all {filtered.length} open items
                </>
              )}
            </button>
          ) : (
            <span />
          )}
          {monitoringGaps.length > 0 && (
            <span className="text-[var(--text-secondary)] truncate" title={monitoringGaps.join(' | ')}>
              Policy note: {monitoringGaps[0]}
            </span>
          )}
        </div>
      )}
    </section>
  );
};
