import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  BarChart3,
  ShoppingBag,
  Receipt,
  PieChart,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { OwnerScorecard } from '../../types';
import { formatTaka, formatPct, formatDeltaPct, t } from './dashboardUtils';

interface OwnerScorecardGridProps {
  scorecard?: OwnerScorecard;
  loading?: boolean;
  onDrill: (metric: string) => void;
  periodLabel?: string;
  compareLabel?: string;
  isBn?: boolean;
}

export const OwnerScorecardGrid: React.FC<OwnerScorecardGridProps> = ({
  scorecard,
  loading,
  onDrill,
  periodLabel = 'Selected Period',
  compareLabel,
  isBn = false,
}) => {
  if (loading || !scorecard) {
    return (
      <section id="section-scorecard" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-28 bg-[var(--surface)] border border-[var(--border)] rounded-xl animate-pulse"
            />
          ))}
        </div>
      </section>
    );
  }

  const renderDelta = (changePct: number | null) => {
    const { text, tone } = formatDeltaPct(changePct, isBn);
    if (tone === 'flat') {
      return <span className="text-[11px] font-medium text-[var(--text-secondary)]">{text}</span>;
    }
    const cls =
      tone === 'up' ? 'text-[var(--status-green)]' : 'text-[var(--status-red)]';
    return (
      <span className={`inline-flex items-center gap-0.5 text-[11.5px] font-bold font-num ${cls}`}>
        {tone === 'up' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        {text}
      </span>
    );
  };

  const flowCards = [
    {
      metric: 'net_sales',
      title: t('Net sales', isBn),
      value: formatTaka(scorecard.net_sales.value, isBn),
      delta: scorecard.net_sales.change_pct,
      sub: !scorecard.net_sales.reconciled
        ? `GL Rev: ${formatTaka(scorecard.net_sales.pnl_net_revenue, isBn)}`
        : `${periodLabel} goods net`,
      warn: !scorecard.net_sales.reconciled,
      icon: DollarSign,
    },
    {
      metric: 'gross_profit',
      title: t('Gross profit', isBn),
      value: formatTaka(scorecard.gross_profit.value, isBn),
      delta: scorecard.gross_profit.change_pct,
      sub: `Margin ${formatPct(scorecard.gross_profit.margin_pct, isBn)} · COGS ${formatTaka(scorecard.gross_profit.cogs, isBn)}`,
      warn: false,
      icon: BarChart3,
    },
    {
      metric: 'operating_profit',
      title: t('Operating profit', isBn),
      value: formatTaka(scorecard.operating_profit.value, isBn),
      delta: scorecard.operating_profit.change_pct,
      sub: `OpEx ${formatTaka(scorecard.operating_profit.operating_expenses, isBn)} · ${formatPct(scorecard.operating_profit.margin_pct, isBn)}`,
      warn: !scorecard.operating_profit.complete,
      icon: TrendingUp,
    },
    {
      metric: 'net_profit',
      title: t('Net profit', isBn),
      value: formatTaka(scorecard.net_profit.value, isBn),
      delta: scorecard.net_profit.change_pct,
      sub: `Margin ${formatPct(scorecard.net_profit.margin_pct, isBn)} (pre-tax)`,
      warn: false,
      icon: PieChart,
    },
    {
      metric: 'total_orders',
      title: t('Total orders', isBn),
      value: String(scorecard.total_orders.value),
      delta: scorecard.total_orders.change_pct,
      sub: `Retail ${scorecard.total_orders.retail_orders} · Wholesale ${scorecard.total_orders.wholesale_orders}`,
      warn: false,
      icon: ShoppingBag,
    },
    {
      metric: 'average_order_value',
      title: t('Average order value', isBn),
      value: formatTaka(scorecard.average_order_value.value, isBn),
      delta: scorecard.average_order_value.change_pct,
      sub: `Retail ${formatTaka(scorecard.average_order_value.retail_aov, isBn)} · W/S ${formatTaka(scorecard.average_order_value.wholesale_aov, isBn)}`,
      warn: false,
      icon: Receipt,
    },
  ];

  return (
    <section id="section-scorecard" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-[14px] font-bold text-[var(--text)]">
            {t('Executive Financial Performance', isBn)}
          </h2>
          <p className="text-[11.5px] text-[var(--text-secondary)]">
            Period flow metrics for <strong className="text-[var(--text)]">{periodLabel}</strong>
            {compareLabel ? ` · Compared vs ${compareLabel}` : ''} — click any KPI for source transactions
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {flowCards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.metric}
              type="button"
              onClick={() => onDrill(c.metric)}
              className="text-left bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                  {c.title}
                </span>
                <Icon className="w-4 h-4 text-[var(--accent)] shrink-0" />
              </div>

              <div>
                <div className="text-[20px] sm:text-[21px] font-bold tracking-tight text-[var(--text)] font-num leading-tight">
                  {c.value}
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  {renderDelta(c.delta)}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-1 text-[11px] text-[var(--text-secondary)] font-num">
                <span className="truncate flex items-center gap-1">
                  {c.warn && <AlertCircle className="w-3 h-3 text-[var(--status-amber)] shrink-0" />}
                  {c.sub}
                </span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
