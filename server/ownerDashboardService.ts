import { db } from './db';
import { OFFICIAL_TESTERS } from '../src/lib/testerTypes';
import {
  ActionCenterItem,
  DashboardSettings,
  DataHealthCheck,
  DataHealthReport,
  OwnerCashData,
  OwnerCompareMode,
  OwnerCourierData,
  OwnerDrillResponse,
  OwnerDrillRow,
  OwnerExpensesData,
  OwnerFinancialPosition,
  OwnerIntelligenceData,
  OwnerInventoryData,
  OwnerOverviewData,
  OwnerPayablesData,
  OwnerPeriodKey,
  OwnerReceivablesData,
  OwnerSalesData,
  OwnerScorecard,
  OwnerWholesaleData,
} from '../src/types';

// Default configuration settings (§3)
export const DEFAULT_DASHBOARD_SETTINGS: DashboardSettings = {
  revenue_recognition_cod: 'delivery',
  inventory_valuation: 'wac',
  overdue_definition: 'past_due_date',
  aging_buckets: ['current', '1-30', '31-60', '61-90', '90+'],
  payment_allocation: 'fifo_oldest',
  dso_method: 'countback',
  credit_limit_warn_pct: 80,
  credit_limit_breach_pct: 100,
  credit_eligibility: 'identified_only',
  bad_debt_allowance_active: false,
  vat_registered: false,
  vat_rate: 0.15,
  week_start: 'saturday',
  fiscal_year_start: '07-01',
  base_currency: 'BDT',
  minimum_cash_threshold: 50000,
  slow_moving_days: 90,
  dead_stock_days: 180,
  annual_financing_rate: 0.12,
};

let currentSettings: DashboardSettings = { ...DEFAULT_DASHBOARD_SETTINGS };
const actionItemOverrides = new Map<string, { status: 'snoozed' | 'resolved'; snoozed_until?: string }>();

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

export function roundMoney(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

export function formatBDT(amount: number, compact: boolean = false): string {
  const num = roundMoney(amount);
  const isNeg = num < 0;
  const abs = Math.abs(num);

  if (compact) {
    if (abs >= 10000000) return `${isNeg ? '−' : ''}৳${(abs / 10000000).toFixed(1)}Cr`;
    if (abs >= 100000) return `${isNeg ? '−' : ''}৳${(abs / 100000).toFixed(1)}L`;
    return `${isNeg ? '−' : ''}৳${abs.toLocaleString('en-US')}`;
  }

  const parts = abs.toFixed(0).split('.');
  let lastThree = parts[0].substring(parts[0].length - 3);
  const otherNumbers = parts[0].substring(0, parts[0].length - 3);
  if (otherNumbers !== '') lastThree = ',' + lastThree;
  const formatted = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
  return `${isNeg ? '−' : ''}৳${formatted}`;
}

export function computeLargestRemainderPercentages(
  items: Array<{ key: string; value: number }> | number[]
): any {
  if (!items || items.length === 0) return [];
  const isNumArray = typeof items[0] === 'number';
  const normalized: Array<{ key: string; value: number; origIndex: number }> = isNumArray
    ? (items as number[]).map((v, i) => ({ key: String(i), value: Number(v) || 0, origIndex: i }))
    : (items as Array<{ key: string; value: number }>).map((item, i) => ({
        key: item.key,
        value: Number(item.value) || 0,
        origIndex: i,
      }));

  const total = normalized.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  if (total <= 0) {
    return isNumArray ? normalized.map(() => 0) : normalized.map((item) => ({ key: item.key, pct: 0 }));
  }

  const rawPcts = normalized.map((item) => {
    const raw = (Math.max(0, item.value) / total) * 100;
    const floor = Math.floor(raw * 10) / 10;
    const remainder = raw - floor;
    return { key: item.key, floor, remainder, origIndex: item.origIndex };
  });

  const sumFloor = rawPcts.reduce((acc, curr) => acc + curr.floor, 0);
  let difference = Math.round((100 - sumFloor) * 10);

  rawPcts.sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < rawPcts.length && difference > 0; i++) {
    rawPcts[i].floor = Math.round((rawPcts[i].floor + 0.1) * 10) / 10;
    difference--;
  }

  rawPcts.sort((a, b) => a.origIndex - b.origIndex);
  if (isNumArray) return rawPcts.map((item) => Math.round(item.floor * 10) / 10);
  return rawPcts.map((item) => ({ key: item.key, pct: Math.round(item.floor * 10) / 10 }));
}

export function toDhakaYmd(date: Date): string {
  const shifted = new Date(date.getTime() + DHAKA_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dhakaStartOfDay(year: number, month0: number, day: number): Date {
  return new Date(Date.UTC(year, month0, day, 0, 0, 0, 0) - DHAKA_OFFSET_MS);
}

function dhakaEndOfDay(year: number, month0: number, day: number): Date {
  return new Date(Date.UTC(year, month0, day, 23, 59, 59, 999) - DHAKA_OFFSET_MS);
}

function parseInputDateDhaka(dateStr: string, endOfDay: boolean): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return endOfDay ? dhakaEndOfDay(y, m - 1, d) : dhakaStartOfDay(y, m - 1, d);
  }
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

const PERIOD_LABELS: Record<OwnerPeriodKey, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  this_month: 'This Month',
  last_month: 'Last Month',
  mtd: 'Month to Date',
  qtd: 'Quarter to Date',
  ytd: 'Year to Date',
  fytd: 'Fiscal YTD',
  '12m': 'Last 12 Months',
  all_time: 'All Time Historical',
  custom: 'Custom Range',
};

export function parsePeriodDates(
  key?: OwnerPeriodKey,
  customFrom?: string,
  customTo?: string,
  compareMode: OwnerCompareMode = 'prev',
  options?: { allowAllTime?: boolean }
): {
  periodKey: OwnerPeriodKey;
  label: string;
  from: Date;
  to: Date;
  startDate: string;
  endDate: string;
  startYmd: string;
  endYmd: string;
  elapsedDays: number;
  compareFrom?: Date;
  compareTo?: Date;
  compareLabel?: string;
} {
  let pKey: OwnerPeriodKey = key || 'this_month';
  if (pKey === 'all_time' && !options?.allowAllTime) {
    pKey = 'this_month';
  }

  const now = new Date();
  const dhakaNow = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const y = dhakaNow.getUTCFullYear();
  const m = dhakaNow.getUTCMonth();
  const d = dhakaNow.getUTCDate();

  let from: Date;
  let to: Date = new Date(now);
  let compareFrom: Date | undefined;
  let compareTo: Date | undefined;
  let compareLabel: string | undefined;

  if (pKey === 'custom' && customFrom && customTo) {
    from = parseInputDateDhaka(customFrom, false);
    to = parseInputDateDhaka(customTo, true);
  } else if (pKey === 'today') {
    from = dhakaStartOfDay(y, m, d);
  } else if (pKey === 'yesterday') {
    from = dhakaStartOfDay(y, m, d - 1);
    to = dhakaEndOfDay(y, m, d - 1);
  } else if (pKey === '7d') {
    from = dhakaStartOfDay(y, m, d - 6);
  } else if (pKey === '30d') {
    from = dhakaStartOfDay(y, m, d - 29);
  } else if (pKey === 'this_month' || pKey === 'mtd') {
    from = dhakaStartOfDay(y, m, 1);
  } else if (pKey === 'last_month') {
    from = dhakaStartOfDay(y, m - 1, 1);
    to = dhakaEndOfDay(y, m, 0);
  } else if (pKey === 'qtd') {
    const qMonth = Math.floor(m / 3) * 3;
    from = dhakaStartOfDay(y, qMonth, 1);
  } else if (pKey === 'ytd') {
    from = dhakaStartOfDay(y, 0, 1);
  } else if (pKey === 'fytd') {
    const fyYear = m < 6 ? y - 1 : y;
    from = dhakaStartOfDay(fyYear, 6, 1);
  } else if (pKey === '12m') {
    from = dhakaStartOfDay(y, m - 11, 1);
  } else if (pKey === 'all_time') {
    let earliest = now.getTime();
    for (const o of db.orders.values()) {
      const t = new Date(o.transaction_date || o.created_at).getTime();
      if (!isNaN(t) && t < earliest) earliest = t;
    }
    for (const je of db.journalEntries) {
      const t = new Date(je.date).getTime();
      if (!isNaN(t) && t < earliest) earliest = t;
    }
    from = new Date(earliest - 24 * 60 * 60 * 1000);
  } else {
    from = dhakaStartOfDay(y, m, 1);
  }

  const durationMs = Math.max(1, to.getTime() - from.getTime());
  const elapsedDays = Math.max(1, Math.ceil(durationMs / 86400000));

  if (pKey !== 'all_time' && compareMode !== 'none') {
    if (compareMode === 'prev') {
      if (pKey === 'this_month' || pKey === 'mtd') {
        const prevStart = dhakaStartOfDay(y, m - 1, 1);
        const prevMonthEnd = dhakaEndOfDay(y, m, 0);
        compareFrom = prevStart;
        compareTo = new Date(Math.min(prevMonthEnd.getTime(), prevStart.getTime() + durationMs));
        compareLabel = `Prior month (${elapsedDays}d elapsed)`;
      } else if (pKey === 'last_month') {
        compareFrom = dhakaStartOfDay(y, m - 2, 1);
        compareTo = dhakaEndOfDay(y, m - 1, 0);
        compareLabel = 'Month before last';
      } else if (pKey === 'qtd') {
        const qMonth = Math.floor(m / 3) * 3;
        const prevQStart = dhakaStartOfDay(y, qMonth - 3, 1);
        const prevQEnd = dhakaEndOfDay(y, qMonth, 0);
        compareFrom = prevQStart;
        compareTo = new Date(Math.min(prevQEnd.getTime(), prevQStart.getTime() + durationMs));
        compareLabel = `Prior quarter (${elapsedDays}d elapsed)`;
      } else if (pKey === 'ytd') {
        const prevYStart = dhakaStartOfDay(y - 1, 0, 1);
        const prevYEnd = dhakaEndOfDay(y - 1, 11, 31);
        compareFrom = prevYStart;
        compareTo = new Date(Math.min(prevYEnd.getTime(), prevYStart.getTime() + durationMs));
        compareLabel = `Prior year YTD (${elapsedDays}d elapsed)`;
      } else if (pKey === 'fytd') {
        const fyYear = m < 6 ? y - 1 : y;
        const prevFyStart = dhakaStartOfDay(fyYear - 1, 6, 1);
        const prevFyEnd = dhakaEndOfDay(fyYear, 5, 30);
        compareFrom = prevFyStart;
        compareTo = new Date(Math.min(prevFyEnd.getTime(), prevFyStart.getTime() + durationMs));
        compareLabel = `Prior FY (${elapsedDays}d elapsed)`;
      } else {
        compareTo = new Date(from.getTime() - 1);
        compareFrom = new Date(compareTo.getTime() - durationMs);
        compareLabel = 'Prior period';
      }
    } else if (compareMode === 'yoy') {
      const f = new Date(from);
      const t = new Date(to);
      f.setUTCFullYear(f.getUTCFullYear() - 1);
      t.setUTCFullYear(t.getUTCFullYear() - 1);
      compareFrom = f;
      compareTo = t;
      compareLabel = 'Same period last year';
    }
  }

  return {
    periodKey: pKey,
    label: PERIOD_LABELS[pKey] || pKey,
    from,
    to,
    startDate: from.toISOString(),
    endDate: to.toISOString(),
    startYmd: toDhakaYmd(from),
    endYmd: toDhakaYmd(to),
    elapsedDays,
    compareFrom,
    compareTo,
    compareLabel,
  };
}

// ----------------------------------------------------------------------------
// HELPERS FOR AUTHORITATIVE ORDER RECOGNITION & GL CLASSIFICATION
// ----------------------------------------------------------------------------
function isOrderRecognizedInWindow(o: any, fromMs: number, toMs: number): boolean {
  if (o.status === 'cancelled') return false;
  const recognizedDate =
    o.channel === 'walk-in'
      ? new Date(o.transaction_date || o.created_at).getTime()
      : new Date(o.delivered_at || o.updated_at || o.created_at).getTime();

  if (o.channel === 'walk-in') {
    return recognizedDate >= fromMs && recognizedDate <= toMs;
  }
  const basis = currentSettings.revenue_recognition_cod;
  if (basis === 'order') {
    const orderMs = new Date(o.transaction_date || o.created_at).getTime();
    return orderMs >= fromMs && orderMs <= toMs;
  }
  if (basis === 'dispatch') {
    const dispMs = new Date(o.dispatched_at || o.updated_at || o.created_at).getTime();
    return ['dispatched', 'delivered'].includes(o.status) && dispMs >= fromMs && dispMs <= toMs;
  }
  return o.status === 'delivered' && recognizedDate >= fromMs && recognizedDate <= toMs;
}

function getOrderNetGoods(o: any): number {
  const subtotal = Number(o.subtotal || 0);
  const discount = Number(o.discount_amount || 0);
  if (subtotal > 0) return Math.max(0, subtotal - discount);
  return Math.max(0, Number(o.total || 0) - Number(o.delivery_charge || 0) - Number(o.extra_fee_total || 0));
}

function getOrderCogs(o: any): number {
  let cogs = 0;
  for (const item of o.items || []) {
    const unitCost =
      item.unit_cost_at_sale !== undefined && item.unit_cost_at_sale !== null
        ? Number(item.unit_cost_at_sale)
        : Number(db.products.get(item.product_id)?.avg_cost || 0);
    cogs += (Number(item.quantity) || 1) * unitCost;
  }
  return cogs;
}

function getCashAccountIds(): Set<string> {
  const ids = new Set<string>(['acc_cash', 'acc_bank', 'acc_bank_personal', 'acc_bkash', 'acc_nagad']);
  for (const acc of db.paymentAccounts.values()) {
    if (acc.linked_chart_account_id) ids.add(acc.linked_chart_account_id);
  }
  return ids;
}

function getGlBalancesAsOf(ymd: string): Map<string, number> {
  const tb = db.generateTrialBalanceReport({ asOfDate: ymd });
  const map = new Map<string, number>();
  for (const a of tb.accounts) {
    map.set(a.id, a.net_balance);
  }
  return map;
}

function getMissingPrerequisites(): string[] {
  const gaps: string[] = [];
  let hasFormalCreditLimits = false;
  for (const c of db.customers.values()) {
    if ((c as any).credit_limit !== undefined || (c as any).credit_hold !== undefined) {
      hasFormalCreditLimits = true;
      break;
    }
  }
  if (!hasFormalCreditLimits) {
    gaps.push('Customer formal credit_limit & credit_hold fields are not modeled on Customer records (wholesale accounts use ৳50,000 policy baseline).');
  }
  gaps.push('Post-dated Cheque Register is not yet configured in ERP — no cheque tracking subledger exists.');
  gaps.push('Order & PO per-invoice due_date fields are inferred from policy defaults (Net 14 for customer credit, Net 30 for suppliers).');
  gaps.push('Corporate income tax / interest expense accounts are not separated on Chart of Accounts; Net Profit equals Net Operating Profit.');
  return gaps;
}

export function getMonitoringGaps(): string[] {
  return getMissingPrerequisites();
}

// ----------------------------------------------------------------------------
// DATA HEALTH CHECKS ENGINE (§6.9)
// ----------------------------------------------------------------------------
export function runDataHealthChecks(): DataHealthReport {
  const checks: DataHealthCheck[] = [];
  const rpSummary = db.getReceivePaySummary();
  const todayYmd = toDhakaYmd(new Date());
  const glBal = getGlBalancesAsOf(todayYmd);

  // Check 1: Customer A/R subledger vs GL (1110)
  const glCustomerRec = roundMoney(glBal.get('acc_cust_rec') ?? Math.abs(db.accounts.get('acc_cust_rec')?.balance || 0));
  const subledgerCustomerRec = roundMoney(rpSummary.totals.total_customer_receivable);
  const custDiff = Math.abs(glCustomerRec - subledgerCustomerRec);
  checks.push({
    id: 'health_ar_subledger',
    name: 'Customer A/R Subledger vs. GL Control (1110)',
    status: custDiff <= 1 ? 'pass' : 'warn',
    expected: glCustomerRec,
    actual: subledgerCustomerRec,
    difference: roundMoney(custDiff),
    tolerance: 1.0,
    detail:
      custDiff <= 1
        ? 'Customer credit receivable subledger matches GL control account 1110.'
        : `Discrepancy of ৳${custDiff.toFixed(2)} between Customer A/R subledger and GL account 1110.`,
    drill_link: '/accounting/payable-receivable?tab=customers',
  });

  // Check 2: Courier clearing vs GL (1100)
  const glCourierRec = roundMoney(glBal.get('acc_courier_rec') ?? Math.abs(db.accounts.get('acc_courier_rec')?.balance || 0));
  let subledgerCourierRec = 0;
  for (const b of db.courierBookings.values()) {
    if (b.status === 'delivered' && !b.settlement_batch_id) {
      subledgerCourierRec += Number(b.cod_amount || 0);
    }
  }
  const courierDiff = Math.abs(glCourierRec - subledgerCourierRec);
  checks.push({
    id: 'health_courier_subledger',
    name: 'Courier Clearing vs. GL Control (1100)',
    status: courierDiff <= 5 ? 'pass' : 'warn',
    expected: glCourierRec,
    actual: roundMoney(subledgerCourierRec),
    difference: roundMoney(courierDiff),
    tolerance: 5.0,
    detail:
      courierDiff <= 5
        ? 'Delivered unsettled courier parcels match GL courier receivable 1100.'
        : `Discrepancy of ৳${courierDiff.toFixed(2)} between delivered courier bookings and GL 1100.`,
    drill_link: '/courier/reconciliation',
  });

  // Check 3: Supplier A/P subledger vs GL (2010)
  const glSuppPay = roundMoney(glBal.get('acc_supp_pay') ?? Math.abs(db.accounts.get('acc_supp_pay')?.balance || 0));
  const subledgerSuppPay = roundMoney(rpSummary.totals.total_supplier_payable);
  const suppDiff = Math.abs(glSuppPay - subledgerSuppPay);
  checks.push({
    id: 'health_ap_subledger',
    name: 'Supplier A/P Subledger vs. GL Control (2010)',
    status: suppDiff <= 5 ? 'pass' : 'warn',
    expected: glSuppPay,
    actual: subledgerSuppPay,
    difference: roundMoney(suppDiff),
    tolerance: 5.0,
    detail:
      suppDiff <= 5
        ? 'Supplier payables subledger matches GL Supplier Payables 2010.'
        : `Discrepancy of ৳${suppDiff.toFixed(2)} between Supplier subledger and GL account 2010.`,
    drill_link: '/purchasing/reconciliation',
  });

  // Check 4: Inventory valuation vs GL (1200)
  const glInventory = roundMoney(glBal.get('acc_inventory') ?? Math.abs(db.accounts.get('acc_inventory')?.balance || 0));
  let computedInventoryValuation = 0;
  for (const p of db.products.values()) {
    if (p.active !== false) {
      const stock = db.getProductStockSummary(p.id);
      computedInventoryValuation += (stock.on_hand || 0) * (p.avg_cost || 0);
    }
  }
  const invDiff = Math.abs(glInventory - computedInventoryValuation);
  checks.push({
    id: 'health_inventory_valuation',
    name: 'Inventory Valuation vs. GL Inventory Asset (1200)',
    status: invDiff <= 50 ? 'pass' : 'warn',
    expected: glInventory,
    actual: roundMoney(computedInventoryValuation),
    difference: roundMoney(invDiff),
    tolerance: 50.0,
    detail:
      invDiff <= 50
        ? 'Physical stock valuation ties to general ledger inventory asset.'
        : `Inventory valuation variance of ৳${invDiff.toFixed(2)} detected vs GL account 1200.`,
    drill_link: '/inventory/stock-report',
  });

  // Check 5: Journal Dr == Cr equilibrium
  let unbalancedCount = 0;
  for (const entry of db.journalEntries) {
    const dr = entry.lines.reduce((s, l) => s + (l.debit || 0), 0);
    const cr = entry.lines.reduce((s, l) => s + (l.credit || 0), 0);
    if (Math.abs(dr - cr) > 0.01) unbalancedCount++;
  }
  checks.push({
    id: 'health_journal_balanced',
    name: 'General Ledger Debit / Credit Equilibrium',
    status: unbalancedCount === 0 ? 'pass' : 'fail',
    expected: 0,
    actual: unbalancedCount,
    difference: unbalancedCount,
    detail:
      unbalancedCount === 0
        ? `All ${db.journalEntries.length} double-entry journal entries strictly balance.`
        : `CRITICAL: ${unbalancedCount} unbalanced journal entries detected!`,
    drill_link: '/accounting/ledger',
  });

  // Check 6: Negative inventory check
  let negativeStockCount = 0;
  for (const p of db.products.values()) {
    const stock = db.getProductStockSummary(p.id);
    if (stock.on_hand < 0 || stock.available < 0) negativeStockCount++;
  }
  checks.push({
    id: 'health_negative_inventory',
    name: 'Negative Stock Verification',
    status: negativeStockCount === 0 ? 'pass' : 'fail',
    expected: 0,
    actual: negativeStockCount,
    detail:
      negativeStockCount === 0
        ? 'Zero negative stock on hand or available across warehouses.'
        : `CRITICAL: ${negativeStockCount} SKUs have negative stock balances.`,
    drill_link: '/inventory/stock-alerts',
  });

  // Check 7: Integrate ERP cross-check report (Operational Sales & Payments vs GL)
  const crossCheck = db.generateFinancialCrossCheckReport();
  const salesCross = crossCheck.checks.find((c) => c.id === 'chk_sales_rev');
  if (salesCross) {
    checks.push({
      id: 'health_sales_gl_crosscheck',
      name: salesCross.title,
      status: salesCross.is_balanced ? 'pass' : 'warn',
      expected: roundMoney(salesCross.accounting_amount),
      actual: roundMoney(salesCross.operational_amount),
      difference: roundMoney(salesCross.variance),
      tolerance: 1.0,
      detail: salesCross.notes,
      drill_link: '/accounting/reconciliation',
    });
  }

  // Check 8: Orders channel & sale_type completeness
  let incompleteOrders = 0;
  for (const o of db.orders.values()) {
    if (!o.channel || !o.sale_type) incompleteOrders++;
  }
  checks.push({
    id: 'health_orders_metadata',
    name: 'Order Classification Completeness (Channel & Segment)',
    status: incompleteOrders === 0 ? 'pass' : 'warn',
    expected: 0,
    actual: incompleteOrders,
    detail:
      incompleteOrders === 0
        ? 'All orders have valid sales channel and sale_type metadata.'
        : `${incompleteOrders} orders have missing sales channel or segment.`,
    drill_link: '/orders',
  });

  // Check 9: Unposted cashier till closings or variances
  const unapprovedClosings = Array.from(db.cashierDailyClosings.values()).filter(
    (c) => c.status !== 'approved'
  ).length;
  checks.push({
    id: 'health_till_closings',
    name: 'Cashier Daily Closing Verification',
    status: unapprovedClosings === 0 ? 'pass' : 'warn',
    expected: 0,
    actual: unapprovedClosings,
    detail:
      unapprovedClosings === 0
        ? 'All submitted daily till closings are approved.'
        : `${unapprovedClosings} daily till closing shift(s) still awaiting submission or manager approval.`,
    drill_link: '/accounting/daily-closing',
  });

  const passedCount = checks.filter((c) => c.status === 'pass').length;
  const warningCount = checks.filter((c) => c.status === 'warn').length;
  const failedCount = checks.filter((c) => c.status === 'fail').length;
  const affectedAreas = checks.filter((c) => c.status !== 'pass').map((c) => c.name);

  return {
    overall_status: failedCount > 0 ? 'fail' : warningCount > 0 ? 'warn' : 'pass',
    passed_count: passedCount,
    warning_count: warningCount,
    failed_count: failedCount,
    is_reconciled: failedCount === 0 && warningCount === 0,
    affected_areas: affectedAreas,
    missing_prerequisites: getMissingPrerequisites(),
    last_checked_at: new Date().toISOString(),
    checks,
  };
}

