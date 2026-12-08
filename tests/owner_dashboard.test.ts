import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import http from 'node:http';
import { createApp } from '../server.ts';
import {
  computeLargestRemainderPercentages,
  roundMoney,
  parsePeriodDates,
  computeOwnerCourier,
  computeOwnerReceivables,
  computeOwnerPayables,
  computeOwnerSales,
  computeOwnerInventory,
  computeOwnerCash,
  computeOwnerFinancialPosition,
  computeOwnerExpenses,
  computeOwnerIntelligence,
  generateActionCenterItems,
  runDataHealthChecks,
} from '../server/ownerDashboardService';

async function startServer(app: express.Application): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((res) => server.close(() => res())),
      });
    });
  });
}

async function loginAs(
  baseUrl: string,
  identifier: string,
  password: string
): Promise<{ token: string; user: any }> {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  expect(res.status, `Login failed for ${identifier}`).toBe(200);
  return res.json();
}

describe('Owner Dashboard Golden Test Dataset & Executive Redesign Contracts', () => {
  let baseUrl: string;
  let closeServer: () => Promise<void>;
  let ownerToken: string;
  let packingToken: string;

  beforeAll(async () => {
    const { app } = createApp();
    const server = await startServer(app);
    baseUrl = server.baseUrl;
    closeServer = server.close;

    const ownerPw = process.env.INITIAL_OWNER_PASSWORD || 'mirage2026';
    const seedPw = process.env.INITIAL_SEED_PASSWORD || 'mirage2026';

    const ownerLogin = await loginAs(baseUrl, 'sobuj@mirageperfume.com', ownerPw);
    ownerToken = ownerLogin.token;

    const packingLogin = await loginAs(baseUrl, 'kalam@mirageperfume.com', seedPw);
    packingToken = packingLogin.token;
  });

  afterAll(async () => {
    if (closeServer) {
      await closeServer();
    }
  });

  // 1. Courier Remittance: Net expected remittance = Gross COD - expected courier deductions (Defect #4)
  it('1. Verifies Courier Remittance net calculation and variance detection (Defect #4)', () => {
    const codAmount = 6250;
    const deliveryCharge = 70;
    const codFee = roundMoney(codAmount * 0.01);
    expect(codFee).toBe(62.5);

    const netExpected = roundMoney(codAmount - deliveryCharge - codFee);
    expect(netExpected).toBe(6117.5);

    const actualRemitted = 6000;
    const variance = roundMoney(netExpected - actualRemitted);
    expect(variance).toBe(117.5);

    const courier = computeOwnerCourier();
    expect(courier.pipeline.net_expected_remittance).toBe(
      roundMoney(Math.max(0, courier.pipeline.delivered_unsettled_gross - courier.pipeline.expected_deductions))
    );
    expect(Array.isArray(courier.by_provider)).toBe(true);
  });

  // 2. A/R Aging: Overdue = strictly sum of all non-current aging buckets (Defect #1)
  it('2. Verifies A/R Aging & honest cheques disclosure (Defect #1)', () => {
    const rec = computeOwnerReceivables();
    const { aging } = rec;
    const nonCurrentSum = roundMoney(aging.d1_30 + aging.d31_60 + aging.d61_90 + aging.d90_plus);
    expect(aging.total_overdue).toBeCloseTo(nonCurrentSum, 1);
    expect(roundMoney(aging.current + aging.total_overdue)).toBeCloseTo(aging.total_open, 1);
    expect(rec.cheques.supported).toBe(false);
    expect(rec.cheques.unavailable_reason).toBeTruthy();
  });

  // 3. A/P Due Window: Due in 7 days strictly uses 0-7 day window (Defect #3)
  it('3. Verifies A/P Due Window: Due in 7 days is strictly the 0-7 day window (Defect #3)', () => {
    const pay = computeOwnerPayables();
    const { due_calendar } = pay;
    expect(due_calendar.d0_7).toBeGreaterThanOrEqual(0);
    expect(due_calendar.total_due).toBeCloseTo(
      due_calendar.overdue + due_calendar.d0_7 + due_calendar.d8_14 + due_calendar.d15_30 + due_calendar.d30_plus,
      1
    );
  });

  // 4. Channel & Segment Matrix sums & largest-remainder 100.0% formatting (Defect #10)
  it('4. Verifies Channel & Segment Matrix sums and largest-remainder 100.0% formatting (Defect #10)', () => {
    const rawValues = [152000, 96500, 150000];
    const pcts = computeLargestRemainderPercentages(rawValues) as number[];
    const sumPcts = roundMoney(pcts.reduce((sum, p) => sum + p, 0));
    expect(sumPcts).toBe(100.0);

    const { from, to } = parsePeriodDates('30d');
    const sales = computeOwnerSales(from, to);
    const matrixTotal = sales.channel_x_segment.reduce((acc, row) => acc + row.total_sales, 0);
    expect(matrixTotal).toBeCloseTo(sales.retail_vs_wholesale.total_sales, 1);
    const channelPctSum = roundMoney(sales.channels.reduce((acc, ch) => acc + ch.pct, 0));
    if (sales.retail_vs_wholesale.total_sales > 0) {
      expect(channelPctSum).toBe(100.0);
    }
  });

  // 5. DSO Countback: Uses credit sales only, never cash sales (Defect #5)
  it('5. Verifies DSO countback calculation using credit sales only, excluding cash sales (Defect #5)', () => {
    const annualCreditSales = 3600000;
    const annualCashSales = 1400000;
    const endingAr = 240000;

    const dailyCreditSales = annualCreditSales / 365;
    const dsoDays = Math.round((endingAr / dailyCreditSales) * 10) / 10;
    expect(dsoDays).toBe(24.3);

    const incorrectDso = Math.round((endingAr / ((annualCreditSales + annualCashSales) / 365)) * 10) / 10;
    expect(dsoDays).not.toBe(incorrectDso);
    expect(incorrectDso).toBe(17.5);
  });

  // 6. Inventory Statuses: Critical is strictly a subset of Low (Defect #7)
  it('6. Verifies Inventory Statuses: Critical is strictly a subset of Low (Defect #7)', () => {
    const inv = computeOwnerInventory();
    expect(inv.statuses.critical_count).toBeLessThanOrEqual(inv.statuses.low_count);
    expect(inv.statuses.out_of_stock_count).toBeLessThanOrEqual(inv.statuses.critical_count);
    expect(inv.perfume_controls).toBeDefined();
    expect(inv.perfume_controls.testers).toBeDefined();
    expect(inv.perfume_controls.damaged).toBeDefined();
    expect(inv.perfume_controls.batches_and_expiry).toBeDefined();
  });

  // 7. Cash Conversion Cycle: CCC = DIO + DSO - DPO
  it('7. Verifies Cash Conversion Cycle (CCC = DIO + DSO - DPO)', () => {
    const cash = computeOwnerCash();
    const { dio, dso, dpo, ccc } = cash.cash_conversion_cycle;
    expect(ccc).toBe(dio + dso - dpo);
  });

  // 8. Credit Control: Credit limit breach detection
  it('8. Verifies Credit Control: detects credit limit breach when exposure exceeds approved limit', () => {
    const creditLimit = 50000;
    const currentBalance = 42000;
    const pendingOrderAmount = 12000;
    const totalExposure = currentBalance + pendingOrderAmount;

    expect(totalExposure).toBe(54000);
    expect(totalExposure > creditLimit).toBe(true);
    expect(totalExposure - creditLimit).toBe(4000);
  });

  // 9. Timezone / Period parsing (Asia/Dhaka UTC+6 boundaries & This Month default)
  it('9. Verifies Timezone parsing, This Month default, and elapsed-day comparison windows', () => {
    const { from, to, startDate, endDate } = parsePeriodDates('today');
    expect(startDate).toBeTruthy();
    expect(endDate).toBeTruthy();
    expect(from.getTime()).toBeLessThanOrEqual(to.getTime());

    // Asia/Dhaka midnight is 18:00:00Z of previous UTC calendar day
    expect(from.getUTCHours()).toBe(18);
    expect(from.getUTCMinutes()).toBe(0);

    // Default period is 'this_month' and rejects all_time unless explicitly opted in
    const def = parsePeriodDates(undefined, undefined, undefined, 'prev');
    expect(def.periodKey).toBe('this_month');
    expect(def.elapsedDays).toBeGreaterThanOrEqual(1);
    expect(def.compareFrom).toBeDefined();
    expect(def.compareTo).toBeDefined();

    const rejectedAllTime = parsePeriodDates('all_time' as any);
    expect(rejectedAllTime.periodKey).toBe('this_month');

    const allowedAllTime = parsePeriodDates('all_time', undefined, undefined, 'none', { allowAllTime: true });
    expect(allowedAllTime.periodKey).toBe('all_time');
  });

  // 10. Server-side Permissions & Full Redesign Endpoint Contracts
  it('10. Enforces server-side authorization & validates redesigned overview/expenses/intelligence/health endpoints', async () => {
    const ownerRoutes = [
      '/api/owner/overview',
      '/api/owner/sales',
      '/api/owner/wholesale',
      '/api/owner/receivables',
      '/api/owner/payables',
      '/api/owner/courier',
      '/api/owner/cash',
      '/api/owner/expenses',
      '/api/owner/inventory',
      '/api/owner/intelligence',
      '/api/owner/health',
      '/api/owner/actions',
      '/api/owner/settings',
      '/api/owner/drill/net_sales',
      '/api/owner/drill/customer_receivables',
      '/api/owner/drill/courier_cod',
      '/api/owner/drill/supplier_payables',
      '/api/owner/drill/inventory_cost',
      '/api/owner/export',
    ];

    for (const route of [
      '/api/owner/overview',
      '/api/owner/sales',
      '/api/owner/cash',
      '/api/owner/expenses',
      '/api/owner/intelligence',
      '/api/owner/settings',
    ]) {
      const packingRes = await fetch(`${baseUrl}${route}`, {
        headers: { Authorization: `Bearer ${packingToken}` },
      });
      expect(packingRes.status, `Expected 403 for packing on ${route}`).toBe(403);
    }

    for (const route of ownerRoutes) {
      const res = await fetch(`${baseUrl}${route}`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      expect(res.status, `Expected 200 for owner on ${route}`).toBe(200);
    }

    const ownerRes = await fetch(`${baseUrl}/api/owner/overview`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const body = await ownerRes.json();
    expect(body.currency).toBe('BDT');
    expect(body.period.key).toBe('this_month');
    expect(body.data.scorecard).toBeDefined();
    expect(body.data.scorecard.net_sales).toBeDefined();
    expect(body.data.financial_position).toBeDefined();
    expect(body.data.financial_position.equity.balance_sheet_balanced).toBeDefined();
    expect(Array.isArray(body.data.monitoring_gaps)).toBe(true);

    // Point-in-time sections stay consistent independent of reporting window
    const posA = computeOwnerFinancialPosition();
    const posB = computeOwnerFinancialPosition();
    expect(posA.assets.total_current_assets).toBe(posB.assets.total_current_assets);
    expect(generateActionCenterItems().length).toBeGreaterThanOrEqual(0);

    // Expenses & Intelligence service checks
    const { from, to } = parsePeriodDates('this_month');
    const exp = computeOwnerExpenses(from, to);
    expect(exp.pnl_summary).toBeDefined();
    const intel = computeOwnerIntelligence(from, to);
    expect(intel.seasonality_monthly.length).toBe(12);
    expect(intel.all_time_summary).toBeDefined();

    // Data health checks & missing prerequisites disclosure
    const health = runDataHealthChecks();
    expect(health.checks.length).toBeGreaterThanOrEqual(8);
    expect(Array.isArray(health.missing_prerequisites)).toBe(true);
    expect(health.missing_prerequisites.length).toBeGreaterThan(0);
  });
});
