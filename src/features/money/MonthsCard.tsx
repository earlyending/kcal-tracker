import { ChartColumn } from 'lucide-react';
import { niceTicks } from '../../lib/chart';
import { formatNum } from '../../lib/format';
import { formatMoney } from '../../lib/finance/money';
import { chartMonths, monthlyAverage, monthlyTotals } from '../../lib/finance/months';
import { parsePeriodParam, periodParam, periodTitle, type Period } from '../../lib/finance/period';
import type { FinTx } from '../../lib/finance/types';
import { cn } from '../../ui/cn';
import { Card } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import type { TxContext } from './TxList';

const PLOT_H = 140;
const SHORT = 'янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ');

/** Axis numbers stay short: «150» with «тыс. ₽» in the legend. */
function axisUnit(top: number): { divide: number; word: string } {
  if (top >= 2_000_000) return { divide: 1_000_000, word: 'млн ' };
  if (top >= 2000) return { divide: 1000, word: 'тыс. ' };
  return { divide: 1, word: '' };
}

/** Spending and earnings of up to 12 months side by side. A tap opens the month above. */
export function MonthsCard({
  txs,
  period,
  onChange,
  ctx,
  oldest,
  newest,
}: {
  txs: FinTx[];
  period: Period;
  onChange: (p: Period) => void;
  ctx: TxContext;
  oldest: string;
  newest: string;
}) {
  const months = chartMonths(period, oldest, newest);
  if (months.length < 2) return null;
  const rows = monthlyTotals(txs, months, ctx.currency, ctx.book);
  const max = Math.max(...rows.flatMap((r) => [r.spent, r.earned]));
  if (!(max > 0)) return null;
  const average = monthlyAverage(rows, oldest, newest);
  const ticks = niceTicks(0, max, 3);
  const top = ticks.at(-1) ?? max;
  const unit = axisUnit(top);
  const chosen = period.kind === 'month' ? periodParam(period) : undefined;
  const height = (v: number) => (v > 0 ? Math.max(2, (v / top) * PLOT_H) : 0);

  return (
    <Card>
      <div className="mb-3 flex items-center gap-3">
        <IconTile icon={ChartColumn} tone="emerald" size="sm" />
        <h2 className="font-semibold">По месяцам</h2>
      </div>
      {average && (
        <p className="mb-3 text-sm" data-testid="months-average">
          В среднем за месяц: траты{' '}
          <b className="tabular-nums">{formatMoney(average.spent, ctx.currency)}</b>, доходы{' '}
          <b className="tabular-nums">{formatMoney(average.earned, ctx.currency)}</b>
          <span className="text-muted"> · полных месяцев: {average.months}</span>
        </p>
      )}
      <div className="text-muted mb-2 flex flex-wrap items-center gap-x-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="bg-chart size-2 rounded-full" aria-hidden="true" />
          Траты
        </span>
        <span className="flex items-center gap-1.5">
          <span className="bg-income size-2 rounded-full" aria-hidden="true" />
          Доходы
        </span>
        <span className="ml-auto">
          {unit.word}
          {ctx.currency === 'USD' ? '$' : '₽'}
        </span>
      </div>
      <div className="relative" role="group" aria-label="Траты и доходы по месяцам">
        <div aria-hidden="true" className="absolute inset-x-0 top-2" style={{ height: PLOT_H }}>
          {ticks.map((t) => (
            <div
              key={t}
              className="absolute inset-x-0 flex translate-y-1/2 items-center gap-1.5"
              style={{ bottom: (t / top) * PLOT_H }}
            >
              <span className="text-muted w-7 text-right text-[11px] leading-none tabular-nums">
                {formatNum(t / unit.divide, 1)}
              </span>
              <span className="bg-border h-px flex-1" />
            </div>
          ))}
        </div>
        <div className="relative flex pt-2 pl-[34px]">
          {rows.map((r, i) => {
            const target = parsePeriodParam(r.month);
            if (!target) return null;
            const month = Number(r.month.slice(5));
            const on = r.month === chosen;
            return (
              <button
                key={r.month}
                type="button"
                aria-pressed={on}
                aria-label={`${periodTitle(target)}: траты ${formatMoney(r.spent, ctx.currency)}, доходы ${formatMoney(r.earned, ctx.currency)}`}
                onClick={() => onChange(target)}
                className="flex min-w-0 flex-1 flex-col items-center rounded-md"
              >
                <span
                  className={cn(
                    'flex w-full items-end justify-center gap-0.5 transition-opacity duration-150',
                    chosen && !on && 'opacity-50',
                  )}
                  style={{ height: PLOT_H }}
                >
                  <span
                    className="bg-chart w-[38%] max-w-4 rounded-t-[3px]"
                    style={{ height: height(r.spent) }}
                  />
                  <span
                    className="bg-income w-[38%] max-w-4 rounded-t-[3px]"
                    style={{ height: height(r.earned) }}
                  />
                </span>
                <span
                  className={cn(
                    'mt-1.5 text-[10px] leading-tight tracking-tight whitespace-nowrap',
                    on ? 'text-text font-semibold' : 'text-muted',
                  )}
                >
                  {SHORT[month - 1]}
                </span>
                <span className="text-muted h-3.5 text-[10px] leading-tight">
                  {i === 0 || month === 1 ? r.month.slice(0, 4) : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