// ----------------------------------------------------------------------------
// REAL 30-DAY PRODUCT SALES VELOCITY HELPER
// ----------------------------------------------------------------------------
function compute30DayProductVelocity(): Map<string, number> {
  const cutoff = Date.now() - 30 * 86400000;
  const unitsSold = new Map<string, number>();
  for (const o of db.orders.values()) {
    if (o.status === 'cancelled') continue;
    const ms = new Date(o.transaction_date || o.created_at).getTime();
    if (ms >= cutoff) {
      for (const item of o.items || []) {
        unitsSold.set(item.product_id, (unitsSold.get(item.product_id) || 0) + (Number(item.quantity) || 1));
      }
    }
  }
  const dailyMap = new Map<string, number>();
  for (const [pid, qty] of unitsSold.entries()) {
    dailyMap.set(pid, qty / 30);
  }
  return dailyMap;
}

// ----------------------------------------------------------------------------
// ACTION CENTER (LIVE PERIOD-INDEPENDENT EXCEPTIONS)
// ----------------------------------------------------------------------------
export function generateActionCenterItems(): ActionCenterItem[] {
  const items: ActionCenterItem[] = [];
  const nowMs = Date.now();
  const rpSummary = db.getReceivePaySummary();

  const pushIfActive = (item: ActionCenterItem) => {
    const override = actionItemOverrides.get(item.id);
    if (override?.status === 'resolved') return;
    if (override?.status === 'snoozed' && override.snoozed_until && new Date(override.snoozed_until).getTime() > nowMs) {
      item.status = 'snoozed';
      item.snoozed_until = override.snoozed_until;
    }
    items.push(item);
  };

  // 1. Customer Credit Breaches & Overdue > 15d
  for (const row of rpSummary.customers) {
    const cust = db.customers.get(row.party_id);
    const due = row.outstanding_due || 0;
    const limit = (cust as any)?.credit_limit ?? (cust?.customer_type === 'wholesale' ? 50000 : 0);
    if (limit > 0 && due > limit) {
      const breachAmount = roundMoney(due - limit);
      pushIfActive({
        id: `act_credit_limit_${row.party_id}`,
        category: 'customer_credit',
        severity: 'critical',
        department: 'Finance',
        title: `Credit limit breached: ${row.name}`,
        description: `Balance of ৳${due.toLocaleString()} exceeds policy limit of ৳${limit.toLocaleString()} by ৳${breachAmount.toLocaleString()}.`,
        amount: breachAmount,
        entity_type: 'customer',
        entity_id: row.party_id,
        status: 'pending',
        action_type: 'hold',
        link: `/customers?id=${row.party_id}`,
      });
    } else if (due > 0) {
      try {
        const unpaid = db.getCustomerDirectUnpaidInvoices(row.party_id);
        let maxPastDue = 0;
        for (const inv of unpaid) {
          const pastDue = Math.floor((nowMs - new Date(inv.invoice_date).getTime()) / 86400000) - 14;
          if (pastDue > maxPastDue) maxPastDue = pastDue;
        }
        if (maxPastDue > 15) {
          pushIfActive({
            id: `act_ar_overdue_${row.party_id}`,
            category: 'customer_credit',
            severity: maxPastDue > 45 ? 'critical' : 'warning',
            department: 'Finance',
            title: `Overdue receivable (${maxPastDue}d): ${row.name}`,
            description: `৳${roundMoney(due).toLocaleString()} past Net 14 policy term across ${unpaid.length} open invoice(s).`,
            amount: roundMoney(due),
            age_days: maxPastDue,
            entity_type: 'customer',
            entity_id: row.party_id,
            status: 'pending',
            action_type: 'open',
            link: `/accounting/payable-receivable?tab=customers`,
          });
        }
      } catch {}
    }

    if (row.advance_balance >= 5000) {
      pushIfActive({
        id: `act_cust_adv_${row.party_id}`,
        category: 'unapplied_advance',
        severity: 'info',
        department: 'Finance',
        title: `Unapplied customer advance: ${row.name}`,
        description: `৳${roundMoney(row.advance_balance).toLocaleString()} unapplied credit waiting to settle against future or open invoices.`,
        amount: roundMoney(row.advance_balance),
        entity_type: 'customer',
        entity_id: row.party_id,
        status: 'pending',
        action_type: 'open',
        link: `/accounting/payable-receivable?tab=customers`,
      });
    }
  }

  // 2. Supplier Invoices Overdue or Due <= 7d + Delayed POs
  for (const po of db.purchaseOrders.values()) {
    if (po.status === 'cancelled' || po.status === 'draft') continue;
    const dueAmount = Math.max(0, roundMoney((po.total_amount_bdt || 0) - (po.amount_paid_bdt || 0)));
    if (dueAmount > 0) {
      const baseStr = po.order_date || po.created_at;
      const baseMs = baseStr ? new Date(baseStr).getTime() : 0;
      const dueMs = baseMs ? baseMs + 30 * 86400000 : 0;
      const daysLeft = dueMs ? Math.round((dueMs - nowMs) / 86400000) : 999;
      if (daysLeft <= 7) {
        const isOverdue = daysLeft < 0;
        pushIfActive({
          id: `act_supp_due_${po.id}`,
          category: 'supplier_invoice',
          severity: isOverdue ? 'critical' : 'warning',
          department: 'Finance',
          title: isOverdue
            ? `Supplier bill overdue: ${po.supplier_name}`
            : `Supplier payment due in ${Math.max(0, daysLeft)}d: ${po.supplier_name}`,
          description: `PO ${po.po_number} balance ৳${dueAmount.toLocaleString()} (inferred Net 30 from order date).`,
          amount: dueAmount,
          age_days: isOverdue ? Math.abs(daysLeft) : 0,
          due_date: dueMs ? new Date(dueMs).toISOString().split('T')[0] : undefined,
          entity_type: 'purchase_order',
          entity_id: po.id,
          status: 'pending',
          action_type: 'open',
          link: `/purchasing/orders?id=${po.id}`,
        });
      }
    }

    if ((po.status === 'ordered' || po.status === 'partially_received') && po.expected_delivery_date) {
      const expMs = new Date(po.expected_delivery_date).getTime();
      if (!isNaN(expMs) && nowMs > expMs) {
        const lateDays = Math.max(1, Math.floor((nowMs - expMs) / 86400000));
        pushIfActive({
          id: `act_po_late_${po.id}`,
          category: 'po_awaiting',
          severity: lateDays > 7 ? 'warning' : 'info',
          department: 'Supply Chain',
          title: `Import shipment overdue for GRN: ${po.po_number}`,
          description: `Expected ${po.expected_delivery_date} (${lateDays}d overdue) from ${po.supplier_name}.`,
          amount: roundMoney(po.total_amount_bdt || 0),
          age_days: lateDays,
          entity_type: 'purchase_order',
          entity_id: po.id,
          status: 'pending',
          action_type: 'open',
          link: `/purchasing/orders?id=${po.id}`,
        });
      }
    }
  }

  // 3. Courier Variances, SLA Delays (>5d), and Unprocessed RTOs
  let overdueCourierAmt = 0;
  let overdueCourierCount = 0;
  let rtoCount = 0;
  let rtoValue = 0;

  for (const b of db.courierBookings.values()) {
    if (b.status === 'delivered' && !b.settlement_batch_id) {
      const delivMs = new Date((b as any).delivered_at || b.updated_at || b.created_at).getTime();
      const ageDays = Math.floor((nowMs - delivMs) / 86400000);
      if (ageDays >= 5) {
        overdueCourierCount++;
        const cod = Number(b.cod_amount || 0);
        const fee = Number(b.actual_charge ?? b.estimated_charge ?? b.delivery_charge ?? 70);
        overdueCourierAmt += Math.max(0, cod - fee - roundMoney(cod * 0.01));
      }
    } else if (b.status === 'rto') {
      rtoCount++;
      rtoValue += Number(b.cod_amount || 0);
    }
  }

  if (overdueCourierCount > 0) {
    pushIfActive({
      id: 'act_courier_unsettled_sla',
      category: 'courier_overdue',
      severity: 'warning',
      department: 'Courier Desk',
      title: `${overdueCourierCount} delivered COD parcel(s) unsettled ≥ 5 days`,
      description: `৳${roundMoney(overdueCourierAmt).toLocaleString()} net COD awaiting settlement batch payout.`,
      amount: roundMoney(overdueCourierAmt),
      count: overdueCourierCount,
      status: 'pending',
      action_type: 'open',
      link: '/courier/bookings',
    });
  }

  if (rtoCount > 0) {
    pushIfActive({
      id: 'act_courier_rto',
      category: 'courier_rto',
      severity: 'warning',
      department: 'Courier Desk',
      title: `${rtoCount} active courier RTO return(s) in pipeline`,
      description: `৳${roundMoney(rtoValue).toLocaleString()} COD order value marked RTO — verify physical parcel receipt back into stock.`,
      amount: roundMoney(rtoValue),
      count: rtoCount,
      status: 'pending',
      action_type: 'open',
      link: '/returns',
    });
  }

  for (const batch of db.settlementBatches.values()) {
    const variance = Math.abs(batch.discrepancy_amount || 0);
    if (variance > 10 && (!batch.discrepancy_acknowledged || !batch.discrepancy_notes)) {
      pushIfActive({
        id: `act_courier_var_${batch.id}`,
        category: 'courier_variance',
        severity: 'warning',
        department: 'Courier Desk',
        title: `Courier remittance variance: ${batch.batch_number}`,
        description: `৳${variance.toLocaleString()} discrepancy vs expected net payout requires reason code.`,
        amount: variance,
        entity_type: 'settlement_batch',
        entity_id: batch.id,
        status: 'pending',
        action_type: 'assign',
        link: `/courier/bookings`,
      });
    }
  }

  // 4. Cashier Daily Closings Pending Approval / Variance
  for (const closing of db.cashierDailyClosings.values()) {
    if (closing.status === 'submitted' || closing.status === 'open') {
      pushIfActive({
        id: `act_closing_${closing.id}`,
        category: 'pending_closing',
        severity: Math.abs(closing.cash_variance || 0) > 50 ? 'critical' : 'warning',
        department: 'Finance',
        title: `Cashier closing ${closing.status}: ${closing.business_date}`,
        description: `${closing.cashier_name} — Expected ৳${roundMoney(closing.expected_cash).toLocaleString()}.`,
        amount: roundMoney(closing.expected_cash),
        entity_type: 'closing',
        entity_id: closing.id,
        status: 'pending',
        action_type: 'approve',
        link: '/accounting/daily-closing',
      });
    }
    if (Math.abs(closing.cash_variance || 0) > 10 && closing.status !== 'approved') {
      pushIfActive({
        id: `act_till_var_${closing.id}`,
        category: 'till_variance',
        severity: 'critical',
        department: 'Finance',
        title: `Till variance on ${closing.business_date}: ৳${roundMoney(closing.cash_variance).toLocaleString()}`,
        description: `Declared actual ৳${roundMoney(closing.actual_cash).toLocaleString()} vs system expected ৳${roundMoney(closing.expected_cash).toLocaleString()}.`,
        amount: Math.abs(roundMoney(closing.cash_variance)),
        status: 'pending',
        action_type: 'open',
        link: '/accounting/daily-closing',
      });
    }
  }

  // 5. Pending ERP Approval Requests
  const pendingApprovals = Array.from(db.approvalRequests.values()).filter((a) => a.status === 'pending');
  if (pendingApprovals.length > 0) {
    const totalAmt = pendingApprovals.reduce((s, a) => s + Number(a.impact_amount || 0), 0);
    pushIfActive({
      id: 'act_pending_approvals',
      category: 'pending_approval',
      severity: 'warning',
      department: 'Operations',
      title: `${pendingApprovals.length} workflow approval(s) awaiting review`,
      description: `Includes adjustment/void/write-off requests requiring manager or owner sign-off.`,
      amount: roundMoney(totalAmt),
      count: pendingApprovals.length,
      status: 'pending',
      action_type: 'approve',
      link: '/accounting/daily-closing',
    });
  }

  // 6. Dispatch Delays (> 24h confirmed/packed non-walk-in orders)
  let delayedOrdersCount = 0;
  let delayedOrdersVal = 0;
  for (const o of db.orders.values()) {
    if (o.channel !== 'walk-in' && (o.status === 'confirmed' || o.status === 'packed')) {
      const ageHours = (nowMs - new Date(o.created_at).getTime()) / 3600000;
      if (ageHours >= 24) {
        delayedOrdersCount++;
        delayedOrdersVal += Number(o.total || 0);
      }
    }
  }
  if (delayedOrdersCount > 0) {
    pushIfActive({
      id: 'act_dispatch_delay',
      category: 'order_dispatch_delay',
      severity: 'warning',
      department: 'Operations',
      title: `${delayedOrdersCount} order(s) awaiting packing/dispatch > 24h`,
      description: `৳${roundMoney(delayedOrdersVal).toLocaleString()} in confirmed or packed orders not yet handed over.`,
      amount: roundMoney(delayedOrdersVal),
      count: delayedOrdersCount,
      status: 'pending',
      action_type: 'open',
      link: '/packing',
    });
  }

  // 7. Critical & Out of Stock + Near-Expiry/Expired Perfume Batches
  const velocityMap = compute30DayProductVelocity();
  for (const prod of db.products.values()) {
    if (prod.active === false) continue;
    const stock = db.getProductStockSummary(prod.id);
    const dailyVelocity = velocityMap.get(prod.id) || 0;
    const leadTime = 14;
    const coverDays = dailyVelocity > 0 ? Math.round(stock.available / dailyVelocity) : stock.available > 0 ? 999 : 0;
    if (stock.available === 0 || (stock.available <= (prod.low_stock_threshold || 5) && coverDays < leadTime)) {
      pushIfActive({
        id: `act_stock_crit_${prod.id}`,
        category: 'critical_stock',
        severity: stock.available === 0 ? 'critical' : 'warning',
        department: 'Supply Chain',
        title: stock.available === 0 ? `Out of stock: ${prod.name}` : `Low cover stock: ${prod.name}`,
        description: `${stock.available} available (30d velocity: ${dailyVelocity.toFixed(2)}/day).`,
        amount: roundMoney((prod.avg_cost || prod.selling_price || 0) * Math.max(1, (prod.low_stock_threshold || 5) - stock.available)),
        entity_type: 'product',
        entity_id: prod.id,
        status: 'pending',
        action_type: 'open',
        link: `/inventory/products`,
      });
    }
  }

  for (const batch of db.getBatches()) {
    if ((batch.quantity_remaining || 0) <= 0) continue;
    const expStr = batch.expiry_date || batch.best_before_date;
    if (!expStr) continue;
    const daysLeft = Math.floor((new Date(expStr).getTime() - nowMs) / 86400000);
    if (daysLeft <= 45) {
      const prod = db.products.get(batch.product_id);
      const val = roundMoney((batch.quantity_remaining || 0) * (batch.purchase_cost || prod?.avg_cost || 0));
      pushIfActive({
        id: `act_batch_exp_${batch.id}`,
        category: 'expiry_batch',
        severity: daysLeft <= 0 ? 'critical' : 'warning',
        department: 'Supply Chain',
        title: daysLeft <= 0 ? `Expired perfume batch: ${prod?.name || batch.batch_code}` : `Batch expiring in ${daysLeft}d: ${batch.batch_code}`,
        description: `${batch.quantity_remaining} unit(s) remaining (Expiry ${expStr}).`,
        amount: val,
        age_days: daysLeft,
        due_date: expStr,
        status: 'pending',
        action_type: 'open',
        link: '/inventory/batches',
      });
    }
  }

  // 8. Data Health Failures
  const health = runDataHealthChecks();
  for (const check of health.checks) {
    if (check.status === 'fail') {
      pushIfActive({
        id: `act_health_${check.id}`,
        category: 'reconciliation_fail',
        severity: 'critical',
        department: 'Finance',
        title: `Control Failure: ${check.name}`,
        description: check.detail,
        amount: typeof check.difference === 'number' ? check.difference : undefined,
        status: 'pending',
        action_type: 'open',
        link: check.drill_link || '/accounting/reconciliation',
      });
    }
  }

  const sevRank: Record<ActionCenterItem['severity'], number> = { critical: 0, warning: 1, info: 2 };
  return items.sort((a, b) => {
    if (sevRank[a.severity] !== sevRank[b.severity]) return sevRank[a.severity] - sevRank[b.severity];
    return (b.amount || 0) - (a.amount || 0);
  });
}

