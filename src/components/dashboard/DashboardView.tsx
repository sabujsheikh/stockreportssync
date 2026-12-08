import React, { useState, useEffect, useCallback } from 'react';
import {
  RefreshCw,
  Printer,
  Settings as SettingsIcon,
  ShieldCheck,
  ShieldAlert,
  Globe,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, parseJsonResponse } from '../../lib/fetchAuth';
import {
  OwnerResponseEnvelope,
  OwnerOverviewData,
  OwnerSalesData,
  OwnerWholesaleData,
  OwnerReceivablesData,
  OwnerPayablesData,
  OwnerCourierData,
  OwnerCashData,
  OwnerExpensesData,
  OwnerInventoryData,
  OwnerIntelligenceData,
  DataHealthReport,
  DashboardSettings,
  OwnerDrillResponse,
  OwnerPeriodKey,
  OwnerCompareMode,
} from '../../types';

import { ActionCenterSection } from './ActionCenterSection';
import { OwnerScorecardGrid } from './OwnerScorecardGrid';
import { FinancialPositionSection } from './FinancialPositionSection';
import { SalesAnalyticsSection } from './SalesAnalyticsSection';
import { WholesaleSection } from './WholesaleSection';
import { ReceivablesSection } from './ReceivablesSection';
import { PayablesSection } from './PayablesSection';
import { CourierCodSection } from './CourierCodSection';
import { CashWorkingCapitalSection } from './CashWorkingCapitalSection';
import { ExpensesSection } from './ExpensesSection';
import { InventorySection } from './InventorySection';
import { IntelligenceSection } from './IntelligenceSection';
import { DataHealthSection } from './DataHealthSection';
import { OwnerDrillDrawer } from './OwnerDrillDrawer';
import { OwnerSettingsModal } from './OwnerSettingsModal';
import { t } from './dashboardUtils';

const PERIOD_OPTIONS: Array<{ id: OwnerPeriodKey; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'qtd', label: 'QTD' },
  { id: 'ytd', label: 'YTD' },
  { id: 'custom', label: 'Custom' },
];

const JUMP_SECTIONS = [
  { id: 'section-actions', label: 'Actions' },
  { id: 'section-scorecard', label: 'KPIs' },
  { id: 'section-position', label: 'Position' },
  { id: 'section-sales', label: 'Sales' },
  { id: 'section-wholesale', label: 'Wholesale' },
  { id: 'section-receivables', label: 'Receivables' },
  { id: 'section-payables', label: 'Payables' },
  { id: 'section-courier', label: 'Courier' },
  { id: 'section-cash', label: 'Cash' },
  { id: 'section-expenses', label: 'Expenses' },
  { id: 'section-inventory', label: 'Inventory' },
  { id: 'section-intelligence', label: 'Intelligence' },
  { id: 'section-health', label: 'Integrity' },
];

