import React, { useState, useMemo, useEffect } from 'react';
import { X, Download, Search, ArrowUpDown, Info } from 'lucide-react';
import { OwnerDrillResponse } from '../../types';
import { formatTaka } from './dashboardUtils';

interface OwnerDrillDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  drillData: OwnerDrillResponse | null;
  isLoading: boolean;
  isBn: boolean;
}

export const OwnerDrillDrawer: React.FC<OwnerDrillDrawerProps> = ({
  isOpen,
  onClose,
  drillData,
  isLoading,
  isBn,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<'amount' | 'date' | 'title'>('amount');
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  useEffect(() => {
    setSearchTerm('');
  }, [drillData?.metric]);

  const filteredRows = useMemo(() => {
    if (!drillData?.rows) return [];
    const list = [...drillData.rows];

    const filtered = searchTerm.trim()
      ? list.filter((r) => {
          const q = searchTerm.toLowerCase();
          return (
            r.title?.toLowerCase().includes(q) ||
            r.reference?.toLowerCase().includes(q) ||
            r.subtitle?.toLowerCase().includes(q) ||
            r.status?.toLowerCase().includes(q)
          );
        })
      : list;

    filtered.sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];
      if (sortField === 'amount') {
        valA = Number(a.amount || 0);
        valB = Number(b.amount || 0);
      } else {
        valA = String(valA || '');
        valB = String(valB || '');
      }
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [drillData?.rows, searchTerm, sortField, sortAsc]);

  const handleExportCSV = () => {
    if (!drillData) return;
    const cols = drillData.columns;
    let csv = cols.map((c) => `"${c.label}"`).join(',') + '\n';
    for (const r of filteredRows) {
      csv += cols.map((c) => `"${String((r as any)[c.key] ?? '').replace(/"/g, '""')}"`).join(',') + '\n';
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `mirage_${drillData.metric}_drill_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full sm:pl-10">
        <div className="w-screen max-w-2xl bg-[var(--surface)] shadow-2xl flex flex-col border-l border-[var(--border)] text-[var(--text)]">
          {/* Header */}
          <div className="px-4 sm:px-6 py-4 bg-[var(--surface-sunken)] border-b border-[var(--border)] flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)] rounded">
                  Source Audit Drill
                </span>
                {drillData?.basis && (
                  <span className="text-[11px] text-[var(--text-secondary)] font-medium">
                    Basis: {drillData.basis}
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[var(--text)] mt-1 truncate">
                {drillData?.title || 'Metric Records Breakdown'}
              </h2>
              {drillData?.formula && (
                <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                  <span>{drillData.formula}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportCSV}
                disabled={!drillData}
                className="erp-btn-secondary px-2.5 py-1.5 text-[12px] disabled:opacity-50"
                title="Download CSV export"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">CSV</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Metric Summary Strip */}
          <div className="px-4 sm:px-6 py-3 bg-[color-mix(in_srgb,var(--accent)_8%,var(--surface))] border-b border-[var(--border)] flex items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
                Reconciled Total
              </div>
              <div className="text-lg sm:text-xl font-bold font-num text-[var(--text)]">
                {drillData ? formatTaka(drillData.total_value, isBn) : '—'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
                Records
              </div>
              <div className="text-base font-bold font-num text-[var(--text)]">
                {filteredRows.length} {filteredRows.length === 1 ? 'row' : 'rows'}
              </div>
            </div>
          </div>

          {/* Search & Sort Controls */}
          <div className="p-3 sm:p-4 border-b border-[var(--border)] bg-[var(--surface)] flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
              <input
                type="text"
                placeholder="Search reference, customer, item..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="erp-input w-full pl-9 pr-3 py-1.5"
              />
            </div>
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)] font-medium">
              <span>Sort:</span>
              {(['amount', 'date', 'title'] as const).map((field) => (
                <button
                  key={field}
                  type="button"
                  onClick={() => {
                    if (sortField === field) setSortAsc(!sortAsc);
                    else {
                      setSortField(field);
                      setSortAsc(field === 'title');
                    }
                  }}
                  className={`px-2 py-1 rounded border text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer capitalize ${
                    sortField === field
                      ? 'bg-[var(--surface-sunken)] text-[var(--text)] border-[var(--border)]'
                      : 'text-[var(--text-secondary)] border-transparent hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {field} <ArrowUpDown className="w-3 h-3" />
                </button>
              ))}
            </div>
          </div>

          {/* Rows List / Table */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4">
            {isLoading ? (
              <div className="p-8 text-center text-[var(--text-secondary)] text-[13px]">
                Loading source ledger records...
              </div>
            ) : filteredRows.length === 0 ? (
              <div className="p-8 text-center text-[var(--text-secondary)] text-[13px]">
                No matching records found.
              </div>
            ) : (
              <div className="dense-table-container">
                <table className="dense-table">
                  <thead>
                    <tr>
                      <th>Reference / Date</th>
                      <th>Party / Item</th>
                      <th className="text-center">Status</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row) => (
                      <tr key={row.id}>
                        <td className="font-num text-[12px]">
                          <div className="font-semibold text-[var(--text)]">{row.reference || row.id}</div>
                          <div className="text-[11px] text-[var(--text-secondary)]">{row.date}</div>
                        </td>
                        <td>
                          <div className="font-semibold text-[var(--text)]">{row.title}</div>
                          {row.subtitle && (
                            <div className="text-[11px] text-[var(--text-secondary)]">{row.subtitle}</div>
                          )}
                        </td>
                        <td className="text-center">
                          <span className="inline-block px-2 py-0.5 text-[11px] font-semibold rounded bg-[var(--surface-sunken)] text-[var(--text-secondary)] border border-[var(--border)]">
                            {row.status}
                          </span>
                        </td>
                        <td className="text-right font-num font-bold text-[var(--text)]">
                          {formatTaka(row.amount, isBn)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 sm:px-6 py-3 bg-[var(--surface-sunken)] border-t border-[var(--border)] flex items-center justify-between gap-2 text-[12px] text-[var(--text-secondary)]">
            <span className="truncate">Every figure reconciles to the accounting ledger & ERP subledgers.</span>
            <button
              type="button"
              onClick={onClose}
              className="erp-btn-primary px-4 py-1.5 shrink-0"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