// ----------------------------------------------------------------------------
// FINANCIAL POSITION (STRICTLY POINT-IN-TIME AS OF NOW)
// ----------------------------------------------------------------------------
export function computeOwnerFinancialPosition(): OwnerFinancialPosition {
  const nowIso = new Date().toISOString();
  const todayYmd = toDhakaYmd(new Date());
  const bs = db.generateBalanceSheetReport(todayYmd);
  const tbBal = getGlBalancesAsOf(todayYmd);
  const rpSummary = db.getReceivePaySummary();

  const cashAccounts: OwnerFinancialPosition['cash_accounts'] = [];
  let totalCashAcc = 0;
  let cashInHand = 0;
  let bankDeposits = 0;
  let mfsWallets = 0;

  for (const acc of db.paymentAccounts.values()) {
    if (acc.is_active === false) continue;
    const bal = roundMoney(acc.current_balance || 0);
    totalCashAcc += bal;
    if (acc.account_type === 'cash') cashInHand += bal;
    else if (acc.account_type === 'bank') bankDeposits += bal;
    else mfsWallets += bal;

    cashAccounts.push({
      id: acc.id,
      name: acc.account_name,
      account_type: acc.account_type,
      account_number: acc.account_number,
      bank_name: acc.bank_name,
      chart_code: acc.linked_chart_account_code,
      balance: bal,
      updated_at: acc.updated_at || nowIso,
    });
  }

  if (cashAccounts.length === 0) {
    cashInHand = roundMoney(tbBal.get('acc_cash') || 0);
    bankDeposits = roundMoney((tbBal.get('acc_bank') || 0) + (tbBal.get('acc_bank_personal') || 0));
    mfsWallets = roundMoney((tbBal.get('acc_bkash') || 0) + (tbBal.get('acc_nagad') || 0));
    totalCashAcc = roundMoney(cashInHand + bankDeposits + mfsWallets);
  }

  // Till closing status
  let pendingSubmissionCount = 0;
  let pendingApprovalCount = 0;
  let unverifiedCashAmount = 0;
  let verifiedCashToday = 0;
  let lastApprovedDate: string | undefined;

  for (const closing of db.cashierDailyClosings.values()) {
    if (closing.status === 'open') {
      pendingSubmissionCount++;
      unverifiedCashAmount += Number(closing.expected_cash || 0);
    } else if (closing.status === 'submitted') {
      pendingApprovalCount++;
      unverifiedCashAmount += Number(closing.actual_cash || closing.expected_cash || 0);
    } else if (closing.status === 'approved') {
      if (closing.business_date === todayYmd) {
        verifiedCashToday += Number(closing.actual_cash || 0);
      }
      if (!lastApprovedDate || closing.business_date > lastApprovedDate) {
        lastApprovedDate = closing.business_date;
      }
    }
  }

  const custReceivablesSub = roundMoney(rpSummary.totals.total_customer_receivable);
  const custReceivablesGl = roundMoney(tbBal.get('acc_cust_rec') || 0);
  const custAdvSub = roundMoney(rpSummary.totals.total_customer_advance);
  const custAdvGl = roundMoney(tbBal.get('acc_cust_adv') || 0);
  const suppPaySub = roundMoney(rpSummary.totals.total_supplier_payable);
  const suppPayGl = roundMoney(tbBal.get('acc_supp_pay') || 0);
  const suppAdvSub = roundMoney(rpSummary.totals.total_supplier_advance);
  const suppAdvGl = roundMoney(tbBal.get('acc_supp_adv') || 0);

  let subCourierCod = 0;
  for (const b of db.courierBookings.values()) {
    if (b.status === 'delivered' && !b.settlement_batch_id) {
      subCourierCod += Number(b.cod_amount || 0);
    }
  }
  const courierGl = roundMoney(tbBal.get('acc_courier_rec') || 0);

  let invCostSub = 0;
  for (const p of db.products.values()) {
    if (p.active !== false) {
      const s = db.getProductStockSummary(p.id);
      invCostSub += (s.on_hand || 0) * (p.avg_cost || 0);
    }
  }
  const invGl = roundMoney(tbBal.get('acc_inventory') || 0);

  const otherCurrentAssets = roundMoney((tbBal.get('acc_vat_input') || 0) + (tbBal.get('acc_salary_advance') || 0));
  const vatAndTaxPayables = roundMoney(
    (tbBal.get('acc_tax_payable') || 0) +
      (tbBal.get('acc_vat_payable') || 0) +
      (tbBal.get('acc_ait_payable') || 0) +
      (tbBal.get('acc_pf_payable') || 0)
  );

  const cashTotal = roundMoney(totalCashAcc);
  const customerReceivables = custReceivablesGl !== 0 ? custReceivablesGl : custReceivablesSub;
  const courierCodClearing = courierGl !== 0 ? courierGl : roundMoney(subCourierCod);
  const supplierAdvances = suppAdvGl !== 0 ? suppAdvGl : suppAdvSub;
  const inventoryAtCost = invGl !== 0 ? invGl : roundMoney(invCostSub);

  const totalCurrentAssets = roundMoney(
    cashTotal + customerReceivables + courierCodClearing + supplierAdvances + inventoryAtCost + otherCurrentAssets
  );

  const supplierPayables = suppPayGl !== 0 ? suppPayGl : suppPaySub;
  const customerAdvances = custAdvGl !== 0 ? custAdvGl : custAdvSub;
  const otherCurrentLiabilities = roundMoney(Math.max(0, bs.liabilities.total_liabilities - supplierPayables - customerAdvances - vatAndTaxPayables));
  const totalCurrentLiabilities = roundMoney(
    supplierPayables + customerAdvances + vatAndTaxPayables + otherCurrentLiabilities
  );

  return {
    as_of: nowIso,
    cash_accounts: cashAccounts,
    till_closing_status: {
      pending_submission_count: pendingSubmissionCount,
      pending_approval_count: pendingApprovalCount,
      unverified_cash_amount: roundMoney(unverifiedCashAmount),
      verified_cash_today: roundMoney(verifiedCashToday),
      last_approved_date: lastApprovedDate,
    },
    assets: {
      cash_and_equivalents: cashTotal,
      cash_breakdown: {
        cash_in_hand: roundMoney(cashInHand),
        bank_deposits: roundMoney(bankDeposits),
        mfs_wallets: roundMoney(mfsWallets),
      },
      customer_receivables: roundMoney(customerReceivables),
      customer_receivables_reconciled: Math.abs(custReceivablesGl - custReceivablesSub) <= 1,
      courier_cod_clearing: roundMoney(courierCodClearing),
      courier_cod_reconciled: Math.abs(courierGl - subCourierCod) <= 5,
      supplier_advances: roundMoney(supplierAdvances),
      inventory_at_cost: roundMoney(inventoryAtCost),
      inventory_reconciled: Math.abs(invGl - invCostSub) <= 50,
      other_current_assets: otherCurrentAssets,
      total_current_assets: totalCurrentAssets,
    },
    liabilities: {
      supplier_payables: roundMoney(supplierPayables),
      supplier_payables_reconciled: Math.abs(suppPayGl - suppPaySub) <= 5,
      customer_advances: roundMoney(customerAdvances),
      vat_and_tax_payables: vatAndTaxPayables,
      other_current_liabilities: otherCurrentLiabilities,
      total_current_liabilities: totalCurrentLiabilities,
    },
    equity: {
      owner_capital: roundMoney(bs.equity.owner_capital),
      retained_earnings: roundMoney(bs.equity.current_retained_earnings),
      total_equity: roundMoney(bs.equity.total_equity),
      balance_sheet_balanced: bs.is_balanced,
    },
  };
}

// ----------------------------------------------------------------------------
// EXECUTIVE SCORECARD (6 FLOW KPIS + POINT-IN-TIME POSITION STRIP)
// ----------------------------------------------------------------------------
export function computeOwnerScorecard(
  from: Date,
  to: Date,
  compareFrom?: Date,
  compareTo?: Date
): OwnerScorecard {
  const computeWindow = (wFrom: Date, wTo: Date) => {
    const fMs = wFrom.getTime();
    const tMs = wTo.getTime();
    const startYmd = toDhakaYmd(wFrom);
    const endYmd = toDhakaYmd(wTo);
    const pnl = db.generateProfitLossReport(startYmd, endYmd);

    let goodsSales = 0;
    let totalOrders = 0;
    let retailOrders = 0;
    let wholesaleOrders = 0;
    let retailSales = 0;
    let wholesaleSales = 0;
    let orderCogs = 0;

    for (const o of db.orders.values()) {
      if (isOrderRecognizedInWindow(o, fMs, tMs)) {
        const net = getOrderNetGoods(o);
        goodsSales += net;
        orderCogs += getOrderCogs(o);
        totalOrders++;
        if (o.sale_type === 'wholesale') {
          wholesaleOrders++;
          wholesaleSales += net;
        } else {
          retailOrders++;
          retailSales += net;
        }
      }
    }

    let returns = 0;
    for (const ret of db.customerReturns.values()) {
      const rMs = new Date(ret.created_at).getTime();
      if (rMs >= fMs && rMs <= tMs) returns += Number(ret.refund_amount || 0);
    }

    const recognizedNetSales = roundMoney(Math.max(0, goodsSales - returns));
    const pnlNetRevenue = roundMoney(pnl.revenue.net_revenue);
    const glHasActivity = Math.abs(pnlNetRevenue) > 0.01 || pnl.cogs > 0 || pnl.operating_expenses.total_operating_expenses > 0;

    // Prefer GL P&L when journal entries exist for the period; gracefully tie operational order COGS/sales if GL unposted
    const effectiveNetSales = pnl.revenue.product_sales > 0 ? roundMoney(pnl.revenue.product_sales - pnl.revenue.sales_returns) : recognizedNetSales;
    const cogs = pnl.cogs > 0 ? roundMoney(pnl.cogs) : roundMoney(orderCogs);
    const grossProfit = pnl.cogs > 0 || pnl.revenue.net_revenue > 0 ? roundMoney(pnl.gross_profit) : roundMoney(recognizedNetSales - orderCogs);
    const opExpenses = roundMoney(pnl.operating_expenses.total_operating_expenses);
    const opProfit = glHasActivity ? roundMoney(pnl.net_operating_profit) : roundMoney(grossProfit - opExpenses);
    const netProfit = opProfit;

    const aov = totalOrders > 0 ? roundMoney(recognizedNetSales / totalOrders) : 0;
    const retailAov = retailOrders > 0 ? roundMoney(retailSales / retailOrders) : 0;
    const wholesaleAov = wholesaleOrders > 0 ? roundMoney(wholesaleSales / wholesaleOrders) : 0;

    return {
      recognizedNetSales,
      pnlNetRevenue,
      effectiveNetSales,
      cogs,
      grossProfit,
      opExpenses,
      opProfit,
      netProfit,
      totalOrders,
      retailOrders,
      wholesaleOrders,
      aov,
      retailAov,
      wholesaleAov,
      reconciled: Math.abs(recognizedNetSales - (pnl.revenue.product_sales - pnl.revenue.sales_returns)) <= 50,
    };
  };

  const curr = computeWindow(from, to);
  const prev = compareFrom && compareTo ? computeWindow(compareFrom, compareTo) : null;

  const makeCompare = (currVal: number, prevVal: number | null) => {
    if (prev === null || prevVal === null || prevVal === 0) {
      return {
        prev_value: prevVal,
        change_pct: null,
        compare_available: false,
        compare_note: prev === null ? 'Comparison disabled' : 'No prior baseline',
      };
    }
    return {
      prev_value: prevVal,
      change_pct: Math.round(((currVal - prevVal) / Math.abs(prevVal)) * 1000) / 10,
      compare_available: true,
    };
  };

  const grossMarginPct = curr.effectiveNetSales > 0 ? Math.round((curr.grossProfit / curr.effectiveNetSales) * 1000) / 10 : 0;
  const opMarginPct = curr.effectiveNetSales > 0 ? Math.round((curr.opProfit / curr.effectiveNetSales) * 1000) / 10 : 0;
  const netMarginPct = curr.effectiveNetSales > 0 ? Math.round((curr.netProfit / curr.effectiveNetSales) * 1000) / 10 : 0;

  // Point-in-time components (always reflect live current balances, NEVER period-filtered)
  const pos = computeOwnerFinancialPosition();
  const cashByType: Record<string, number> = {
    cash: pos.assets.cash_breakdown.cash_in_hand,
    bank: pos.assets.cash_breakdown.bank_deposits,
    mfs: pos.assets.cash_breakdown.mfs_wallets,
  };

  let cashPrevValue: number | null = null;
  let cashChangePct: number | null = null;
  if (compareTo) {
    const compareBs = db.generateBalanceSheetReport(toDhakaYmd(compareTo));
    const priorCash = roundMoney(
      compareBs.assets.cash_in_hand + compareBs.assets.bank_deposits + compareBs.assets.mfs_wallets
    );
    if (priorCash > 0) {
      cashPrevValue = priorCash;
      cashChangePct = Math.round(((pos.assets.cash_and_equivalents - priorCash) / priorCash) * 1000) / 10;
    }
  }

  const recData = computeOwnerReceivables();
  const payData = computeOwnerPayables();
  const courierData = computeOwnerCourier();
  const invData = computeOwnerInventory();
  const rpSummary = db.getReceivePaySummary();
  const nowIso = new Date().toISOString();

  return {
    net_sales: {
      value: curr.recognizedNetSales,
      recognized_goods_sales: curr.recognizedNetSales,
      pnl_net_revenue: curr.pnlNetRevenue,
      ...makeCompare(curr.recognizedNetSales, prev ? prev.recognizedNetSales : null),
      label: 'Net sales',
      basis: 'period_flow',
      formula: 'recognized goods sales − discounts − returns (excl. delivery)',
      reconciled: curr.reconciled,
    },
    gross_profit: {
      value: curr.grossProfit,
      cogs: curr.cogs,
      margin_pct: grossMarginPct,
      ...makeCompare(curr.grossProfit, prev ? prev.grossProfit : null),
      label: 'Gross profit',
      basis: 'period_flow',
      formula: 'P&L Net Revenue − Cost of Goods Sold (WAC)',
    },
    operating_profit: {
      value: curr.opProfit,
      operating_expenses: curr.opExpenses,
      margin_pct: opMarginPct,
      complete: curr.opExpenses > 0 || db.expenses.size === 0,
      note: curr.opExpenses === 0 && db.expenses.size > 0 ? 'No operating expenses posted in selected window' : undefined,
      ...makeCompare(curr.opProfit, prev ? prev.opProfit : null),
      label: 'Operating profit',
      basis: 'period_flow',
      formula: 'Gross profit − Operating expenses',
    },
    net_profit: {
      value: curr.netProfit,
      margin_pct: netMarginPct,
      complete: true,
      note: 'Equals Operating Profit (no corporate tax/interest accounts configured)',
      ...makeCompare(curr.netProfit, prev ? prev.netProfit : null),
      label: 'Net profit',
      basis: 'period_flow',
      formula: 'Operating profit (pre-tax; matches P&L bottom line)',
    },
    total_orders: {
      value: curr.totalOrders,
      retail_orders: curr.retailOrders,
      wholesale_orders: curr.wholesaleOrders,
      ...makeCompare(curr.totalOrders, prev ? prev.totalOrders : null),
      label: 'Total orders',
      basis: 'period_flow',
      formula: 'Recognized non-cancelled orders in period',
    },
    average_order_value: {
      value: curr.aov,
      retail_aov: curr.retailAov,
      wholesale_aov: curr.wholesaleAov,
      ...makeCompare(curr.aov, prev ? prev.aov : null),
      label: 'Average order value',
      basis: 'period_flow',
      formula: 'Net goods sales ÷ Recognized orders',
    },
    cash_and_equivalents: {
      value: pos.assets.cash_and_equivalents,
      prev_value: cashPrevValue,
      change_pct: cashChangePct,
      as_of: nowIso,
      by_type: cashByType,
      label: 'Cash & equivalents',
      basis: 'point_in_time',
      formula: 'Live Cash Till + Bank + bKash/Nagad MFS',
    },
    customer_receivables: {
      value: recData.aging.total_open,
      overdue: recData.aging.total_overdue,
      current: recData.aging.current,
      as_of: nowIso,
      count: rpSummary.customers.filter((r) => r.outstanding_due > 0).length,
      label: 'Customer receivables',
      basis: 'point_in_time',
      formula: 'Open credit customer invoices (excl. courier COD)',
    },
    courier_cod_awaiting: {
      gross_cod: courierData.pipeline.delivered_unsettled_gross,
      expected_deductions: courierData.pipeline.expected_deductions,
      net_expected: courierData.pipeline.net_expected_remittance,
      parcel_count: courierData.pipeline.delivered_unsettled_count,
      as_of: nowIso,
      label: 'Courier COD awaiting',
      basis: 'point_in_time',
      formula: 'Delivered unsettled COD − courier fees',
    },
    supplier_payables: {
      value: payData.aging.total_open,
      overdue: payData.aging.total_overdue,
      due_in_7d: payData.due_calendar.d0_7,
      as_of: nowIso,
      count: rpSummary.suppliers.filter((r) => r.outstanding_due > 0).length,
      label: 'Supplier payables',
      basis: 'point_in_time',
      formula: 'Open supplier bills + opening payables',
    },
    inventory_at_cost: {
      on_hand_cost: invData.summary.on_hand_cost,
      reserved_cost: invData.summary.reserved_cost,
      available_cost: invData.summary.available_cost,
      in_transit_cost: invData.summary.in_transit_cost,
      as_of: nowIso,
      label: 'Inventory at cost',
      basis: 'point_in_time',
      formula: 'On-hand units × Weighted Average Cost',
    },
  };
}