export const DashboardView: React.FC = () => {
  const { setActivePath } = useApp();
  const { can } = useAuth();

  const canViewOwnerDashboard = can ? can('view_owner_dashboard') : true;

  // Filters & Language (Strictly defaults to 'this_month' — never 'all_time')
  const [period, setPeriod] = useState<OwnerPeriodKey>('this_month');
  const [compareMode, setCompareMode] = useState<OwnerCompareMode>('prev');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [salesAllTime, setSalesAllTime] = useState<boolean>(false);
  const [isBn, setIsBn] = useState<boolean>(false);

  // Drill-down & Settings Modal
  const [drillMetric, setDrillMetric] = useState<string | null>(null);
  const [drillData, setDrillData] = useState<OwnerDrillResponse | null>(null);
  const [drillLoading, setDrillLoading] = useState<boolean>(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false);

  // Loading & Error
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [asOfTimestamp, setAsOfTimestamp] = useState<string>('');
  const [periodLabel, setPeriodLabel] = useState<string>('This Month');
  const [compareLabel, setCompareLabel] = useState<string | undefined>(undefined);

  // Dashboard Datasets
  const [overviewData, setOverviewData] = useState<OwnerOverviewData | null>(null);
  const [salesData, setSalesData] = useState<OwnerSalesData | null>(null);
  const [wholesaleData, setWholesaleData] = useState<OwnerWholesaleData | null>(null);
  const [receivablesData, setReceivablesData] = useState<OwnerReceivablesData | null>(null);
  const [payablesData, setPayablesData] = useState<OwnerPayablesData | null>(null);
  const [courierData, setCourierData] = useState<OwnerCourierData | null>(null);
  const [cashData, setCashData] = useState<OwnerCashData | null>(null);
  const [expensesData, setExpensesData] = useState<OwnerExpensesData | null>(null);
  const [inventoryData, setInventoryData] = useState<OwnerInventoryData | null>(null);
  const [intelligenceData, setIntelligenceData] = useState<OwnerIntelligenceData | null>(null);
  const [healthData, setHealthData] = useState<DataHealthReport | null>(null);
  const [settings, setSettings] = useState<DashboardSettings | null>(null);

  const buildPeriodQuery = useCallback(
    (overrideAllTime = false) => {
      const queryParams = new URLSearchParams({
        period: overrideAllTime ? 'all_time' : period,
        compare: overrideAllTime ? 'none' : compareMode,
      });
      if (overrideAllTime) {
        queryParams.set('scope', 'all_time');
      } else if (period === 'custom' && customStartDate && customEndDate) {
        queryParams.set('from', customStartDate);
        queryParams.set('to', customEndDate);
      }
      return queryParams.toString();
    },
    [period, compareMode, customStartDate, customEndDate]
  );

  const loadDashboardData = useCallback(
    async (isBackground = false) => {
      if (!canViewOwnerDashboard) {
        setLoading(false);
        return;
      }

      if (!isBackground) setLoading(true);
      else setRefreshing(true);
      setError(null);

      const qs = buildPeriodQuery(false);
      const salesQs = buildPeriodQuery(salesAllTime);

      try {
        const [
          overviewRes,
          salesRes,
          wholesaleRes,
          receivablesRes,
          payablesRes,
          courierRes,
          cashRes,
          expensesRes,
          inventoryRes,
          intelligenceRes,
          healthRes,
        ] = await Promise.all([
          apiFetch(`/api/owner/overview?${qs}`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerOverviewData>>(r)
          ),
          apiFetch(`/api/owner/sales?${salesQs}`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerSalesData>>(r)
          ),
          apiFetch(`/api/owner/wholesale?${qs}`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerWholesaleData>>(r)
          ),
          apiFetch(`/api/owner/receivables`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerReceivablesData>>(r)
          ),
          apiFetch(`/api/owner/payables`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerPayablesData>>(r)
          ),
          apiFetch(`/api/owner/courier`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerCourierData>>(r)
          ),
          apiFetch(`/api/owner/cash?${qs}`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerCashData>>(r)
          ),
          apiFetch(`/api/owner/expenses?${qs}`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerExpensesData>>(r)
          ),
          apiFetch(`/api/owner/inventory`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerInventoryData>>(r)
          ),
          apiFetch(`/api/owner/intelligence`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<OwnerIntelligenceData>>(r)
          ),
          apiFetch(`/api/owner/health`).then((r) =>
            parseJsonResponse<OwnerResponseEnvelope<DataHealthReport>>(r)
          ),
        ]);

        if (overviewRes?.data) {
          setOverviewData(overviewRes.data);
          setSettings(overviewRes.data.settings || null);
        }
        if (overviewRes?.period?.label) {
          setPeriodLabel(overviewRes.period.label);
        }
        setCompareLabel(overviewRes?.compare?.label);

        setSalesData(salesRes?.data || null);
        setWholesaleData(wholesaleRes?.data || null);
        setReceivablesData(receivablesRes?.data || null);
        setPayablesData(payablesRes?.data || null);
        setCourierData(courierRes?.data || null);
        setCashData(cashRes?.data || null);
        setExpensesData(expensesRes?.data || null);
        setInventoryData(inventoryRes?.data || null);
        setIntelligenceData(intelligenceRes?.data || null);
        setHealthData(healthRes?.data || overviewRes?.data?.health || null);

        const dhakaTime = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Dhaka',
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date());
        setAsOfTimestamp(`${dhakaTime} UTC+6`);
      } catch (err: any) {
        console.error('Failed to load Owner Dashboard data:', err);
        setError(err?.message || 'Failed to load executive dashboard data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canViewOwnerDashboard, buildPeriodQuery, salesAllTime]
  );

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Scoped toggle for Sales Analytics All-Time view only (does NOT affect top KPIs or financial position)
  const handleToggleAllTimeSales = useCallback(
    async (forceAllTime?: boolean) => {
      const nextAllTime = typeof forceAllTime === 'boolean' ? forceAllTime : !salesAllTime;
      setSalesAllTime(nextAllTime);
      try {
        const salesQs = buildPeriodQuery(nextAllTime);
        const res = await apiFetch(`/api/owner/sales?${salesQs}`).then((r) =>
          parseJsonResponse<OwnerResponseEnvelope<OwnerSalesData>>(r)
        );
        if (res?.data) setSalesData(res.data);
      } catch (err) {
        console.error('Failed to switch Sales scope:', err);
      }
    },
    [salesAllTime, buildPeriodQuery]
  );

  const handleOpenAllTimeFromIntelligence = useCallback(async () => {
    await handleToggleAllTimeSales(true);
    document.getElementById('section-sales')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [handleToggleAllTimeSales]);

  // Open drill-down drawer & fetch records
  const handleDrill = useCallback(
    async (metric: string) => {
      setDrillMetric(metric);
      setDrillLoading(true);
      setDrillData(null);
      try {
        const params = new URLSearchParams({ period });
        if (period === 'custom' && customStartDate && customEndDate) {
          params.set('from', customStartDate);
          params.set('to', customEndDate);
        }
        const res = await apiFetch(`/api/owner/drill/${encodeURIComponent(metric)}?${params.toString()}`);
        const json = await parseJsonResponse<OwnerDrillResponse>(res);
        setDrillData(json);
      } catch (err) {
        console.error('Drill-down fetch failed:', err);
      } finally {
        setDrillLoading(false);
      }
    },
    [period, customStartDate, customEndDate]
  );

  const handleAction = async (
    itemId: string,
    action: 'approve' | 'snooze' | 'resolve' | 'hold',
    reason?: string
  ) => {
    try {
      const res = await apiFetch(`/api/owner/actions/${encodeURIComponent(itemId)}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      });
      await parseJsonResponse(res);
      loadDashboardData(true);
    } catch (err) {
      console.error('Failed to act on item:', err);
    }
  };

  const handleSaveSettings = async (updates: Partial<DashboardSettings>) => {
    const res = await apiFetch('/api/owner/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    const updated = await parseJsonResponse<DashboardSettings>(res);
    setSettings(updated);
    loadDashboardData(true);
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (!canViewOwnerDashboard) {
    return (
      <div className="max-w-lg mx-auto mt-12 p-6 bg-[var(--surface)] border border-[var(--border)] rounded-xl text-center space-y-2">
        <h2 className="text-[14px] font-bold text-[var(--text)]">Owner Overview Restricted</h2>
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          Your role does not include executive financial dashboard access. Use the navigation menu to open your operational workspace.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] p-3 sm:p-5 lg:p-6 space-y-5 print:bg-white print:text-black print:p-0 print:space-y-4">
      {/* TOP COMMAND BAR */}
      <header className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-3 print:border-none print:p-0">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          {/* Brand Title, Integrity Badge & Timestamp */}
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--text)]">
                {t('Owner Overview', isBn)}
              </h1>
              {healthData && (
                <button
                  type="button"
                  onClick={() => scrollToSection('section-health')}
                  className={`cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11.5px] font-bold rounded border transition-colors ${
                    healthData.overall_status === 'pass'
                      ? 'pill-green'
                      : healthData.overall_status === 'fail'
                      ? 'pill-red'
                      : 'pill-amber'
                  }`}
                  title="Jump to live accounting integrity checks"
                >
                  {healthData.overall_status === 'pass' ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {healthData.passed_count}/{healthData.checks.length} Controls OK
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>
                        {healthData.warning_count + healthData.failed_count} Discrepancy
                      </span>
                    </>
                  )}
                </button>
              )}
              {refreshing && (
                <span className="text-[11.5px] font-semibold text-[var(--accent-secondary)]">
                  Refreshing...
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-[var(--text-secondary)] mt-1 flex items-center gap-2 flex-wrap">
              <span>Mirage Perfume ERP · Dhaka</span>
              <span>·</span>
              <span className="font-num font-medium text-[var(--text)]">
                As of {asOfTimestamp || 'Loading...'}
              </span>
              <span>·</span>
              <span>Period: {periodLabel}</span>
            </p>
          </div>

          {/* Controls: Period Selector, Compare Mode, Language, Utilities */}
          <div className="flex items-center gap-2 flex-wrap print:hidden">
            {/* Period Buttons (scroll horizontally on tight phones) */}
            <div className="flex items-center bg-[var(--surface-sunken)] rounded-lg p-0.5 border border-[var(--border)] overflow-x-auto max-w-full">
              {PERIOD_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPeriod(p.id);
                    setSalesAllTime(false);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    period === p.id
                      ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Comparison Mode */}
            <div className="flex items-center bg-[var(--surface-sunken)] rounded-lg p-0.5 border border-[var(--border)] text-[11.5px]">
              {(
                [
                  { id: 'prev', label: 'vs Prior' },
                  { id: 'yoy', label: 'vs YoY' },
                  { id: 'none', label: 'None' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCompareMode(m.id)}
                  className={`px-2 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    compareMode === m.id
                      ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsBn(!isBn)}
              className="erp-btn-secondary px-2.5 py-1.5 text-[11.5px]"
              title="Toggle English / Bangla"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isBn ? 'EN' : 'বাং'}</span>
            </button>

            <button
              type="button"
              onClick={() => loadDashboardData(true)}
              disabled={loading || refreshing}
              className="erp-btn-secondary p-2 disabled:opacity-50"
              title={t('Refresh', isBn)}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="erp-btn-secondary p-2"
              title="Print executive report"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              disabled={!settings}
              className="erp-btn-secondary p-2 disabled:opacity-50"
              title="Configure thresholds & accounting controls"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Custom Date Range */}
        {period === 'custom' && (
          <div className="pt-3 border-t border-[var(--border)] flex items-center gap-2.5 text-[12px] flex-wrap print:hidden">
            <span className="font-semibold text-[var(--text)]">Custom Range:</span>
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="erp-input"
            />
            <span className="text-[var(--text-secondary)]">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="erp-input"
            />
            <button
              type="button"
              onClick={() => loadDashboardData()}
              className="erp-btn-primary"
            >
              Apply
            </button>
          </div>
        )}

        {/* Section Quick Jump Navigation */}
        <nav
          aria-label="Dashboard sections"
          className="pt-2.5 border-t border-[var(--border)] flex items-center gap-1.5 overflow-x-auto print:hidden"
        >
          {JUMP_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollToSection(sec.id)}
              className="px-2.5 py-1 rounded-md text-[11.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] whitespace-nowrap cursor-pointer transition-colors"
            >
              {sec.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Global Error Banner */}
      {error && (
        <div className="p-3 bg-[color-mix(in_srgb,var(--status-red)_10%,var(--surface))] border border-[color-mix(in_srgb,var(--status-red)_35%,transparent)] rounded-xl text-[12px] text-[var(--status-red)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadDashboardData()}
            className="font-bold underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* 1. ACTION CENTER (Period-independent exception queue) */}
      <ActionCenterSection
        items={overviewData?.actions || []}
        monitoringGaps={overviewData?.monitoring_gaps || []}
        onAction={handleAction}
        onNavigate={(link) => setActivePath(link)}
        isBn={isBn}
      />

      {/* 2. EXECUTIVE FINANCIAL PERFORMANCE (6 Period Flow KPIs) */}
      <OwnerScorecardGrid
        scorecard={overviewData?.scorecard}
        loading={loading}
        onDrill={handleDrill}
        periodLabel={periodLabel}
        compareLabel={compareLabel}
        isBn={isBn}
      />

      {/* 3. FINANCIAL POSITION & LIQUIDITY (Point-in-time live balances) */}
      <FinancialPositionSection
        position={overviewData?.financial_position}
        scorecard={overviewData?.scorecard}
        onDrill={handleDrill}
        onNavigate={(path) => setActivePath(path)}
        isBn={isBn}
      />

      {/* 4. SALES, CHANNELS, RETAIL VS WHOLESALE & PAYMENT MIX */}
      <SalesAnalyticsSection
        salesData={salesData}
        onDrill={handleDrill}
        allTimeActive={salesAllTime}
        onToggleAllTime={() => handleToggleAllTimeSales()}
        isBn={isBn}
      />

      {/* 5. WHOLESALE & B2B (Collapsible) */}
      <WholesaleSection wholesaleData={wholesaleData} onDrill={handleDrill} isBn={isBn} />

      {/* 6. CUSTOMER RECEIVABLES & CREDIT CONTROL */}
      <ReceivablesSection receivablesData={receivablesData} onDrill={handleDrill} isBn={isBn} />

      {/* 7. SUPPLIER PAYABLES, IMPORTS & FX EXPOSURE */}
      <PayablesSection payablesData={payablesData} onDrill={handleDrill} isBn={isBn} />

      {/* 8. COURIER & COD CONTROL */}
      <CourierCodSection courierData={courierData} onDrill={handleDrill} isBn={isBn} />

      {/* 9. CASH FLOW, LIQUIDITY RATIOS & 30-DAY FORECAST */}
      <CashWorkingCapitalSection cashData={cashData} onDrill={handleDrill} isBn={isBn} />

      {/* 10. EXPENSES, P&L MARGINS & BUDGETS */}
      <ExpensesSection
        expensesData={expensesData}
        onDrill={handleDrill}
        onNavigate={(path) => setActivePath(path)}
        isBn={isBn}
      />

      {/* 11. INVENTORY & PERFUME CONTROLS */}
      <InventorySection inventoryData={inventoryData} onDrill={handleDrill} isBn={isBn} />

      {/* 12. CUSTOMER, SUPPLIER & SEASONALITY INTELLIGENCE */}
      <IntelligenceSection
        intelligenceData={intelligenceData}
        onOpenAllTimeSales={handleOpenAllTimeFromIntelligence}
        isBn={isBn}
      />

      {/* 13. FINANCIAL DATA TRUST & INTEGRITY */}
      <DataHealthSection
        healthData={healthData}
        onRefresh={() => loadDashboardData(true)}
        onNavigate={(path) => setActivePath(path)}
        isRefreshing={refreshing}
        isBn={isBn}
      />

      {/* SLIDE-OVER AUDIT DRILL DRAWER */}
      <OwnerDrillDrawer
        isOpen={Boolean(drillMetric)}
        onClose={() => setDrillMetric(null)}
        drillData={drillData}
        isLoading={drillLoading}
        isBn={isBn}
      />

      {/* SETTINGS MODAL */}
      <OwnerSettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />
    </div>
  );
};