// ----------------------------------------------------------------------------
// SALES ANALYTICS ENGINE (RETAIL VS WHOLESALE, CHANNELS, COLLECTED PAYMENTS)
// ----------------------------------------------------------------------------
export function computeOwnerSales(
  from: Date,
  to: Date,
  compareFrom?: Date,
  compareTo?: Date,
  scope: 'period' | 'all_time' = 'period'
): OwnerSalesData {
  const fromMs = from.getTime();
  const toMs = to.getTime();

  let retailSales = 0;
  let wholesaleSales = 0;
  let retailCogs = 0;
  let wholesaleCogs = 0;
  let totalOrders = 0;
  let retailOrders = 0;
  let wholesaleOrders = 0;
  let discountsAmount = 0;
  let grossSales = 0;
  let deliveryIncome = 0;

  let walkInRetailSales = 0;
  let walkInRetailOrders = 0;
  let messengerRetailSales = 0;
  let messengerRetailOrders = 0;

  let newCustSales = 0;
  let repeatCustSales = 0;
  let unidentifiedWalkinSales = 0;
  const newCustomersSet = new Set<string>();
  const repeatCustomersSet = new Set<string>();
  let unidentifiedOrdersCount = 0;

  let codPendingTotal = 0;
  let rtoCount = 0;
  let actualCourierFees = 0;
  let gatewayFees = 0;
  let rtoLossCost = 0;

  // Determine first ever order date per identified customer for accurate New vs Repeat
  const firstOrderByCustomer = new Map<string, number>();
  for (const o of db.orders.values()) {
    if (o.status === 'cancelled' || !o.customer_id) continue;
    const cust = db.customers.get(o.customer_id);
    if (!cust || cust.is_anonymous || o.customer_id === 'cust_walkin_anon') continue;
    const ms = new Date(o.transaction_date || o.created_at).getTime();
    const prev = firstOrderByCustomer.get(o.customer_id);
    if (!prev || ms < prev) firstOrderByCustomer.set(o.customer_id, ms);
  }

  const channelMap = new Map<string, { sales: number; orders: number; retail: number; wholesale: number }>();
  const collectedPaymentMap = new Map<string, number>();
  const retailProductMap = new Map<
    string,
    { product_id: string; sku: string; name: string; brand: string; units: number; revenue: number; cogs: number }
  >();

  // Returns attributed cleanly back to their source channel & segment so matrices always tie to the taka!
  const returnsByOrderId = new Map<string, number>();
  let totalReturnsAmount = 0;
  for (const ret of db.customerReturns.values()) {
    const rMs = new Date(ret.created_at).getTime();
    if (rMs >= fromMs && rMs <= toMs) {
      const refAmt = Number(ret.refund_amount || 0);
      totalReturnsAmount += refAmt;
      rtoLossCost += Number(ret.courier_fee_loss || 0);
      if (ret.order_id) {
        returnsByOrderId.set(ret.order_id, (returnsByOrderId.get(ret.order_id) || 0) + refAmt);
      }
    }
  }

  const spanDays = Math.max(1, Math.round((toMs - fromMs) / 86400000));
  const useMonthlyBuckets = spanDays > 90;
  const bucketCount = useMonthlyBuckets ? Math.min(24, Math.max(1, Math.ceil(spanDays / 30))) : Math.min(31, spanDays);
  const trendBuckets: Array<{ date: string; net_sales: number; gross_profit: number; orders: number; compare_net_sales?: number }> = [];

  for (let i = 0; i < bucketCount; i++) {
    const bucketTime = fromMs + (i / bucketCount) * Math.max(1, toMs - fromMs);
    const d = new Date(bucketTime + DHAKA_OFFSET_MS);
    const label = useMonthlyBuckets
      ? d.toLocaleString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' })
      : `${d.getUTCDate()} ${d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}`;
    trendBuckets.push({
      date: label,
      net_sales: 0,
      gross_profit: 0,
      orders: 0,
      compare_net_sales: compareFrom && compareTo ? 0 : undefined,
    });
  }

  for (const order of db.orders.values()) {
    if (order.status === 'cancelled') continue;
    const orderMs = new Date(order.transaction_date || order.created_at).getTime();
    if (orderMs < fromMs || orderMs > toMs) continue;

    if (order.status === 'rto') rtoCount++;
    const orderReturn = returnsByOrderId.get(order.id) || 0;
    const net = Math.max(0, getOrderNetGoods(order) - orderReturn);
    const isWholesale = order.sale_type === 'wholesale';
    const orderCogs = getOrderCogs(order);

    grossSales += Number(order.subtotal || 0);
    discountsAmount += Number(order.discount_amount || 0);
    deliveryIncome += Number(order.delivery_charge || 0);
    totalOrders++;

    if (isWholesale) {
      wholesaleSales += net;
      wholesaleCogs += orderCogs;
      wholesaleOrders++;
    } else {
      retailSales += net;
      retailCogs += orderCogs;
      retailOrders++;

      if ((order.channel || 'messenger') === 'walk-in') {
        walkInRetailSales += net;
        walkInRetailOrders++;
      } else if (order.channel === 'messenger') {
        messengerRetailSales += net;
        messengerRetailOrders++;
      }

      for (const item of order.items || []) {
        const prod = db.products.get(item.product_id);
        const qty = Number(item.quantity || 1);
        const rev = Number(item.total_price || qty * Number(item.unit_price || prod?.selling_price || 0));
        const cCost = qty * Number(item.unit_cost_at_sale ?? prod?.avg_cost ?? 0);
        const existing = retailProductMap.get(item.product_id) || {
          product_id: item.product_id,
          sku: item.sku || prod?.sku || item.product_id,
          name: item.product_name || prod?.display_name || prod?.name || 'Perfume',
          brand: prod?.brand || 'Mirage',
          units: 0,
          revenue: 0,
          cogs: 0,
        };
        existing.units += qty;
        existing.revenue += rev;
        existing.cogs += cCost;
        retailProductMap.set(item.product_id, existing);
      }
    }

    // Channel × Segment matrix (strictly preserves Messenger Wholesale!)
    const chKey = order.channel || 'messenger';
    const chEntry = channelMap.get(chKey) || { sales: 0, orders: 0, retail: 0, wholesale: 0 };
    chEntry.sales += net;
    chEntry.orders += 1;
    if (isWholesale) chEntry.wholesale += net;
    else chEntry.retail += net;
    channelMap.set(chKey, chEntry);

    // Actual Collected Payments ONLY (pending COD tracked separately!)
    const payments = order.payments || [];
    if (payments.length > 0) {
      for (const p of payments) {
        if (p.method === 'cod_pending' || p.status !== 'completed') {
          if (p.method === 'cod_pending') codPendingTotal += Number(p.amount || 0);
          continue;
        }
        const m = p.method || 'cash';
        collectedPaymentMap.set(m, (collectedPaymentMap.get(m) || 0) + Number(p.amount || 0));
      }
    } else if (order.fulfillment_method === 'steadfast') {
      codPendingTotal += Number(order.total || net);
    }

    // New vs Repeat vs Unidentified Walk-in
    const cust = order.customer_id ? db.customers.get(order.customer_id) : undefined;
    if (!cust || cust.is_anonymous || order.customer_id === 'cust_walkin_anon') {
      unidentifiedWalkinSales += net;
      unidentifiedOrdersCount++;
    } else {
      const firstMs = firstOrderByCustomer.get(order.customer_id) ?? orderMs;
      if (firstMs >= fromMs && !newCustomersSet.has(order.customer_id)) {
        newCustSales += net;
        newCustomersSet.add(order.customer_id);
      } else {
        repeatCustSales += net;
        repeatCustomersSet.add(order.customer_id);
      }
    }

    const bucketIdx = Math.min(
      bucketCount - 1,
      Math.max(0, Math.floor(((orderMs - fromMs) / Math.max(1, toMs - fromMs)) * bucketCount))
    );
    if (trendBuckets[bucketIdx]) {
      trendBuckets[bucketIdx].net_sales += net;
      trendBuckets[bucketIdx].gross_profit += net - orderCogs;
      trendBuckets[bucketIdx].orders += 1;
    }
  }

  // Optional comparison trend overlay
  if (compareFrom && compareTo) {
    const cFromMs = compareFrom.getTime();
    const cToMs = compareTo.getTime();
    for (const order of db.orders.values()) {
      if (order.status === 'cancelled') continue;
      const oMs = new Date(order.transaction_date || order.created_at).getTime();
      if (oMs >= cFromMs && oMs <= cToMs) {
        const bucketIdx = Math.min(
          bucketCount - 1,
          Math.max(0, Math.floor(((oMs - cFromMs) / Math.max(1, cToMs - cFromMs)) * bucketCount))
        );
        if (trendBuckets[bucketIdx] && trendBuckets[bucketIdx].compare_net_sales !== undefined) {
          trendBuckets[bucketIdx].compare_net_sales = (trendBuckets[bucketIdx].compare_net_sales || 0) + getOrderNetGoods(order);
        }
      }
    }
  }

  // Real courier freight / COD deductions from courierBookings in period
  let codFeeExp = 0;
  for (const b of db.courierBookings.values()) {
    const bMs = new Date(b.created_at || b.booked_at || '').getTime();
    if (bMs >= fromMs && bMs <= toMs) {
      actualCourierFees += Number(b.actual_charge ?? b.estimated_charge ?? b.delivery_charge ?? 0);
      codFeeExp += Number(b.charge_breakdown?.cod_fee ?? 0);
      if (b.status === 'rto') {
        rtoLossCost += Number(b.charge_breakdown?.return_fee ?? 0);
      }
    }
  }

  // Real bank/MFS gateway fees from journal entries in period
  const startYmd = toDhakaYmd(from);
  const endYmd = toDhakaYmd(to);
  const pnl = db.generateProfitLossReport(startYmd, endYmd);
  gatewayFees = roundMoney(pnl.operating_expenses.bank_charges);
  if (actualCourierFees === 0 && pnl.operating_expenses.courier_freight_rto > 0) {
    actualCourierFees = roundMoney(pnl.operating_expenses.courier_freight_rto);
  }

  // Matrix conservation: totalSales == retailSales + wholesaleSales == sum(channel_x_segment.total_sales)
  const totalSales = roundMoney(retailSales + wholesaleSales);
  const retailMarginPct = retailSales > 0 ? Math.round(((retailSales - retailCogs) / retailSales) * 1000) / 10 : 0;
  const wholesaleMarginPct = wholesaleSales > 0 ? Math.round(((wholesaleSales - wholesaleCogs) / wholesaleSales) * 1000) / 10 : 0;

  const segmentPcts = computeLargestRemainderPercentages([
    { key: 'retail', value: retailSales },
    { key: 'wholesale', value: wholesaleSales },
  ]);

  const channelEntries = Array.from(channelMap.entries());
  const channelSharePcts = computeLargestRemainderPercentages(
    channelEntries.map(([ch, d]) => ({ key: ch, value: d.sales }))
  );

  const labelForChannel = (ch: string) =>
    ch === 'walk-in' ? 'Walk-in / POS' : ch === 'messenger' ? 'Messenger' : ch === 'website' ? 'Website' : 'Direct / Phone';

  const channelList = channelEntries.map(([ch, d]) => ({
    channel: ch,
    label: labelForChannel(ch),
    sales: roundMoney(d.sales),
    orders: d.orders,
    aov: d.orders > 0 ? roundMoney(d.sales / d.orders) : 0,
    pct: channelSharePcts.find((p: any) => p.key === ch)?.pct || 0,
  }));

  const channelXSegment = channelEntries.map(([ch, d]) => {
    const rowTotal = roundMoney(d.retail + d.wholesale);
    return {
      channel: ch,
      label: labelForChannel(ch),
      retail_sales: roundMoney(d.retail),
      wholesale_sales: roundMoney(d.wholesale),
      total_sales: rowTotal,
      wholesale_share_pct: rowTotal > 0 ? Math.round((d.wholesale / rowTotal) * 1000) / 10 : 0,
      orders: d.orders,
    };
  });

  // Actual collected payments only (cod_pending separated into cod_pending_total)
  const pmtEntries = Array.from(collectedPaymentMap.entries());
  const pmtPcts = computeLargestRemainderPercentages(pmtEntries.map(([m, amt]) => ({ key: m, value: amt })));
  const paymentMix = pmtEntries.map(([m, amt]) => {
    const label =
      m === 'bkash' ? 'bKash MFS' : m === 'nagad' ? 'Nagad MFS' : m === 'bank' ? 'Bank Transfer' : m === 'card' ? 'Card / POS' : 'Cash';
    return {
      method: m,
      label,
      amount: roundMoney(amt),
      pct: pmtPcts.find((p: any) => p.key === m)?.pct || 0,
      is_pending_cod: false,
    };
  });

  const totalCogs = retailCogs + wholesaleCogs;
  const totalGrossProfit = roundMoney(totalSales - totalCogs);
  const netContribution = roundMoney(
    totalGrossProfit + deliveryIncome - actualCourierFees - codFeeExp - rtoLossCost - gatewayFees
  );
  const contributionMarginPct = totalSales > 0 ? Math.round((netContribution / totalSales) * 1000) / 10 : 0;

  const identifiedTotalSales = newCustSales + repeatCustSales;
  const newPct = identifiedTotalSales > 0 ? Math.round((newCustSales / identifiedTotalSales) * 1000) / 10 : null;
  const repeatPct = identifiedTotalSales > 0 ? roundMoney(100 - (newPct || 0)) : null;

  const topRetailProducts = Array.from(retailProductMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6)
    .map((p) => ({
      product_id: p.product_id,
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      units: p.units,
      revenue: roundMoney(p.revenue),
      margin_pct: p.revenue > 0 ? Math.round(((p.revenue - p.cogs) / p.revenue) * 1000) / 10 : 0,
    }));

  return {
    scope,
    trend: trendBuckets.map((b) => ({
      ...b,
      net_sales: roundMoney(b.net_sales),
      gross_profit: roundMoney(b.gross_profit),
      compare_net_sales: b.compare_net_sales !== undefined ? roundMoney(b.compare_net_sales) : undefined,
    })),
    retail_vs_wholesale: {
      retail_sales: roundMoney(retailSales),
      wholesale_sales: roundMoney(wholesaleSales),
      total_sales: totalSales,
      retail_pct: segmentPcts.find((p: any) => p.key === 'retail')?.pct || 0,
      wholesale_pct: segmentPcts.find((p: any) => p.key === 'wholesale')?.pct || 0,
      retail_margin_pct: retailMarginPct,
      wholesale_margin_pct: wholesaleMarginPct,
      retail_gross_profit: roundMoney(retailSales - retailCogs),
      wholesale_gross_profit: roundMoney(wholesaleSales - wholesaleCogs),
    },
    retail_performance: {
      walk_in_sales: roundMoney(walkInRetailSales),
      walk_in_orders: walkInRetailOrders,
      messenger_retail_sales: roundMoney(messengerRetailSales),
      messenger_retail_orders: messengerRetailOrders,
      returning_customers_count: repeatCustomersSet.size,
      returning_customers_sales: roundMoney(repeatCustSales),
      top_products: topRetailProducts,
    },
    channels: channelList,
    channel_x_segment: channelXSegment,
    payment_mix: paymentMix,
    cod_pending_total: roundMoney(codPendingTotal),
    contribution_after_delivery: {
      gross_profit: totalGrossProfit,
      delivery_income: roundMoney(deliveryIncome),
      courier_freight_expense: roundMoney(actualCourierFees),
      cod_fees_expense: roundMoney(codFeeExp),
      return_rto_costs: roundMoney(rtoLossCost),
      payment_gateway_fees: roundMoney(gatewayFees),
      net_contribution: netContribution,
      contribution_margin_pct: contributionMarginPct,
      basis_note: 'Derived strictly from actual courier bookings, return losses, and posted bank/MFS charges (no % estimates).',
    },
    orders_summary: {
      total_orders: totalOrders,
      retail_orders: retailOrders,
      wholesale_orders: wholesaleOrders,
      aov: totalOrders > 0 ? roundMoney(totalSales / totalOrders) : 0,
      retail_aov: retailOrders > 0 ? roundMoney(retailSales / retailOrders) : 0,
      wholesale_aov: wholesaleOrders > 0 ? roundMoney(wholesaleSales / wholesaleOrders) : 0,
    },
    new_vs_repeat: {
      new_customers_sales: roundMoney(newCustSales),
      repeat_customers_sales: roundMoney(repeatCustSales),
      unidentified_walkin_sales: roundMoney(unidentifiedWalkinSales),
      new_count: newCustomersSet.size,
      repeat_count: repeatCustomersSet.size,
      unidentified_count: unidentifiedOrdersCount,
      new_pct: newPct,
      repeat_pct: repeatPct,
    },
    discounts_and_returns: {
      gross_sales: roundMoney(grossSales),
      discounts_amount: roundMoney(discountsAmount),
      discount_pct: grossSales > 0 ? Math.round((discountsAmount / grossSales) * 1000) / 10 : 0,
      returns_amount: roundMoney(totalReturnsAmount),
      return_pct: totalSales > 0 ? Math.round((totalReturnsAmount / totalSales) * 1000) / 10 : 0,
      rto_count: rtoCount,
      rto_pct: totalOrders > 0 ? Math.round((rtoCount / totalOrders) * 1000) / 10 : 0,
    },
  };
}

// ----------------------------------------------------------------------------
// WHOLESALE ANALYTICS ENGINE
// ----------------------------------------------------------------------------
export function computeOwnerWholesale(from: Date, to: Date): OwnerWholesaleData {
  const fromMs = from.getTime();
  const toMs = to.getTime();

  let wholesaleSales = 0;
  let wholesaleCogs = 0;
  let orderCount = 0;
  const activeCustomers = new Set<string>();
  const customerSalesMap = new Map<string, number>();

  for (const order of db.orders.values()) {
    if (order.status === 'cancelled' || order.sale_type !== 'wholesale') continue;
    const orderMs = new Date(order.transaction_date || order.created_at).getTime();
    if (orderMs >= fromMs && orderMs <= toMs) {
      const net = getOrderNetGoods(order);
      wholesaleSales += net;
      orderCount++;
      wholesaleCogs += getOrderCogs(order);
      if (order.customer_id) {
        activeCustomers.add(order.customer_id);
        customerSalesMap.set(order.customer_id, (customerSalesMap.get(order.customer_id) || 0) + net);
      }
    }
  }

  const grossProfit = roundMoney(wholesaleSales - wholesaleCogs);
  const marginPct = wholesaleSales > 0 ? Math.round((grossProfit / wholesaleSales) * 1000) / 10 : 0;
  const rpSummary = db.getReceivePaySummary();
  const custDueMap = new Map(rpSummary.customers.map((r) => [r.party_id, r]));

  const computeCustomerOverdue = (customerId: string): number => {
    try {
      const invs = db.getCustomerDirectUnpaidInvoices(customerId);
      const nowMs = Date.now();
      return roundMoney(
        invs.reduce((s, inv) => {
          const pastDue = Math.floor((nowMs - new Date(inv.invoice_date).getTime()) / 86400000) - 14;
          return pastDue > 0 ? s + inv.due : s;
        }, 0)
      );
    } catch {
      return 0;
    }
  };

  const salesConcentration = Array.from(customerSalesMap.entries())
    .map(([cid, sales]) => {
      const cust = db.customers.get(cid);
      const summaryRow = custDueMap.get(cid);
      const limit = (cust as any)?.credit_limit ?? (cust?.customer_type === 'wholesale' ? 50000 : 0);
      const due = summaryRow?.outstanding_due || 0;
      return {
        customer_id: cid,
        customer_name: cust?.name || summaryRow?.name || 'Wholesale Client',
        phone: cust?.phone || summaryRow?.phone || '—',
        sales: roundMoney(sales),
        share_pct: wholesaleSales > 0 ? Math.round((sales / wholesaleSales) * 1000) / 10 : 0,
        receivable: roundMoney(due),
        credit_limit: limit,
        limit_utilization_pct: limit > 0 ? Math.round((due / limit) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 6);

  let totalWholesaleReceivable = 0;
  const receivableExposure = rpSummary.customers
    .filter((r) => {
      const cust = db.customers.get(r.party_id);
      return r.outstanding_due > 0 && cust?.customer_type === 'wholesale';
    })
    .map((r) => {
      const cust = db.customers.get(r.party_id);
      const limit = (cust as any)?.credit_limit ?? 50000;
      const due = r.outstanding_due || 0;
      totalWholesaleReceivable += due;
      return {
        customer_id: r.party_id,
        customer_name: r.name,
        phone: r.phone || '—',
        receivable: roundMoney(due),
        overdue: computeCustomerOverdue(r.party_id),
        credit_limit: limit,
        limit_utilization_pct: limit > 0 ? Math.round((due / limit) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.receivable - a.receivable)
    .slice(0, 6);

  // Reorder watch from actual order cadence (no fake intervals!)
  const ordersByCust = new Map<string, number[]>();
  for (const o of db.orders.values()) {
    if (o.status === 'cancelled' || !o.customer_id) continue;
    const arr = ordersByCust.get(o.customer_id) || [];
    arr.push(new Date(o.transaction_date || o.created_at).getTime());
    ordersByCust.set(o.customer_id, arr);
  }

  const nowMs = Date.now();
  const reorderWatch = Array.from(db.customers.values())
    .filter((c) => !c.is_anonymous && c.customer_type === 'wholesale')
    .map((c) => {
      const timestamps = (ordersByCust.get(c.id) || []).sort((a, b) => a - b);
      let typicalInterval = 0;
      if (timestamps.length >= 2) {
        let sumDiff = 0;
        for (let i = 1; i < timestamps.length; i++) sumDiff += (timestamps[i] - timestamps[i - 1]) / 86400000;
        typicalInterval = Math.max(1, Math.round(sumDiff / (timestamps.length - 1)));
      }
      const lastIso = c.last_order_date || (timestamps.length > 0 ? new Date(timestamps[timestamps.length - 1]).toISOString() : c.created_at);
      const daysSince = Math.max(0, Math.round((nowMs - new Date(lastIso).getTime()) / 86400000));
      return {
        customer_id: c.id,
        customer_name: c.name,
        phone: c.phone || '—',
        last_order_date: lastIso,
        days_since_last_order: daysSince,
        typical_interval_days: typicalInterval,
        overdue_reorder_days: typicalInterval > 0 ? Math.max(0, daysSince - typicalInterval) : 0,
        avg_order_value: c.order_count > 0 ? roundMoney(c.total_spent / c.order_count) : 0,
      };
    })
    .filter((row) => row.typical_interval_days > 0 || row.days_since_last_order > 14)
    .sort((a, b) => b.overdue_reorder_days - a.overdue_reorder_days || b.days_since_last_order - a.days_since_last_order)
    .slice(0, 5);

  const financingRate = currentSettings.annual_financing_rate;
  const daysInPeriod = Math.max(1, Math.round((toMs - fromMs) / 86400000));
  const creditCarryingCost = roundMoney((totalWholesaleReceivable * financingRate * daysInPeriod) / 365);
  const badDebtAllowance = currentSettings.bad_debt_allowance_active ? roundMoney(totalWholesaleReceivable * 0.02) : 0;
  const riskAdjustedMargin = roundMoney(grossProfit - creditCarryingCost - badDebtAllowance);

  return {
    net_sales: roundMoney(wholesaleSales),
    gross_profit: grossProfit,
    margin_pct: marginPct,
    active_accounts: activeCustomers.size,
    average_order: orderCount > 0 ? roundMoney(wholesaleSales / orderCount) : 0,
    risk_adjusted_margin: {
      wholesale_gross_profit: grossProfit,
      credit_carrying_cost: creditCarryingCost,
      bad_debt_allowance: badDebtAllowance,
      risk_adjusted_margin: riskAdjustedMargin,
      margin_pct: wholesaleSales > 0 ? Math.round((riskAdjustedMargin / wholesaleSales) * 1000) / 10 : 0,
      financing_rate: financingRate * 100,
      note: currentSettings.bad_debt_allowance_active
        ? 'Includes 2% policy bad-debt provision.'
        : 'Bad-debt allowance inactive in settings (৳0); carrying cost reflects actual wholesale A/R × financing rate.',
    },
    sales_concentration: salesConcentration,
    receivable_exposure: receivableExposure,
    reorder_watch: reorderWatch,
  };
}

// ----------------------------------------------------------------------------
// RECEIVABLES & CREDIT CONTROL (EXCLUDES COURIER COD & ANONYMOUS WALK-IN)
// ----------------------------------------------------------------------------
export function computeOwnerReceivables(): OwnerReceivablesData {
  const rpSummary = db.getReceivePaySummary();
  const nowMs = Date.now();
  const creditTermsDays = 14;

  let current = 0;
  let d1_30 = 0;
  let d31_60 = 0;
  let d61_90 = 0;
  let d90_plus = 0;

  let schedOverdue = 0;
  let schedIn7d = 0;
  let schedIn14d = 0;
  let schedIn30d = 0;
  let schedBeyond30d = 0;

  const topOverdue: OwnerReceivablesData['top_overdue'] = [];
  const breaches: OwnerReceivablesData['credit_limit_breaches'] = [];
  const unappliedCustomers: Array<{ customer_id: string; customer_name: string; amount: number }> = [];
  let totalUnappliedAdvance = 0;

  for (const row of rpSummary.customers) {
    if (row.advance_balance > 0) {
      totalUnappliedAdvance += row.advance_balance;
      unappliedCustomers.push({
        customer_id: row.party_id,
        customer_name: row.name,
        amount: roundMoney(row.advance_balance),
      });
    }

    if (row.outstanding_due <= 0) continue;
    const cust = db.customers.get(row.party_id);
    let unpaidInvs: ReturnType<typeof db.getCustomerDirectUnpaidInvoices> = [];
    try {
      unpaidInvs = db.getCustomerDirectUnpaidInvoices(row.party_id);
    } catch {
      unpaidInvs = [];
    }

    let custOverdue = 0;
    let oldestDueDays = 0;

    for (const inv of unpaidInvs) {
      const invMs = new Date(inv.invoice_date).getTime();
      const ageDays = Math.max(0, Math.floor((nowMs - invMs) / 86400000));
      const pastDueDays = ageDays - creditTermsDays;
      if (pastDueDays <= 0) {
        current += inv.due;
        const daysUntilDue = Math.abs(pastDueDays);
        if (daysUntilDue <= 7) schedIn7d += inv.due;
        else if (daysUntilDue <= 14) schedIn14d += inv.due;
        else if (daysUntilDue <= 30) schedIn30d += inv.due;
        else schedBeyond30d += inv.due;
      } else {
        custOverdue += inv.due;
        schedOverdue += inv.due;
        if (pastDueDays > oldestDueDays) oldestDueDays = pastDueDays;
        if (pastDueDays <= 30) d1_30 += inv.due;
        else if (pastDueDays <= 60) d31_60 += inv.due;
        else if (pastDueDays <= 90) d61_90 += inv.due;
        else d90_plus += inv.due;
      }
    }

    const creditLimit = (cust as any)?.credit_limit ?? (cust?.customer_type === 'wholesale' ? 50000 : 0);
    const onHold = Boolean((cust as any)?.credit_hold);
    const utilizationPct = creditLimit > 0 ? Math.round((row.outstanding_due / creditLimit) * 1000) / 10 : 0;

    topOverdue.push({
      customer_id: row.party_id,
      customer_name: row.name,
      phone: row.phone || '—',
      balance: roundMoney(row.outstanding_due),
      overdue_amount: roundMoney(custOverdue),
      oldest_due_days: oldestDueDays,
      credit_limit: creditLimit,
      utilization_pct: utilizationPct,
      on_credit_hold: onHold,
      status: onHold ? 'On Hold' : custOverdue > 0 ? 'Overdue' : 'Current',
    });

    if (creditLimit > 0 && row.outstanding_due > creditLimit) {
      breaches.push({
        customer_id: row.party_id,
        customer_name: row.name,
        phone: row.phone || '—',
        balance: roundMoney(row.outstanding_due),
        credit_limit: creditLimit,
        utilization_pct: utilizationPct,
        breach_amount: roundMoney(row.outstanding_due - creditLimit),
      });
    }
  }

  current = roundMoney(current);
  d1_30 = roundMoney(d1_30);
  d31_60 = roundMoney(d31_60);
  d61_90 = roundMoney(d61_90);
  d90_plus = roundMoney(d90_plus);
  const totalOverdue = roundMoney(d1_30 + d31_60 + d61_90 + d90_plus);
  const totalOpen = roundMoney(current + totalOverdue);

  topOverdue.sort((a, b) => b.overdue_amount - a.overdue_amount || b.balance - a.balance);

  // Real DSO Countback using credit sales over trailing 90 days (excludes immediate full-cash walk-ins!)
  const cutoff90 = nowMs - 90 * 86400000;
  let creditSales90 = 0;
  const monthlyCreditBuckets = [0, 0, 0]; // [0-30d, 31-60d, 61-90d]
  let collections90 = 0;

  for (const order of db.orders.values()) {
    if (order.status === 'cancelled' || order.fulfillment_method === 'steadfast') continue;
    const ms = new Date(order.transaction_date || order.created_at).getTime();
    if (ms >= cutoff90) {
      const isCreditOrder = order.sale_type === 'wholesale' || (order.due_amount || 0) > 0;
      if (isCreditOrder) {
        const net = getOrderNetGoods(order);
        creditSales90 += net;
        const ageDays = Math.floor((nowMs - ms) / 86400000);
        if (ageDays < 30) monthlyCreditBuckets[0] += net;
        else if (ageDays < 60) monthlyCreditBuckets[1] += net;
        else monthlyCreditBuckets[2] += net;
      }
    }
  }
  for (const p of db.partyPayments.values()) {
    if (p.party_type === 'customer' && new Date(p.payment_date).getTime() >= cutoff90) {
      collections90 += Number(p.amount || 0);
    }
  }

  let dsoCountback: number | null = null;
  let dsoSimple: number | null = null;
  if (totalOpen === 0) {
    dsoCountback = 0;
    dsoSimple = 0;
  } else if (creditSales90 > 0) {
    dsoSimple = Math.round(((totalOpen / (creditSales90 / 90)) * 10)) / 10;
    let rem = totalOpen;
    let daysAcc = 0;
    for (const bucketSales of monthlyCreditBuckets) {
      if (rem <= 0) break;
      if (bucketSales <= 0) {
        daysAcc += 30;
        continue;
      }
      if (rem >= bucketSales) {
        daysAcc += 30;
        rem -= bucketSales;
      } else {
        daysAcc += (rem / bucketSales) * 30;
        rem = 0;
      }
    }
    dsoCountback = Math.round(daysAcc * 10) / 10;
  }

  const ceiDenom = creditSales90 + totalOverdue;
  const ceiPct =
    totalOpen === 0 ? 100 : ceiDenom > 0 && collections90 > 0 ? Math.min(100, Math.round((collections90 / ceiDenom) * 1000) / 10) : null;

  return {
    aging: {
      current,
      d1_30,
      d31_60,
      d61_90,
      d90_plus,
      total_open: totalOpen,
      total_overdue: totalOverdue,
      terms_basis_note: 'Net 14 inferred from invoice date (explicit invoice due_date field not yet present in ERP).',
    },
    top_overdue: topOverdue.slice(0, 6),
    credit_limit_breaches: breaches,
    scheduled_collections: {
      in_7d: roundMoney(schedIn7d),
      in_14d: roundMoney(schedIn14d),
      in_30d: roundMoney(schedIn30d),
      beyond_30d: roundMoney(schedBeyond30d),
      overdue: roundMoney(schedOverdue),
      total_scheduled: totalOpen,
    },
    metrics: {
      dso_countback: dsoCountback,
      dso_simple: dsoSimple,
      cei_pct: ceiPct,
      credit_sales_in_period: roundMoney(creditSales90),
      note: creditSales90 === 0 && totalOpen > 0 ? 'Insufficient 90d credit sales history to compute DSO.' : undefined,
    },
    cheques: {
      supported: false,
      unavailable_reason: 'Post-dated cheque register subledger is not yet modeled in ERP.',
      held_amount: 0,
      held_count: 0,
      deposited_amount: 0,
      bounced_count: 0,
      bounced_amount: 0,
      register: [],
    },
    unapplied_advances: {
      total_amount: roundMoney(totalUnappliedAdvance),
      count: unappliedCustomers.length,
      customers: unappliedCustomers.slice(0, 5),
    },
  };
}

// ----------------------------------------------------------------------------
// SUPPLIER PAYABLES, IMPORTS & FX EXPOSURE
// ----------------------------------------------------------------------------
export function computeOwnerPayables(): OwnerPayablesData {
  const rpSummary = db.getReceivePaySummary();
  const nowMs = Date.now();
  const termsDays = 30;

  let current = 0;
  let d1_30 = 0;
  let d31_60 = 0;
  let d61_90 = 0;
  let d90_plus = 0;

  let d0_7 = 0;
  let d8_14 = 0;
  let d15_30 = 0;
  let d30_plus = 0;

  const topSuppliers: OwnerPayablesData['top_suppliers'] = [];
  const advanceSuppliers: Array<{ supplier_id: string; supplier_name: string; amount: number }> = [];
  let totalSuppAdvances = 0;
  const totalOpenAll = rpSummary.totals.total_supplier_payable;

  for (const row of rpSummary.suppliers) {
    const supp = db.suppliers.get(row.party_id);
    if (row.advance_balance > 0) {
      totalSuppAdvances += row.advance_balance;
      advanceSuppliers.push({
        supplier_id: row.party_id,
        supplier_name: row.name,
        amount: roundMoney(row.advance_balance),
      });
    }

    let unpaidInvs: ReturnType<typeof db.getSupplierUnpaidInvoices> = [];
    try {
      unpaidInvs = db.getSupplierUnpaidInvoices(row.party_id);
    } catch {
      unpaidInvs = [];
    }

    let suppOverdue = 0;
    let suppDue7d = 0;

    for (const inv of unpaidInvs) {
      const invMs = new Date(inv.invoice_date).getTime();
      const ageDays = Math.max(0, Math.floor((nowMs - invMs) / 86400000));
      const pastDueDays = ageDays - termsDays;

      if (pastDueDays <= 0) {
        current += inv.due;
        const daysUntilDue = Math.abs(pastDueDays);
        if (daysUntilDue <= 7) {
          d0_7 += inv.due;
          suppDue7d += inv.due;
        } else if (daysUntilDue <= 14) {
          d8_14 += inv.due;
        } else if (daysUntilDue <= 30) {
          d15_30 += inv.due;
        } else {
          d30_plus += inv.due;
        }
      } else {
        suppOverdue += inv.due;
        if (pastDueDays <= 30) d1_30 += inv.due;
        else if (pastDueDays <= 60) d31_60 += inv.due;
        else if (pastDueDays <= 90) d61_90 += inv.due;
        else d90_plus += inv.due;
      }
    }

    if (row.outstanding_due > 0) {
      topSuppliers.push({
        supplier_id: row.party_id,
        supplier_name: row.name,
        currency: supp?.currency || 'AED',
        balance: roundMoney(row.outstanding_due),
        overdue: roundMoney(suppOverdue),
        due_in_7d: roundMoney(suppDue7d),
        share_pct: totalOpenAll > 0 ? Math.round((row.outstanding_due / totalOpenAll) * 1000) / 10 : 0,
      });
    }
  }

  current = roundMoney(current);
  d1_30 = roundMoney(d1_30);
  d31_60 = roundMoney(d31_60);
  d61_90 = roundMoney(d61_90);
  d90_plus = roundMoney(d90_plus);
  const totalOverdue = roundMoney(d1_30 + d31_60 + d61_90 + d90_plus);
  const totalOpen = roundMoney(current + totalOverdue);

  d0_7 = roundMoney(d0_7);
  d8_14 = roundMoney(d8_14);
  d15_30 = roundMoney(d15_30);
  d30_plus = roundMoney(d30_plus);

  topSuppliers.sort((a, b) => b.balance - a.balance);

  // Import Pipeline & Landed Cost Breakdown from Purchase Orders
  const poList = Array.from(db.purchaseOrders.values()).filter((po) => po.status !== 'cancelled');
  const byStage = (statuses: string[]) => poList.filter((po) => statuses.includes(po.status));
  const sumVal = (list: typeof poList) => roundMoney(list.reduce((s, po) => s + Number(po.total_amount_bdt || 0), 0));
  const sumDuties = (list: typeof poList) =>
    roundMoney(list.reduce((s, po) => s + Number(po.customs_duty_total_bdt || 0), 0));

  const draftPos = byStage(['draft']);
  const orderedPos = byStage(['ordered']);
  const partialPos = byStage(['partially_received']);
  const receivedPos = byStage(['received']);

  const importPipeline: OwnerPayablesData['import_pipeline'] = [
    { stage: 'po_placed', label: 'PO Placed / Draft', count: draftPos.length, value_bdt: sumVal(draftPos), duties_pending_bdt: sumDuties(draftPos) },
    { stage: 'shipped', label: 'Ordered / In Transit', count: orderedPos.length, value_bdt: sumVal(orderedPos), duties_pending_bdt: sumDuties(orderedPos) },
    { stage: 'released', label: 'Partially Received', count: partialPos.length, value_bdt: sumVal(partialPos), duties_pending_bdt: sumDuties(partialPos) },
    { stage: 'received', label: 'GRN Received', count: receivedPos.length, value_bdt: sumVal(receivedPos), duties_pending_bdt: 0 },
  ];

  const openPoCommitments = roundMoney(
    poList
      .filter((po) => po.status === 'ordered' || po.status === 'partially_received')
      .reduce((s, po) => s + Math.max(0, Number(po.total_amount_bdt || 0) - Number(po.amount_paid_bdt || 0)), 0)
  );

  let fobSubtotal = 0;
  let freightTotal = 0;
  let customsDutyTotal = 0;
  let otherCosts = 0;
  let totalPoValue = 0;
  for (const po of poList) {
    const tot = Number(po.total_amount_bdt || 0);
    const fr = Number(po.freight_total_bdt || 0);
    const cu = Number(po.customs_duty_total_bdt || 0);
    const ot = Number(po.other_costs_bdt || 0);
    const fob = Number(po.subtotal_bdt || Math.max(0, tot - fr - cu - ot));
    fobSubtotal += fob;
    freightTotal += fr;
    customsDutyTotal += cu;
    otherCosts += ot;
    totalPoValue += tot;
  }
  const landedOverheadPct = fobSubtotal > 0 ? Math.round(((freightTotal + customsDutyTotal + otherCosts) / fobSubtotal) * 1000) / 10 : 0;

  // FX Exposure (Payables + Open PO Commitments in non-BDT currencies)
  const fxMap = new Map<string, { amount_fc: number; rate: number; amount_bdt: number; open_po_fc: number; open_po_bdt: number }>();
  for (const row of rpSummary.suppliers) {
    if (row.outstanding_due <= 0) continue;
    const supp = db.suppliers.get(row.party_id);
    const curr = supp?.currency || 'BDT';
    if (curr === 'BDT') continue;
    const rate = supp?.default_exchange_rate || 1;
    const prev = fxMap.get(curr) || { amount_fc: 0, rate, amount_bdt: 0, open_po_fc: 0, open_po_bdt: 0 };
    prev.amount_bdt = roundMoney(prev.amount_bdt + row.outstanding_due);
    prev.amount_fc = roundMoney(prev.amount_bdt / rate);
    fxMap.set(curr, prev);
  }
  for (const po of poList) {
    if (po.status !== 'ordered' && po.status !== 'partially_received') continue;
    const curr = po.currency || 'BDT';
    if (curr === 'BDT') continue;
    const rate = po.exchange_rate || 1;
    const unpaidBdt = Math.max(0, Number(po.total_amount_bdt || 0) - Number(po.amount_paid_bdt || 0));
    if (unpaidBdt <= 0) continue;
    const prev = fxMap.get(curr) || { amount_fc: 0, rate, amount_bdt: 0, open_po_fc: 0, open_po_bdt: 0 };
    prev.open_po_bdt = roundMoney(prev.open_po_bdt + unpaidBdt);
    prev.open_po_fc = roundMoney(prev.open_po_bdt / rate);
    fxMap.set(curr, prev);
  }

  const fxExposure = Array.from(fxMap.entries()).map(([currency, val]) => ({
    currency,
    amount_fc: val.amount_fc,
    fx_rate: val.rate,
    amount_bdt: val.amount_bdt,
    open_po_fc: val.open_po_fc,
    open_po_bdt: val.open_po_bdt,
  }));

  // Real DPO from 90d COGS (or zero when A/P == 0)
  const now = new Date();
  const cogsStart = toDhakaYmd(new Date(now.getTime() - 90 * 86400000));
  const cogsEnd = toDhakaYmd(now);
  const pnl90 = db.generateProfitLossReport(cogsStart, cogsEnd);
  let orderCogs90 = 0;
  if (pnl90.cogs === 0) {
    const c90Ms = now.getTime() - 90 * 86400000;
    for (const o of db.orders.values()) {
      if (isOrderRecognizedInWindow(o, c90Ms, now.getTime())) orderCogs90 += getOrderCogs(o);
    }
  }
  const effectiveCogs90 = pnl90.cogs > 0 ? pnl90.cogs : orderCogs90;
  let dpo: number | null = null;
  if (totalOpen === 0) dpo = 0;
  else if (effectiveCogs90 > 0) dpo = Math.round((totalOpen / (effectiveCogs90 / 90)) * 10) / 10;

  return {
    aging: {
      current,
      d1_30,
      d31_60,
      d61_90,
      d90_plus,
      total_open: totalOpen,
      total_overdue: totalOverdue,
      terms_basis_note: 'Net 30 inferred from PO/invoice date (explicit bill due_date not yet modeled).',
    },
    due_calendar: {
      overdue: totalOverdue,
      d0_7,
      d8_14,
      d15_30,
      d30_plus,
      total_due: roundMoney(totalOverdue + d0_7 + d8_14 + d15_30 + d30_plus),
    },
    top_suppliers: topSuppliers.slice(0, 6),
    import_pipeline: importPipeline,
    open_po_commitments_bdt: openPoCommitments,
    landed_cost_breakdown: {
      total_po_value_bdt: roundMoney(totalPoValue),
      fob_subtotal_bdt: roundMoney(fobSubtotal),
      freight_total_bdt: roundMoney(freightTotal),
      customs_duty_total_bdt: roundMoney(customsDutyTotal),
      other_costs_bdt: roundMoney(otherCosts),
      landed_overhead_pct: landedOverheadPct,
    },
    advances_to_suppliers: {
      total_amount: roundMoney(totalSuppAdvances),
      suppliers: advanceSuppliers.slice(0, 5),
    },
    fx_exposure: fxExposure,
    dpo,
    dpo_note: dpo === null ? 'Insufficient 90d COGS activity to compute DPO.' : undefined,
  };
}

// ----------------------------------------------------------------------------
// COURIER & COD CONTROL (MULTI-PROVIDER, REAL AGING, REAL SETTLEMENT LAG)
// ----------------------------------------------------------------------------
export function computeOwnerCourier(): OwnerCourierData {
  const nowMs = Date.now();
  let bookedInTransitCount = 0;
  let bookedInTransitCod = 0;
  let deliveredUnsettledCount = 0;
  let deliveredUnsettledGross = 0;
  let expectedDeductions = 0;
  let settledReceivedTotal = 0;

  let d0_3 = 0;
  let d4_7 = 0;
  let d8_14 = 0;
  let d15_plus = 0;

  let totalParcels = 0;
  let deliveredTotal = 0;
  let rtoTotal = 0;
  let deliveryDaysSum = 0;
  let deliveryDaysCount = 0;
  let deliveredCostSum = 0;
  let rtoCostSum = 0;
  let rtoCostCount = 0;

  const providerMap = new Map<
    string,
    {
      provider: string;
      label: string;
      total_parcels: number;
      in_transit_count: number;
      delivered_count: number;
      rto_count: number;
      unsettled_net_cod: number;
      cost_sum: number;
      cost_count: number;
    }
  >();

  const formatProviderLabel = (p: string) => {
    const low = p.toLowerCase();
    if (low.includes('steadfast')) return 'Steadfast Courier';
    if (low.includes('pathao')) return 'Pathao Courier';
    if (low.includes('carrybee')) return 'CarryBee';
    return p || 'Steadfast Courier';
  };

  for (const b of db.courierBookings.values()) {
    totalParcels++;
    const cod = Number(b.cod_amount || 0);
    const fee = Number(b.actual_charge ?? b.estimated_charge ?? b.delivery_charge ?? 0);
    const codFee = Number(b.charge_breakdown?.cod_fee ?? roundMoney(cod * 0.01));
    const totalDed = fee + codFee;
    const netExpected = Math.max(0, cod - totalDed);

    const provKey = String((b as any).courier_provider || (b as any).carrier || 'steadfast').toLowerCase();
    const prov = providerMap.get(provKey) || {
      provider: provKey,
      label: formatProviderLabel(provKey),
      total_parcels: 0,
      in_transit_count: 0,
      delivered_count: 0,
      rto_count: 0,
      unsettled_net_cod: 0,
      cost_sum: 0,
      cost_count: 0,
    };
    prov.total_parcels++;

    if (b.status === 'in_transit' || b.status === 'booked') {
      bookedInTransitCount++;
      bookedInTransitCod += cod;
      prov.in_transit_count++;
    } else if (b.status === 'delivered') {
      deliveredTotal++;
      prov.delivered_count++;
      if (fee > 0) {
        deliveredCostSum += fee;
        prov.cost_sum += fee;
        prov.cost_count++;
      }

      const bookedMs = new Date(b.booked_at || b.created_at || '').getTime();
      const delivMs = new Date((b as any).delivered_at || b.updated_at || '').getTime();
      if (!isNaN(bookedMs) && !isNaN(delivMs) && delivMs >= bookedMs) {
        deliveryDaysSum += (delivMs - bookedMs) / 86400000;
        deliveryDaysCount++;
      }

      if (!b.settlement_batch_id) {
        deliveredUnsettledCount++;
        deliveredUnsettledGross += cod;
        expectedDeductions += totalDed;
        prov.unsettled_net_cod += netExpected;

        const ageDays = !isNaN(delivMs) ? Math.max(0, Math.floor((nowMs - delivMs) / 86400000)) : 0;
        if (ageDays <= 3) d0_3 += netExpected;
        else if (ageDays <= 7) d4_7 += netExpected;
        else if (ageDays <= 14) d8_14 += netExpected;
        else d15_plus += netExpected;
      }
    } else if (b.status === 'rto' || b.status === 'cancelled') {
      rtoTotal++;
      prov.rto_count++;
      const rtoFee = Number(b.charge_breakdown?.return_fee ?? fee);
      if (rtoFee > 0) {
        rtoCostSum += rtoFee;
        rtoCostCount++;
      }
    }

    providerMap.set(provKey, prov);
  }

  for (const batch of db.settlementBatches.values()) {
    if (batch.status === 'posted') {
      settledReceivedTotal += Number(batch.actual_bank_payout || 0);
    }
  }

  const netExpectedRemittance = roundMoney(Math.max(0, deliveredUnsettledGross - expectedDeductions));

  // Real settlement lag from posted batches
  const lagByProvider = new Map<string, { sum: number; count: number }>();
  for (const batch of db.settlementBatches.values()) {
    if (batch.status !== 'posted' || !batch.posted_at) continue;
    const carrier = (batch.carrier || 'steadfast').toLowerCase();
    const refDate = batch.date_to || batch.created_at;
    const d1 = new Date(refDate).getTime();
    const d2 = new Date(batch.posted_at).getTime();
    if (!isNaN(d1) && !isNaN(d2) && d2 >= d1) {
      const cur = lagByProvider.get(carrier) || { sum: 0, count: 0 };
      cur.sum += (d2 - d1) / 86400000;
      cur.count++;
      lagByProvider.set(carrier, cur);
    }
  }

  const settlementLag: OwnerCourierData['settlement_lag'] = [];
  const allProviders = providerMap.size > 0 ? Array.from(providerMap.keys()) : ['steadfast'];
  for (const provKey of allProviders) {
    const stat = lagByProvider.get(provKey);
    const avgLag = stat && stat.count > 0 ? Math.round((stat.sum / stat.count) * 10) / 10 : null;
    const promised = 2.0;
    settlementLag.push({
      courier_id: provKey,
      courier_name: formatProviderLabel(provKey),
      avg_lag_days: avgLag,
      promised_cycle_days: promised,
      lag_variance_days: avgLag !== null ? Math.round((avgLag - promised) * 10) / 10 : null,
      settled_count: stat?.count || 0,
    });
  }

  const byProvider: OwnerCourierData['by_provider'] = Array.from(providerMap.values()).map((p) => ({
    provider: p.provider,
    label: p.label,
    total_parcels: p.total_parcels,
    in_transit_count: p.in_transit_count,
    delivered_count: p.delivered_count,
    rto_count: p.rto_count,
    success_rate_pct: p.total_parcels > 0 ? Math.round((p.delivered_count / p.total_parcels) * 1000) / 10 : 0,
    rto_rate_pct: p.total_parcels > 0 ? Math.round((p.rto_count / p.total_parcels) * 1000) / 10 : 0,
    unsettled_net_cod: roundMoney(p.unsettled_net_cod),
    avg_cost_per_parcel: p.cost_count > 0 ? roundMoney(p.cost_sum / p.cost_count) : null,
  }));

  const resolvedParcels = deliveredTotal + rtoTotal;
  const deliverySuccessRate = resolvedParcels > 0 ? Math.round((deliveredTotal / resolvedParcels) * 1000) / 10 : 0;
  const rtoRate = resolvedParcels > 0 ? Math.round((rtoTotal / resolvedParcels) * 1000) / 10 : 0;

  const varianceTracking = Array.from(db.settlementBatches.values())
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .slice(0, 6)
    .map((batch) => ({
      batch_id: batch.id,
      batch_number: batch.batch_number,
      courier_name: formatProviderLabel(String(batch.carrier || 'steadfast')),
      settlement_date: batch.posted_at?.split('T')[0] || batch.date_to || batch.created_at.split('T')[0],
      expected_net: roundMoney(batch.net_calculated_payout),
      actual_remitted: roundMoney(batch.actual_bank_payout),
      variance_amount: roundMoney(batch.discrepancy_amount),
      reason_code: batch.discrepancy_notes || (Math.abs(batch.discrepancy_amount || 0) <= 1 ? 'Matched' : 'Pending verification'),
      status: (batch.status === 'posted' && (batch.discrepancy_acknowledged || Math.abs(batch.discrepancy_amount || 0) <= 1)
        ? 'approved'
        : 'pending_reason') as 'approved' | 'pending_reason',
    }));

  return {
    pipeline: {
      booked_in_transit_count: bookedInTransitCount,
      booked_in_transit_cod: roundMoney(bookedInTransitCod),
      delivered_unsettled_count: deliveredUnsettledCount,
      delivered_unsettled_gross: roundMoney(deliveredUnsettledGross),
      expected_deductions: roundMoney(expectedDeductions),
      net_expected_remittance: netExpectedRemittance,
      settled_received_total: roundMoney(settledReceivedTotal),
    },
    by_provider: byProvider,
    aging_delivered_unsettled: {
      d0_3: roundMoney(d0_3),
      d4_7: roundMoney(d4_7),
      d8_14: roundMoney(d8_14),
      d15_plus: roundMoney(d15_plus),
      total: roundMoney(d0_3 + d4_7 + d8_14 + d15_plus),
    },
    settlement_lag: settlementLag,
    performance: {
      total_parcels: totalParcels,
      delivered_count: deliveredTotal,
      delivery_success_rate: deliverySuccessRate,
      rto_count: rtoTotal,
      rto_rate: rtoRate,
      avg_delivery_days: deliveryDaysCount > 0 ? Math.round((deliveryDaysSum / deliveryDaysCount) * 10) / 10 : null,
      cost_per_delivered: deliveredTotal > 0 && deliveredCostSum > 0 ? roundMoney(deliveredCostSum / deliveredTotal) : null,
      cost_per_returned: rtoCostCount > 0 ? roundMoney(rtoCostSum / rtoCostCount) : null,
    },
    variance_tracking: varianceTracking,
  };
}

// ----------------------------------------------------------------------------
// CASH FLOW, LIQUIDITY RATIOS & 30-DAY FORECAST ENGINE
// ----------------------------------------------------------------------------
export function computeOwnerCash(from?: Date, to?: Date): OwnerCashData {
  const now = new Date();
  const windowFrom = from || new Date(now.getTime() - 30 * 86400000);
  const windowTo = to || now;
  const startYmd = toDhakaYmd(windowFrom);
  const endYmd = toDhakaYmd(windowTo);

  const pos = computeOwnerFinancialPosition();
  const totalCash = pos.assets.cash_and_equivalents;

  const accounts = pos.cash_accounts.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.account_type,
    code: a.chart_code || '1010',
    balance: a.balance,
    last_reconciled_date: a.updated_at.split('T')[0],
  }));

  // Period real Cash Flow from journal entries touching liquid cash/bank/MFS accounts
  const cashIds = getCashAccountIds();
  let inflows = 0;
  let outflows = 0;
  const inflowCategories = new Map<string, number>();
  const outflowCategories = new Map<string, number>();

  for (const je of db.journalEntries) {
    const jYmd = je.date.slice(0, 10);
    if (jYmd < startYmd || jYmd > endYmd) continue;

    // Exclude pure internal cash-to-bank transfers from cash inflows/outflows
    let cashDr = 0;
    let cashCr = 0;
    let nonCashLines = 0;
    for (const l of je.lines) {
      if (cashIds.has(l.account_id)) {
        cashDr += Number(l.debit || 0);
        cashCr += Number(l.credit || 0);
      } else {
        nonCashLines++;
      }
    }
    if (nonCashLines === 0) continue; // Internal cash/bank/MFS fund transfer

    const netCashDelta = cashDr - cashCr;
    const catLabel =
      je.transaction_type === 'pos_sale' || je.source_type === 'order' || je.source_type === 'pos_sale'
        ? 'POS & Direct Order Receipts'
        : je.source_type === 'courier_settlement' || je.transaction_type === 'courier_settlement'
        ? 'Courier COD Settlements'
        : je.source_type === 'party_payment' || je.source_type === 'customer_payment'
        ? netCashDelta >= 0
          ? 'Customer A/R Collections'
          : 'Supplier Payments'
        : je.source_type === 'expense'
        ? 'Operating Expenses'
        : je.source_type === 'payroll'
        ? 'Payroll & Staff Salaries'
        : netCashDelta >= 0
        ? 'Other Cash Inflows'
        : 'Other Cash Outflows';

    if (netCashDelta > 0) {
      inflows += netCashDelta;
      inflowCategories.set(catLabel, (inflowCategories.get(catLabel) || 0) + netCashDelta);
    } else if (netCashDelta < 0) {
      const absOut = Math.abs(netCashDelta);
      outflows += absOut;
      outflowCategories.set(catLabel, (outflowCategories.get(catLabel) || 0) + absOut);
    }
  }

  // Trailing 30-day cash run rate + real scheduled AR / AP / COD for honest 30-day FORECAST
  const trailStartYmd = toDhakaYmd(new Date(now.getTime() - 30 * 86400000));
  const trailEndYmd = toDhakaYmd(now);
  let trailInflows = 0;
  let trailOutflows = 0;
  let trailTxDays = new Set<string>();
  for (const je of db.journalEntries) {
    const jYmd = je.date.slice(0, 10);
    if (jYmd < trailStartYmd || jYmd > trailEndYmd) continue;
    let dr = 0;
    let cr = 0;
    let hasNonCash = false;
    for (const l of je.lines) {
      if (cashIds.has(l.account_id)) {
        dr += Number(l.debit || 0);
        cr += Number(l.credit || 0);
      } else {
        hasNonCash = true;
      }
    }
    if (!hasNonCash) continue;
    if (dr > cr) {
      trailInflows += dr - cr;
      trailTxDays.add(jYmd);
    } else if (cr > dr) {
      trailOutflows += cr - dr;
      trailTxDays.add(jYmd);
    }
  }

  const dailyBaselineInflow = trailInflows / 30;
  const dailyBaselineOutflow = trailOutflows / 30;
  const recData = computeOwnerReceivables();
  const payData = computeOwnerPayables();
  const courierData = computeOwnerCourier();

  const dailyScheduledAr = (recData.scheduled_collections.in_7d + recData.scheduled_collections.in_14d + recData.scheduled_collections.in_30d) / 30;
  const dailyScheduledAp = (payData.due_calendar.d0_7 + payData.due_calendar.d8_14 + payData.due_calendar.d15_30) / 30;
  const dailyCodRemittance = courierData.pipeline.net_expected_remittance / 7;

  const forecastDates: string[] = [];
  const forecastPoints: OwnerCashData['forecast_30d']['points'] = [];
  let runningCash = totalCash;
  let lowestCashDate = '';
  let lowestCashAmount = runningCash;

  for (let day = 1; day <= 30; day++) {
    const d = new Date(now.getTime() + day * 86400000);
    const shifted = new Date(d.getTime() + DHAKA_OFFSET_MS);
    const dateStr = `${shifted.getUTCDate()} ${shifted.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}`;
    forecastDates.push(dateStr);

    const dayIn = roundMoney(dailyBaselineInflow + dailyScheduledAr + (day <= 7 ? dailyCodRemittance : 0));
    const dayOut = roundMoney(dailyBaselineOutflow + dailyScheduledAp);
    runningCash = roundMoney(runningCash + dayIn - dayOut);

    if (lowestCashDate === '' || runningCash < lowestCashAmount) {
      lowestCashAmount = runningCash;
      lowestCashDate = dateStr;
    }

    forecastPoints.push({
      date: dateStr,
      cash_balance: runningCash,
      inflows: dayIn,
      outflows: dayOut,
      is_lowest: false,
    });
  }
  for (const pt of forecastPoints) {
    if (pt.date === lowestCashDate) pt.is_lowest = true;
  }

  const minThreshold = currentSettings.minimum_cash_threshold;
  const hasSufficientHistory = trailTxDays.size >= 3 || (trailInflows + trailOutflows) > 0;

  // Liquidity ratios (Current Assets vs Current Liabilities)
  const currLiab = pos.liabilities.total_current_liabilities;
  const currentRatio = currLiab > 0 ? Math.round((pos.assets.total_current_assets / currLiab) * 100) / 100 : null;
  const quickAssets = roundMoney(pos.assets.cash_and_equivalents + pos.assets.customer_receivables + pos.assets.courier_cod_clearing);
  const quickRatio = currLiab > 0 ? Math.round((quickAssets / currLiab) * 100) / 100 : null;

  // Cash Conversion Cycle: DIO + DSO - DPO from real metrics
  const pnl90 = db.generateProfitLossReport(toDhakaYmd(new Date(now.getTime() - 90 * 86400000)), toDhakaYmd(now));
  let orderCogs90 = 0;
  if (pnl90.cogs === 0) {
    const cutoff = now.getTime() - 90 * 86400000;
    for (const o of db.orders.values()) {
      if (isOrderRecognizedInWindow(o, cutoff, now.getTime())) orderCogs90 += getOrderCogs(o);
    }
  }
  const cogs90 = pnl90.cogs > 0 ? pnl90.cogs : orderCogs90;
  const realDio = cogs90 > 0 ? Math.round(pos.assets.inventory_at_cost / (cogs90 / 90)) : 0;
  const realDso = Math.round(recData.metrics.dso_countback ?? recData.metrics.dso_simple ?? 0);
  const realDpo = Math.round(payData.dpo ?? 0);
  const cccVal = realDio + realDso - realDpo;
  const cccAvailable = cogs90 > 0;

  const tbBal = getGlBalancesAsOf(toDhakaYmd(now));
  const taxAndLiabilities = [
    { name: 'Supplier Payables (2010)', amount: pos.liabilities.supplier_payables },
    { name: 'Customer Advances (2020)', amount: pos.liabilities.customer_advances },
    { name: 'Payroll Tax Withholding (2060)', amount: roundMoney(tbBal.get('acc_tax_payable') || 0) },
    { name: 'Output VAT Payable (2070)', amount: roundMoney(tbBal.get('acc_vat_payable') || 0) },
    { name: 'Supplier AIT Payable (2080)', amount: roundMoney(tbBal.get('acc_ait_payable') || 0) },
    { name: 'Provident Fund Payable (2050)', amount: roundMoney(tbBal.get('acc_pf_payable') || 0) },
  ].filter((t) => Math.abs(t.amount) > 0.01);

  return {
    accounts,
    total_cash_and_equivalents: roundMoney(totalCash),
    period_cash_flow: {
      inflows: roundMoney(inflows),
      outflows: roundMoney(outflows),
      net_cash_flow: roundMoney(inflows - outflows),
      inflow_breakdown: Array.from(inflowCategories.entries()).map(([label, amount]) => ({ label, amount: roundMoney(amount) })),
      outflow_breakdown: Array.from(outflowCategories.entries()).map(([label, amount]) => ({ label, amount: roundMoney(amount) })),
    },
    working_capital_balances: {
      cash_and_equivalents: pos.assets.cash_and_equivalents,
      customer_receivables: pos.assets.customer_receivables,
      courier_cod_awaiting: pos.assets.courier_cod_clearing,
      supplier_advances: pos.assets.supplier_advances,
      inventory_at_cost: pos.assets.inventory_at_cost,
      supplier_payables: pos.liabilities.supplier_payables,
      customer_advances: pos.liabilities.customer_advances,
      tax_and_other_liabilities: pos.liabilities.vat_and_tax_payables,
    },
    ratios: {
      current_ratio: currentRatio,
      quick_ratio: quickRatio,
      note: currLiab === 0 ? 'No open current liabilities to calculate ratio.' : undefined,
    },
    forecast_30d: {
      dates: forecastDates,
      opening_cash: roundMoney(totalCash),
      points: forecastPoints,
      lowest_cash_date: lowestCashDate || 'Day 1',
      lowest_cash_amount: roundMoney(lowestCashAmount),
      alert_triggered: lowestCashAmount < minThreshold,
      minimum_threshold: minThreshold,
      basis_note: hasSufficientHistory
        ? 'FORECAST based on trailing 30d actual cash run-rate + open scheduled A/R, courier COD (7d), and A/P obligations.'
        : 'Limited trailing cash history; projection reflects open scheduled obligations.',
      has_sufficient_history: hasSufficientHistory,
    },
    cash_conversion_cycle: {
      dio: realDio,
      dso: realDso,
      dpo: realDpo,
      ccc: cccVal,
      available: cccAvailable,
      note: cccAvailable
        ? `DIO ${realDio}d + DSO ${realDso}d − DPO ${realDpo}d = CCC ${cccVal}d (90d trailing COGS/credit run-rate)`
        : 'Insufficient 90-day COGS / credit sales history to compute reliable CCC.',
    },
    tax_and_liabilities: taxAndLiabilities,
  };
}

// ----------------------------------------------------------------------------
// EXPENSES, P&L MARGIN BREAKDOWN & BUDGETS ENGINE
// ----------------------------------------------------------------------------
export function computeOwnerExpenses(from: Date, to: Date): OwnerExpensesData {
  const startYmd = toDhakaYmd(from);
  const endYmd = toDhakaYmd(to);
  const pnl = db.generateProfitLossReport(startYmd, endYmd);
  const fromMs = from.getTime();
  const toMs = to.getTime();

  const op = pnl.operating_expenses;
  const catMap = new Map<string, { label: string; amount: number }>();

  const addCat = (key: string, label: string, amt: number) => {
    if (amt <= 0) return;
    const prev = catMap.get(key) || { label, amount: 0 };
    prev.amount = roundMoney(prev.amount + amt);
    catMap.set(key, prev);
  };

  if (op.total_operating_expenses > 0) {
    addCat('salaries', 'Salaries & Payroll', op.salaries);
    addCat('rent', 'Shop & Office Rent', op.rent);
    addCat('courier', 'Courier Freight & RTO', op.courier_freight_rto + op.courier_discrepancy);
    addCat('marketing', 'Meta Ads & Marketing', op.marketing_ads);
    addCat('testers', 'Showroom Testers', op.showroom_testers);
    addCat('damaged', 'Damaged Stock Loss', op.damaged_stock_loss);
    addCat('utilities', 'Utilities & Shop Ops', op.utilities_office);
    addCat('packaging', 'Packaging Supplies', op.packing_supplies);
    addCat('bank_fees', 'Bank & MFS Charges', op.bank_charges);
    addCat('other', 'Other Office & Cash Adj', op.cash_shortage + op.other);
  } else {
    // Fallback to raw operational expense & payroll records if GL unposted
    for (const e of db.expenses.values()) {
      const eMs = new Date(e.date).getTime();
      if (e.status !== 'voided' && eMs >= fromMs && eMs <= toMs) {
        const key = e.category || e.category_id || 'other';
        addCat(key, e.category_name || key, Number(e.amount || 0));
      }
    }
    for (const p of db.payrollRecords.values()) {
      const pMs = new Date(p.payment_date || p.created_at || '').getTime();
      if (p.status === 'paid' && pMs >= fromMs && pMs <= toMs) {
        addCat('salaries', 'Salaries & Payroll', Number(p.net_payable || 0));
      }
    }
  }

  const rawCats = Array.from(catMap.entries()).map(([key, v]) => ({ key, label: v.label, amount: v.amount }));
  const pctList = computeLargestRemainderPercentages(rawCats.map((c) => ({ key: c.key, value: c.amount })));
  const categories = rawCats
    .map((c) => ({
      ...c,
      pct: pctList.find((p: any) => p.key === c.key)?.pct || 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const periodTotal = roundMoney(categories.reduce((s, c) => s + c.amount, 0));

  // Trailing 6-month monthly trend
  const now = new Date();
  const dhakaNow = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const monthlyTrend: OwnerExpensesData['monthly_trend'] = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(Date.UTC(dhakaNow.getUTCFullYear(), dhakaNow.getUTCMonth() - i, 1));
    const ym = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    const lastDay = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    const mStart = `${ym}-01`;
    const mEnd = `${ym}-${String(lastDay).padStart(2, '0')}`;
    const mPnl = db.generateProfitLossReport(mStart, mEnd);
    const salesVal = roundMoney(mPnl.revenue.net_revenue);
    const expVal = roundMoney(mPnl.operating_expenses.total_operating_expenses);
    monthlyTrend.push({
      month: ym,
      label: dt.toLocaleString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
      expenses: expVal,
      net_sales: salesVal,
      ratio_pct: salesVal > 0 ? Math.round((expVal / salesVal) * 1000) / 10 : null,
    });
  }

  const budgetsRaw = db.getBudgetsWithStatus(endYmd);
  const budgets = {
    configured: budgetsRaw.length > 0,
    items: budgetsRaw.map((b: any) => ({
      id: b.id,
      category_name: b.category_name || b.category_id,
      period: b.period,
      budget_amount: roundMoney(b.amount || 0),
      spent_amount: roundMoney(b.spent || 0),
      remaining_amount: roundMoney(b.remaining || 0),
      used_pct: Math.round((b.used_percentage || 0) * 10) / 10,
      status: b.status || 'ok',
    })),
  };

  const netRev = roundMoney(pnl.revenue.net_revenue);
  const ratioPct = netRev > 0 ? Math.round((periodTotal / netRev) * 1000) / 10 : null;

  return {
    period_total: periodTotal,
    expense_to_sales_pct: ratioPct,
    categories,
    monthly_trend: monthlyTrend,
    pnl_summary: {
      net_revenue: netRev,
      cogs: roundMoney(pnl.cogs),
      gross_profit: roundMoney(pnl.gross_profit),
      gross_margin_pct: Math.round((pnl.gross_margin_percent || 0) * 10) / 10,
      operating_expenses: roundMoney(op.total_operating_expenses),
      operating_profit: roundMoney(pnl.net_operating_profit),
      operating_margin_pct: Math.round((pnl.net_margin_percent || 0) * 10) / 10,
      net_profit: roundMoney(pnl.net_operating_profit),
      net_margin_pct: Math.round((pnl.net_margin_percent || 0) * 10) / 10,
    },
    budgets,
  };
}

// ----------------------------------------------------------------------------
// INVENTORY, PERFUME CONTROLS (TESTERS, DAMAGED, BATCHES) & HEALTH
// ----------------------------------------------------------------------------
export function computeOwnerInventory(): OwnerInventoryData {
  let onHandCost = 0;
  let reservedCost = 0;
  let availableCost = 0;
  let totalUnitsOnHand = 0;

  let healthyCount = 0;
  let lowCount = 0;
  let criticalCount = 0;
  let outOfStockCount = 0;
  let inactiveCount = 0;

  const velocityMap = compute30DayProductVelocity();
  const whMap = new Map<string, { warehouse_id: string; warehouse_name: string; on_hand_cost: number; available_cost: number; sku_count: number }>();
  const reorderSuggestions: OwnerInventoryData['reorder_suggestions'] = [];

  // Last movement/order date per product for slow & dead stock
  const lastSaleByProd = new Map<string, number>();
  for (const o of db.orders.values()) {
    if (o.status === 'cancelled') continue;
    const ms = new Date(o.transaction_date || o.created_at).getTime();
    for (const item of o.items || []) {
      const prev = lastSaleByProd.get(item.product_id) || 0;
      if (ms > prev) lastSaleByProd.set(item.product_id, ms);
    }
  }

  let slowSkus = 0;
  let slowCost = 0;
  let deadSkus = 0;
  let deadCost = 0;
  const nowMs = Date.now();
  const slowDays = currentSettings.slow_moving_days || 90;
  const deadDays = currentSettings.dead_stock_days || 180;

  for (const prod of db.products.values()) {
    if (prod.active === false) {
      inactiveCount++;
      continue;
    }

    const stock = db.getProductStockSummary(prod.id);
    const cost = prod.avg_cost || 0;
    const skuCostVal = stock.on_hand * cost;
    onHandCost += skuCostVal;
    reservedCost += stock.reserved * cost;
    availableCost += stock.available * cost;
    totalUnitsOnHand += stock.on_hand;

    for (const wh of stock.byWarehouse || []) {
      const whEntry = whMap.get(wh.warehouse_id) || {
        warehouse_id: wh.warehouse_id,
        warehouse_name: wh.warehouse_name,
        on_hand_cost: 0,
        available_cost: 0,
        sku_count: 0,
      };
      whEntry.on_hand_cost = roundMoney(whEntry.on_hand_cost + wh.on_hand * cost);
      whEntry.available_cost = roundMoney(whEntry.available_cost + wh.available * cost);
      if (wh.on_hand > 0) whEntry.sku_count++;
      whMap.set(wh.warehouse_id, whEntry);
    }

    // Slow/Dead classification using real sales recency + product creation age
    if (stock.on_hand > 0) {
      const refMs = lastSaleByProd.get(prod.id) || new Date(prod.created_at || nowMs).getTime();
      const idleDays = Math.max(0, Math.floor((nowMs - refMs) / 86400000));
      if (idleDays >= deadDays) {
        deadSkus++;
        deadCost += skuCostVal;
      } else if (idleDays >= slowDays) {
        slowSkus++;
        slowCost += skuCostVal;
      }
    }

    // Critical subset of Low invariant
    const reorderPoint = prod.low_stock_threshold || 5;
    const leadTimeDays = 14;
    const dailyVelocity = velocityMap.get(prod.id) || 0;
    const coverDays = dailyVelocity > 0 ? Math.round(stock.available / dailyVelocity) : stock.available > 0 ? 999 : 0;

    if (stock.available === 0) {
      outOfStockCount++;
      criticalCount++;
      lowCount++;
      const suggestQty = Math.max(reorderPoint, Math.round(dailyVelocity * (leadTimeDays + 14)));
      reorderSuggestions.push({
        product_id: prod.id,
        sku: prod.sku,
        name: prod.display_name || prod.name,
        brand: prod.brand,
        available_qty: 0,
        cover_days: 0,
        lead_time_days: leadTimeDays,
        suggested_reorder_qty: suggestQty,
        estimated_cost: roundMoney(suggestQty * cost),
      });
    } else if (coverDays < leadTimeDays) {
      criticalCount++;
      lowCount++;
      const suggestQty = Math.max(reorderPoint, Math.round(dailyVelocity * (leadTimeDays + 14) - stock.available));
      reorderSuggestions.push({
        product_id: prod.id,
        sku: prod.sku,
        name: prod.display_name || prod.name,
        brand: prod.brand,
        available_qty: stock.available,
        cover_days: coverDays,
        lead_time_days: leadTimeDays,
        suggested_reorder_qty: suggestQty,
        estimated_cost: roundMoney(suggestQty * cost),
      });
    } else if (stock.available <= reorderPoint) {
      lowCount++;
    } else {
      healthyCount++;
    }
  }

  let inTransitCost = 0;
  for (const po of db.purchaseOrders.values()) {
    if (po.status === 'ordered' || po.status === 'partially_received') {
      inTransitCost += Number(po.total_amount_bdt || 0);
    }
  }

  // Real Stock Age Layers from Batch records (with honest untracked balance disclosure!)
  let d0_90 = 0;
  let d91_180 = 0;
  let d181_365 = 0;
  let y1_2 = 0;
  let y2_plus = 0;
  let trackedBatchCost = 0;

  let activeBatches = 0;
  let totalBatchUnits = 0;
  let maturingBatches = 0;
  let nearExpiryBatches = 0;
  let expiredBatches = 0;
  let atRiskBatchCost = 0;
  const batchAlerts: OwnerInventoryData['perfume_controls']['batches_and_expiry']['alerts'] = [];

  for (const batch of db.getBatches()) {
    const qty = Number(batch.quantity_remaining || 0);
    if (qty <= 0) continue;
    const prod = db.products.get(batch.product_id);
    const unitCost = batch.purchase_cost || prod?.avg_cost || 0;
    const val = qty * unitCost;
    trackedBatchCost += val;
    activeBatches++;
    totalBatchUnits += qty;

    const rcvStr = batch.received_at || batch.import_date || batch.created_at;
    const ageDays = rcvStr ? Math.max(0, Math.floor((nowMs - new Date(rcvStr).getTime()) / 86400000)) : 0;
    if (ageDays <= 90) d0_90 += val;
    else if (ageDays <= 180) d91_180 += val;
    else if (ageDays <= 365) d181_365 += val;
    else if (ageDays <= 730) y1_2 += val;
    else y2_plus += val;

    if (batch.maturation_status === 'MATURING') maturingBatches++;

    const expStr = batch.expiry_date || batch.best_before_date;
    if (expStr) {
      const daysLeft = Math.floor((new Date(expStr).getTime() - nowMs) / 86400000);
      if (daysLeft <= 0) {
        expiredBatches++;
        atRiskBatchCost += val;
        batchAlerts.push({
          batch_id: batch.id,
          batch_code: batch.batch_code,
          product_name: prod?.display_name || prod?.name || batch.product_id,
          expiry_date: expStr,
          days_left: daysLeft,
          quantity_remaining: qty,
          cost_value: roundMoney(val),
          status: 'expired',
        });
      } else if (daysLeft <= 60) {
        nearExpiryBatches++;
        atRiskBatchCost += val;
        batchAlerts.push({
          batch_id: batch.id,
          batch_code: batch.batch_code,
          product_name: prod?.display_name || prod?.name || batch.product_id,
          expiry_date: expStr,
          days_left: daysLeft,
          quantity_remaining: qty,
          cost_value: roundMoney(val),
          status: 'near_expiry',
        });
      }
    }
  }

  const untrackedCost = roundMoney(Math.max(0, onHandCost - trackedBatchCost));
  const coveragePct = onHandCost > 0 ? Math.min(100, Math.round((trackedBatchCost / onHandCost) * 1000) / 10) : 0;

  // Perfume Control 1: Testers (OFFICIAL_TESTERS + order.testers + acc_tester_exp)
  const givenTesterMap = new Map<string, number>();
  for (const o of db.orders.values()) {
    if (o.status === 'cancelled' || !o.testers) continue;
    for (const t of o.testers) {
      const lower = (t.product_name || '').toLowerCase();
      let tid = t.product_id;
      if (!OFFICIAL_TESTERS.some((ot) => ot.id === tid)) {
        if (lower.includes('amber oud') || lower.includes('gold')) tid = 'tester-amber-oud-gold';
        else if (lower.includes('aventure')) tid = 'tester-laventure';
        else if (lower.includes('marwa')) tid = 'tester-marwa';
      }
      givenTesterMap.set(tid, (givenTesterMap.get(tid) || 0) + (t.quantity || 1));
    }
  }
  const testerItems = OFFICIAL_TESTERS.map((ot) => {
    const givenOut = givenTesterMap.get(ot.id) || 0;
    const available = Math.max(0, ot.initialStock - givenOut);
    return { id: ot.id, sku: ot.sku, name: ot.name, available, given_out: givenOut };
  });
  const totalTesterAvail = testerItems.reduce((s, t) => s + t.available, 0);
  const totalTesterGiven = testerItems.reduce((s, t) => s + t.given_out, 0);
  const tbNow = getGlBalancesAsOf(toDhakaYmd(new Date()));

  // Perfume Control 2: Damaged Stock
  const damagedRecords = db.getDamagedStock();
  let damagedUnits = 0;
  let damagedEstCost = 0;
  const damagedBySource = { import: 0, return: 0, in_house: 0 };
  for (const d of damagedRecords) {
    const qty = Number(d.quantity || 0);
    const prod = db.products.get(d.product_id);
    damagedUnits += qty;
    damagedEstCost += qty * (prod?.avg_cost || 0);
    if (d.source === 'import') damagedBySource.import += qty;
    else if (d.source === 'return') damagedBySource.return += qty;
    else damagedBySource.in_house += qty;
  }

  // Real Turnover, DIO, Sell-Through, GMROI from 90d trailing performance
  const cutoff90 = nowMs - 90 * 86400000;
  let sales90 = 0;
  let cogs90 = 0;
  let unitsSold90 = 0;
  for (const o of db.orders.values()) {
    if (isOrderRecognizedInWindow(o, cutoff90, nowMs)) {
      sales90 += getOrderNetGoods(o);
      cogs90 += getOrderCogs(o);
      for (const item of o.items || []) unitsSold90 += Number(item.quantity || 1);
    }
  }
  const annualizedCogs = cogs90 * 4;
  const annualizedGp = Math.max(0, (sales90 - cogs90) * 4);
  const turnoverRatio = onHandCost > 0 && annualizedCogs > 0 ? Math.round((annualizedCogs / onHandCost) * 100) / 100 : null;
  const dio = cogs90 > 0 ? Math.round((onHandCost / (cogs90 / 90)) * 10) / 10 : null;
  const sellThroughDenom = unitsSold90 + totalUnitsOnHand;
  const sellThroughPct = sellThroughDenom > 0 && unitsSold90 > 0 ? Math.round((unitsSold90 / sellThroughDenom) * 1000) / 10 : null;
  const gmroi = onHandCost > 0 && annualizedGp > 0 ? Math.round((annualizedGp / onHandCost) * 100) / 100 : null;

  return {
    summary: {
      on_hand_cost: roundMoney(onHandCost),
      reserved_cost: roundMoney(reservedCost),
      available_cost: roundMoney(availableCost),
      in_transit_cost: roundMoney(inTransitCost),
      total_skus: db.products.size,
      total_units_on_hand: totalUnitsOnHand,
    },
    statuses: {
      healthy_count: healthyCount,
      low_count: lowCount,
      critical_count: criticalCount,
      out_of_stock_count: outOfStockCount,
      inactive_count: inactiveCount,
    },
    by_warehouse: Array.from(whMap.values()),
    stock_age_layers: {
      available: trackedBatchCost > 0,
      coverage_pct: coveragePct,
      d0_90: roundMoney(d0_90),
      d91_180: roundMoney(d91_180),
      d181_365: roundMoney(d181_365),
      y1_2: roundMoney(y1_2),
      y2_plus: roundMoney(y2_plus),
      untracked_cost: untrackedCost,
      total_cost: roundMoney(onHandCost),
    },
    slow_and_dead: {
      slow_moving_skus: slowSkus,
      slow_moving_cost: roundMoney(slowCost),
      dead_stock_skus: deadSkus,
      dead_stock_cost: roundMoney(deadCost),
      basis_note: `Slow: no sale/receipt ≥ ${slowDays}d · Dead: no sale/receipt ≥ ${deadDays}d.`,
    },
    perfume_controls: {
      testers: {
        total_items: testerItems.length,
        available_units: totalTesterAvail,
        given_out_units: totalTesterGiven,
        ledger_tester_expense_bdt: roundMoney(tbNow.get('acc_tester_exp') || 0),
        items: testerItems,
      },
      damaged: {
        total_records: damagedRecords.length,
        total_units: damagedUnits,
        estimated_cost_bdt: roundMoney(damagedEstCost),
        ledger_damaged_loss_bdt: roundMoney(tbNow.get('acc_damaged_exp') || 0),
        by_source: damagedBySource,
      },
      batches_and_expiry: {
        total_active_batches: activeBatches,
        total_batch_units: totalBatchUnits,
        maturing_batches: maturingBatches,
        near_expiry_batches: nearExpiryBatches,
        expired_batches: expiredBatches,
        at_risk_cost_bdt: roundMoney(atRiskBatchCost),
        alerts: batchAlerts.slice(0, 8),
      },
    },
    reorder_suggestions: reorderSuggestions.slice(0, 8),
    turnover_and_gmroi: {
      turnover_ratio: turnoverRatio,
      dio,
      sell_through_pct: sellThroughPct,
      gmroi,
      note: cogs90 === 0 ? 'Insufficient 90d recognized sales to compute annualized inventory turnover/GMROI.' : undefined,
    },
  };
}

// ----------------------------------------------------------------------------
// CUSTOMER, SUPPLIER & 12-MONTH SEASONALITY / ALL-TIME INTELLIGENCE
// ----------------------------------------------------------------------------
export function computeOwnerIntelligence(from: Date, to: Date): OwnerIntelligenceData {
  const fromMs = from.getTime();
  const toMs = to.getTime();
  const rpSummary = db.getReceivePaySummary();
  const custDueMap = new Map(rpSummary.customers.map((r) => [r.party_id, r.outstanding_due || 0]));

  const prodStats = new Map<
    string,
    { product_id: string; sku: string; name: string; brand: string; units_sold: number; revenue: number; cogs: number }
  >();
  const brandStats = new Map<string, { units_sold: number; revenue: number }>();

  let periodSalesTotal = 0;

  // All-time & 12-month aggregations
  let allTimeRev = 0;
  let allTimeOrders = 0;
  let allTimeRetailRev = 0;
  let allTimeWholesaleRev = 0;
  let allTimeCogs = 0;
  let firstOrderDate: string | null = null;
  let latestOrderDate: string | null = null;
  const allMonthMap = new Map<string, number>();

  const custOrderAgg = new Map<
    string,
    { orders: number; total_spent: number; rto_count: number; cancelled_count: number; total_attempts: number }
  >();

  for (const o of db.orders.values()) {
    const oIso = o.transaction_date || o.created_at;
    const oMs = new Date(oIso).getTime();
    if (o.customer_id) {
      const ca = custOrderAgg.get(o.customer_id) || { orders: 0, total_spent: 0, rto_count: 0, cancelled_count: 0, total_attempts: 0 };
      ca.total_attempts++;
      if (o.status === 'cancelled') ca.cancelled_count++;
      else {
        ca.orders++;
        ca.total_spent += getOrderNetGoods(o);
      }
      if (o.status === 'rto') ca.rto_count++;
      custOrderAgg.set(o.customer_id, ca);
    }

    if (o.status === 'cancelled') continue;
    const net = getOrderNetGoods(o);
    const cogs = getOrderCogs(o);
    const ymd = oIso.slice(0, 10);
    if (!firstOrderDate || ymd < firstOrderDate) firstOrderDate = ymd;
    if (!latestOrderDate || ymd > latestOrderDate) latestOrderDate = ymd;

    allTimeRev += net;
    allTimeOrders++;
    allTimeCogs += cogs;
    if (o.sale_type === 'wholesale') allTimeWholesaleRev += net;
    else allTimeRetailRev += net;
    const ym = ymd.slice(0, 7);
    allMonthMap.set(ym, (allMonthMap.get(ym) || 0) + net);

    if (oMs >= fromMs && oMs <= toMs) {
      periodSalesTotal += net;
      for (const item of o.items || []) {
        const prod = db.products.get(item.product_id);
        const qty = Number(item.quantity || 1);
        const rev = Number(item.total_price || qty * Number(item.unit_price || prod?.selling_price || 0));
        const itemCogs = qty * Number(item.unit_cost_at_sale ?? prod?.avg_cost ?? 0);

        if (o.sale_type !== 'wholesale') {
          const ps = prodStats.get(item.product_id) || {
            product_id: item.product_id,
            sku: item.sku || prod?.sku || item.product_id,
            name: item.product_name || prod?.display_name || prod?.name || 'Perfume',
            brand: prod?.brand || 'Mirage',
            units_sold: 0,
            revenue: 0,
            cogs: 0,
          };
          ps.units_sold += qty;
          ps.revenue += rev;
          ps.cogs += itemCogs;
          prodStats.set(item.product_id, ps);
        }

        const brandName = prod?.brand || 'Other';
        const bs = brandStats.get(brandName) || { units_sold: 0, revenue: 0 };
        bs.units_sold += qty;
        bs.revenue += rev;
        brandStats.set(brandName, bs);
      }
    }
  }

  const topRetailProducts = Array.from(prodStats.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8)
    .map((p) => ({
      product_id: p.product_id,
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      units_sold: p.units_sold,
      revenue: roundMoney(p.revenue),
      gross_profit: roundMoney(p.revenue - p.cogs),
      margin_pct: p.revenue > 0 ? Math.round(((p.revenue - p.cogs) / p.revenue) * 1000) / 10 : 0,
    }));

  const topBrands = Array.from(brandStats.entries())
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 6)
    .map(([brand, b]) => ({
      brand,
      units_sold: b.units_sold,
      revenue: roundMoney(b.revenue),
      share_pct: periodSalesTotal > 0 ? Math.round((b.revenue / periodSalesTotal) * 1000) / 10 : 0,
    }));

  const topCustomers = Array.from(db.customers.values())
    .filter((c) => !c.is_anonymous && c.id !== 'cust_walkin_anon')
    .map((c) => {
      const agg = custOrderAgg.get(c.id);
      return {
        customer_id: c.id,
        name: c.name,
        phone: c.phone || '—',
        customer_type: (c.customer_type === 'wholesale' ? 'wholesale' : 'retail') as 'retail' | 'wholesale',
        orders_count: agg?.orders ?? c.order_count ?? 0,
        total_spent: roundMoney(agg?.total_spent ?? c.total_spent ?? 0),
        outstanding_due: roundMoney(custDueMap.get(c.id) || 0),
        rto_count: agg?.rto_count || 0,
      };
    })
    .filter((c) => c.total_spent > 0 || c.outstanding_due > 0)
    .sort((a, b) => b.total_spent - a.total_spent)
    .slice(0, 8);

  const riskCustomers = Array.from(db.customers.values())
    .filter((c) => !c.is_anonymous && c.id !== 'cust_walkin_anon')
    .map((c) => {
      const agg = custOrderAgg.get(c.id);
      return {
        customer_id: c.id,
        name: c.name,
        phone: c.phone || '—',
        rto_count: agg?.rto_count || 0,
        cancelled_count: agg?.cancelled_count || 0,
        total_orders: agg?.total_attempts || c.order_count || 0,
      };
    })
    .filter((c) => c.rto_count > 0 || c.cancelled_count >= 2)
    .sort((a, b) => b.rto_count - a.rto_count || b.cancelled_count - a.cancelled_count)
    .slice(0, 6);

  const suppPayMap = new Map(rpSummary.suppliers.map((s) => [s.party_id, s.outstanding_due || 0]));
  const topSuppliers = Array.from(db.suppliers.values())
    .map((s) => {
      const pos = Array.from(db.purchaseOrders.values()).filter((po) => po.supplier_id === s.id && po.status !== 'cancelled');
      const totalPurchased = pos.reduce((sum, po) => sum + Number(po.total_amount_bdt || 0), 0);
      const receivedPos = pos.filter((po) => po.status === 'received').length;
      return {
        supplier_id: s.id,
        name: s.name,
        country: s.country || 'UAE',
        currency: s.currency || 'AED',
        po_count: pos.length,
        total_purchased_bdt: roundMoney(totalPurchased),
        received_rate_pct: pos.length > 0 ? Math.round((receivedPos / pos.length) * 1000) / 10 : null,
        outstanding_payable_bdt: roundMoney(suppPayMap.get(s.id) || 0),
      };
    })
    .sort((a, b) => b.total_purchased_bdt - a.total_purchased_bdt || b.outstanding_payable_bdt - a.outstanding_payable_bdt)
    .slice(0, 6);

  // 12-Month Seasonality
  const now = new Date();
  const dhakaNow = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const seasonalityMonthly: OwnerIntelligenceData['seasonality_monthly'] = [];
  for (let i = 11; i >= 0; i--) {
    const dt = new Date(Date.UTC(dhakaNow.getUTCFullYear(), dhakaNow.getUTCMonth() - i, 1));
    const ym = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    let mSales = 0;
    let mRetail = 0;
    let mWholesale = 0;
    let mCogs = 0;
    let mOrders = 0;
    for (const o of db.orders.values()) {
      if (o.status === 'cancelled') continue;
      if ((o.transaction_date || o.created_at).slice(0, 7) === ym) {
        const n = getOrderNetGoods(o);
        mSales += n;
        mCogs += getOrderCogs(o);
        mOrders++;
        if (o.sale_type === 'wholesale') mWholesale += n;
        else mRetail += n;
      }
    }
    const lastDay = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    const mPnl = db.generateProfitLossReport(`${ym}-01`, `${ym}-${String(lastDay).padStart(2, '0')}`);
    seasonalityMonthly.push({
      month: ym,
      label: dt.toLocaleString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
      net_sales: roundMoney(mSales),
      gross_profit: roundMoney(mSales - mCogs),
      operating_profit: roundMoney(mPnl.net_operating_profit),
      orders: mOrders,
      retail_sales: roundMoney(mRetail),
      wholesale_sales: roundMoney(mWholesale),
    });
  }

  const allMonthsSorted = Array.from(allMonthMap.entries()).sort((a, b) => b[1] - a[1]);
  const peakMonth = allMonthsSorted[0] ? { label: allMonthsSorted[0][0], revenue: roundMoney(allMonthsSorted[0][1]) } : undefined;
  const slowestMonth = allMonthsSorted.length > 1 ? { label: allMonthsSorted[allMonthsSorted.length - 1][0], revenue: roundMoney(allMonthsSorted[allMonthsSorted.length - 1][1]) } : undefined;

  return {
    top_retail_products: topRetailProducts,
    top_brands: topBrands,
    top_customers: topCustomers,
    risk_customers: riskCustomers,
    top_suppliers: topSuppliers,
    seasonality_monthly: seasonalityMonthly,
    all_time_summary: {
      first_order_date: firstOrderDate,
      latest_order_date: latestOrderDate,
      total_revenue: roundMoney(allTimeRev),
      total_orders: allTimeOrders,
      retail_revenue: roundMoney(allTimeRetailRev),
      wholesale_revenue: roundMoney(allTimeWholesaleRev),
      total_gross_profit: roundMoney(allTimeRev - allTimeCogs),
      peak_month: peakMonth,
      slowest_month: slowestMonth,
    },
  };
}

// ----------------------------------------------------------------------------
// DRILL-DOWN ENGINE
// ----------------------------------------------------------------------------
export function computeOwnerDrill(metric: string, from?: string, to?: string): OwnerDrillResponse {
  const asOf = new Date().toISOString();
  const hasRange = Boolean(from && to);
  const fMs = from ? parseInputDateDhaka(from, false).getTime() : 0;
  const tMs = to ? parseInputDateDhaka(to, true).getTime() : Date.now() + 86400000;

  switch (metric) {
    case 'net_sales':
    case 'gross_profit':
    case 'total_orders': {
      const rows: OwnerDrillRow[] = [];
      let total = 0;
      for (const o of db.orders.values()) {
        if (o.status === 'cancelled') continue;
        if (hasRange && !isOrderRecognizedInWindow(o, fMs, tMs)) continue;
        const net = getOrderNetGoods(o);
        const cogs = getOrderCogs(o);
        const val = metric === 'gross_profit' ? net - cogs : net;
        total += val;
        rows.push({
          id: o.id,
          date: (o.transaction_date || o.created_at).slice(0, 10),
          reference: o.invoice_number || o.id,
          title: o.customer_name || 'Walk-in Customer',
          subtitle: `${o.channel === 'walk-in' ? 'Walk-in POS' : 'Messenger'} · ${o.sale_type || 'retail'}`,
          amount: roundMoney(val),
          status: o.status,
        });
      }
      return {
        metric,
        title: metric === 'gross_profit' ? 'Order Gross Profit Breakdown' : 'Recognized Sales Orders',
        total_value: roundMoney(total),
        currency: 'BDT',
        as_of: asOf,
        basis: 'period_flow',
        formula: metric === 'gross_profit' ? 'net goods sales − unit_cost_at_sale' : 'recognized goods sales − discounts',
        count: rows.length,
        columns: [
          { key: 'date', label: 'Date', align: 'left' },
          { key: 'reference', label: 'Invoice', align: 'left' },
          { key: 'title', label: 'Customer', align: 'left' },
          { key: 'subtitle', label: 'Channel & Segment', align: 'left' },
          { key: 'amount', label: metric === 'gross_profit' ? 'Gross Profit' : 'Net Goods', align: 'right' },
          { key: 'status', label: 'Status', align: 'center' },
        ],
        rows: rows.sort((a, b) => b.amount - a.amount),
      };
    }

    case 'expenses':
    case 'operating_profit':
    case 'net_profit': {
      const rows: OwnerDrillRow[] = [];
      let total = 0;
      for (const exp of db.expenses.values()) {
        if (exp.status === 'voided') continue;
        const ms = new Date(exp.date).getTime();
        if (hasRange && (ms < fMs || ms > tMs)) continue;
        const amt = Number(exp.amount || 0);
        total += amt;
        rows.push({
          id: exp.id,
          date: exp.date.slice(0, 10),
          reference: exp.expense_number || exp.id,
          title: exp.description || exp.category_name || 'Expense',
          subtitle: exp.category_name || exp.category || 'Operating Expense',
          amount: roundMoney(amt),
          status: exp.status || 'posted',
        });
      }
      for (const pay of db.payrollRecords.values()) {
        if (pay.status !== 'paid') continue;
        const ms = new Date(pay.payment_date || pay.created_at || '').getTime();
        if (hasRange && (ms < fMs || ms > tMs)) continue;
        const amt = Number(pay.net_payable || 0);
        total += amt;
        rows.push({
          id: pay.id,
          date: (pay.payment_date || pay.created_at || '').slice(0, 10),
          reference: pay.payslip_number || pay.id,
          title: `Salary: ${pay.employee_name}`,
          subtitle: `Payroll ${pay.payroll_month || ''}`,
          amount: roundMoney(amt),
          status: 'paid',
        });
      }
      return {
        metric,
        title: 'Operating Expenses & Payroll Ledger',
        total_value: roundMoney(total),
        currency: 'BDT',
        as_of: asOf,
        basis: 'period_flow',
        formula: 'approved expenses + paid payroll in period',
        count: rows.length,
        columns: [
          { key: 'date', label: 'Date', align: 'left' },
          { key: 'reference', label: 'Ref No', align: 'left' },
          { key: 'title', label: 'Description', align: 'left' },
          { key: 'subtitle', label: 'Category', align: 'left' },
          { key: 'amount', label: 'Amount', align: 'right' },
          { key: 'status', label: 'Status', align: 'center' },
        ],
        rows: rows.sort((a, b) => b.amount - a.amount),
      };
    }

    case 'customer_receivables':
    case 'receivables_total': {
      const rpSummary = db.getReceivePaySummary();
      const rows: OwnerDrillRow[] = [];
      let total = 0;
      for (const row of rpSummary.customers) {
        const due = row.outstanding_due || 0;
        if (due > 0) {
          total += due;
          const cust = db.customers.get(row.party_id);
          const limit = (cust as any)?.credit_limit ?? (cust?.customer_type === 'wholesale' ? 50000 : 0);
          rows.push({
            id: row.party_id,
            date: row.last_activity_date || cust?.created_at?.split('T')[0] || '—',
            reference: row.party_id,
            title: row.name,
            subtitle: row.phone || '—',
            amount: roundMoney(due),
            status: limit > 0 && due > limit ? 'Limit Breached' : 'Open Credit',
          });
        }
      }
      return {
        metric,
        title: 'Customer Accounts Receivable Ledger',
        total_value: roundMoney(total),
        currency: 'BDT',
        as_of: asOf,
        basis: 'point_in_time',
        formula: 'open credit customer invoices (excl. courier COD)',
        count: rows.length,
        columns: [
          { key: 'reference', label: 'Customer ID', align: 'left' },
          { key: 'title', label: 'Customer Name', align: 'left' },
          { key: 'subtitle', label: 'Phone', align: 'left' },
          { key: 'amount', label: 'Outstanding Due', align: 'right' },
          { key: 'status', label: 'Credit Status', align: 'center' },
        ],
        rows: rows.sort((a, b) => b.amount - a.amount),
      };
    }

    case 'courier_cod':
    case 'courier_cod_awaiting': {
      const rows: OwnerDrillRow[] = [];
      let totalNet = 0;
      for (const b of db.courierBookings.values()) {
        if (b.status === 'delivered' && !b.settlement_batch_id) {
          const cod = Number(b.cod_amount || 0);
          const deliveryFee = Number(b.actual_charge ?? b.estimated_charge ?? b.delivery_charge ?? 70);
          const codFee = Number(b.charge_breakdown?.cod_fee ?? roundMoney(cod * 0.01));
          const deductions = roundMoney(deliveryFee + codFee);
          const net = Math.max(0, cod - deductions);
          totalNet += net;
          rows.push({
            id: b.id,
            date: ((b as any).delivered_at || b.created_at || b.booked_at || '').split('T')[0],
            reference: b.consignment_no || b.booking_id || b.id,
            title: `Order ${b.order_id}`,
            subtitle: `COD: ৳${cod} · Fees: ৳${deductions}`,
            amount: roundMoney(net),
            status: 'Delivered (Unsettled)',
          });
        }
      }
      return {
        metric,
        title: 'Delivered Courier COD Awaiting Remittance',
        total_value: roundMoney(totalNet),
        currency: 'BDT',
        as_of: asOf,
        basis: 'point_in_time',
        formula: 'gross COD − expected delivery/COD deductions',
        count: rows.length,
        columns: [
          { key: 'date', label: 'Delivered Date', align: 'left' },
          { key: 'reference', label: 'Consignment / Tracking', align: 'left' },
          { key: 'title', label: 'Order ID', align: 'left' },
          { key: 'subtitle', label: 'Gross & Fees', align: 'left' },
          { key: 'amount', label: 'Net Expected Remittance', align: 'right' },
          { key: 'status', label: 'Status', align: 'center' },
        ],
        rows: rows.sort((a, b) => b.amount - a.amount),
      };
    }

    case 'supplier_payables':
    case 'payables_total': {
      const rpSummary = db.getReceivePaySummary();
      const rows: OwnerDrillRow[] = [];
      let total = 0;
      for (const row of rpSummary.suppliers) {
        const due = row.outstanding_due || 0;
        if (due > 0) {
          total += due;
          const supp = db.suppliers.get(row.party_id);
          rows.push({
            id: row.party_id,
            date: row.last_activity_date || '—',
            reference: row.party_id,
            title: row.name,
            subtitle: `Currency: ${supp?.currency || 'AED'} · Terms: ${supp?.payment_terms || 'Net 30'}`,
            amount: roundMoney(due),
            status: 'Approved Payable',
          });
        }
      }
      return {
        metric,
        title: 'Approved Supplier Payables Drill-down',
        total_value: roundMoney(total),
        currency: 'BDT',
        as_of: asOf,
        basis: 'point_in_time',
        formula: 'approved supplier bills + opening balance',
        count: rows.length,
        columns: [
          { key: 'reference', label: 'Supplier Code', align: 'left' },
          { key: 'title', label: 'Supplier Name', align: 'left' },
          { key: 'subtitle', label: 'Terms & Currency', align: 'left' },
          { key: 'amount', label: 'Payable Balance', align: 'right' },
          { key: 'status', label: 'Approval Status', align: 'center' },
        ],
        rows: rows.sort((a, b) => b.amount - a.amount),
      };
    }

    case 'inventory_cost':
    case 'inventory_at_cost': {
      const rows: OwnerDrillRow[] = [];
      let total = 0;
      for (const p of db.products.values()) {
        if (p.active !== false) {
          const s = db.getProductStockSummary(p.id);
          const val = roundMoney(s.on_hand * (p.avg_cost || 0));
          total += val;
          rows.push({
            id: p.id,
            date: 'Active',
            reference: p.sku,
            title: p.display_name || p.name,
            subtitle: `${s.on_hand} on hand (${s.available} avail) @ ৳${p.avg_cost || 0}`,
            amount: val,
            status: s.available === 0 ? 'Out of Stock' : s.available <= (p.low_stock_threshold || 5) ? 'Low Stock' : 'Healthy',
          });
        }
      }
      return {
        metric,
        title: 'Physical Inventory at Weighted Average Cost',
        total_value: roundMoney(total),
        currency: 'BDT',
        as_of: asOf,
        basis: 'point_in_time',
        formula: 'stock on hand × weighted average cost',
        count: rows.length,
        columns: [
          { key: 'reference', label: 'SKU', align: 'left' },
          { key: 'title', label: 'Perfume Name', align: 'left' },
          { key: 'subtitle', label: 'Stock & Unit Cost', align: 'left' },
          { key: 'amount', label: 'Value at Cost', align: 'right' },
          { key: 'status', label: 'Status', align: 'center' },
        ],
        rows: rows.sort((a, b) => b.amount - a.amount),
      };
    }

    case 'damaged_stock': {
      const rows: OwnerDrillRow[] = [];
      let total = 0;
      for (const d of db.getDamagedStock()) {
        const prod = db.products.get(d.product_id);
        const val = roundMoney((d.quantity || 0) * (prod?.avg_cost || 0));
        total += val;
        rows.push({
          id: d.id,
          date: (d.created_at || '').slice(0, 10),
          reference: prod?.sku || d.product_id,
          title: prod?.display_name || prod?.name || d.product_name || 'Perfume',
          subtitle: `${d.quantity} unit(s) · Source: ${d.source} · ${d.severity || 'total_loss'}`,
          amount: val,
          status: d.source,
        });
      }
      return {
        metric,
        title: 'Damaged & Written-Off Perfume Stock',
        total_value: roundMoney(total),
        currency: 'BDT',
        as_of: asOf,
        basis: 'point_in_time',
        formula: 'damaged units × unit cost',
        count: rows.length,
        columns: [
          { key: 'date', label: 'Reported', align: 'left' },
          { key: 'reference', label: 'SKU', align: 'left' },
          { key: 'title', label: 'Perfume', align: 'left' },
          { key: 'subtitle', label: 'Quantity & Source', align: 'left' },
          { key: 'amount', label: 'Est. Cost Loss', align: 'right' },
          { key: 'status', label: 'Source', align: 'center' },
        ],
        rows,
      };
    }

    case 'batches_expiry': {
      const rows: OwnerDrillRow[] = [];
      let total = 0;
      for (const b of db.getBatches()) {
        if ((b.quantity_remaining || 0) <= 0) continue;
        const prod = db.products.get(b.product_id);
        const val = roundMoney((b.quantity_remaining || 0) * (b.purchase_cost || prod?.avg_cost || 0));
        total += val;
        rows.push({
          id: b.id,
          date: b.expiry_date || b.best_before_date || b.received_at || '—',
          reference: b.batch_code,
          title: prod?.display_name || prod?.name || b.product_id,
          subtitle: `${b.quantity_remaining} remaining · Maturation: ${b.maturation_status || 'ready'}`,
          amount: val,
          status: b.maturation_status || 'active',
        });
      }
      return {
        metric,
        title: 'Active Perfume Batches & Expiry Register',
        total_value: roundMoney(total),
        currency: 'BDT',
        as_of: asOf,
        basis: 'point_in_time',
        formula: 'batch remaining qty × batch cost',
        count: rows.length,
        columns: [
          { key: 'date', label: 'Expiry / Received', align: 'left' },
          { key: 'reference', label: 'Batch Code', align: 'left' },
          { key: 'title', label: 'Perfume', align: 'left' },
          { key: 'subtitle', label: 'Units & Stage', align: 'left' },
          { key: 'amount', label: 'Batch Cost', align: 'right' },
          { key: 'status', label: 'Stage', align: 'center' },
        ],
        rows,
      };
    }

    default: {
      return {
        metric,
        title: `Metric Drill-down: ${metric}`,
        total_value: 0,
        currency: 'BDT',
        as_of: asOf,
        basis: 'balance',
        count: 0,
        columns: [
          { key: 'reference', label: 'Reference', align: 'left' },
          { key: 'title', label: 'Description', align: 'left' },
          { key: 'amount', label: 'Amount', align: 'right' },
        ],
        rows: [],
      };
    }
  }
}

export function getDashboardSettings(): DashboardSettings {
  return { ...currentSettings };
}

export function updateDashboardSettings(updates: Partial<DashboardSettings>): DashboardSettings {
  currentSettings = { ...currentSettings, ...updates };
  return { ...currentSettings };
}

export function resolveActionItem(
  actionId: string,
  action: 'approve' | 'snooze' | 'resolve' | 'hold',
  reason?: string,
  snoozeDays?: number
) {
  if (action === 'snooze') {
    const days = snoozeDays || 7;
    const snoozedUntil = new Date(Date.now() + days * 86400000).toISOString();
    actionItemOverrides.set(actionId, { status: 'snoozed', snoozed_until: snoozedUntil });
  } else {
    actionItemOverrides.set(actionId, { status: 'resolved' });
  }
  return { success: true, actionId, action, reason };
}
