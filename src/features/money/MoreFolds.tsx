import {
  ArrowDownLeft,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { addDays } from '../../lib/date';
import { chartMonths, monthlyAverage, monthlyTotals, savingsRate } from '../../lib/finance/months';
import {
  parsePeriodParam,
  periodParam,
  periodRange,
  periodTitle,
  type Period,
} from '../../lib/finance/period';
import { categoryBreakdown, periodTotals, type PeriodTotals } from '../../lib/finance/summary';
import type { FinTx } from '../../lib/finance/types';
import { FULL_ROW } from '../../lib/segments';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { Fold, TrayText } from '../../ui/Fold';
import { Key, Segments } from '../../ui/Segments';
import { useToday } from '../../ui/useToday';
import { incomeLook } from './look';
import { Facts, RecordRow, TrayList } from './parts';
import type { TxContext } from './TxList';
import {
  mondayOf,
  moneyText,
  monthsText,
  operations,
  periodName,
  shortDate,
  weekText,
} from './words';

/** «Заработано ⌄»: what is left of the income and where it came from. */
export function IncomeFold({
  txs,
  totals,
  period,
  ctx,
}: {
  txs: FinTx[];
  totals: PeriodTotals;
  period: Period;
  ctx: TxContext;
}) {
  const { from, to } = periodRange(period);
  const { rows } = categoryBreakdown(txs, 'income', ctx.currency, ctx.book, from, to);
  const rate = savingsRate(totals.spent, totals.earned);
  const money = (v: number) => moneyText(v, ctx.currency);
  return (
    <Fold
      icon={ArrowDownLeft}
      tint="ok"
      title="Заработано"
      answer={<span data-testid="money-earned">{money(totals.earned)}</span>}
    >
      {rows.length === 0 ? (
        <TrayText>За этот период поступлений нет</TrayText>
      ) : (
        <>
          {rate !== undefined && (
            <TrayText>
              <span data-testid="money-savings">
                {rate >= 0
                  ? `Не потрачено ${money(totals.net)}, это ${Math.round(rate)}\u00a0% дохода`
                  : `Потрачено на ${money(-totals.net)} больше, чем заработано: ${Math.round(100 - rate)}\u00a0% дохода`}
              </span>
            </TrayText>
          )}
          <TrayList>
            {rows.map((r) => (
              <li key={r.category}>
                <RecordRow
                  {...incomeLook(r.category)}
                  title={r.category}
                  note={`${operations(r.count)}, ${Math.round(r.share * 100)}\u00a0%`}
                  sum={money(r.total)}
                  to={`/money/ops?cat=${encodeURIComponent(r.category)}&p=${periodParam(period)}&kind=income`}
                  inTray
                />
              </li>
            ))}
          </TrayList>
        </>
      )}
    </Fold>
  );
}

/** Categories of groceries and cafés, whatever Claude called them exactly */
const SHOPS_AND_CAFES = /^(продукты|кафе|рестор|доставка еды|еда)/i;

/** «Эта неделя ⌄»: money of one week from Monday, next to the week before. */
export function WeekFold({
  txs,
  ctx,
  oldest,
  newest,
}: {
  txs: FinTx[];
  ctx: TxContext;
  oldest?: string;
  newest?: string;
}) {
  const today = useToday();
  const [back, setBack] = useState(0);
  const thisMonday = mondayOf(today);
  const from = addDays(thisMonday, -7 * back);
  const to = addDays(from, 6);
  const totalsOf = (a: string, b: string) => periodTotals(txs, ctx.currency, ctx.book, a, b);
  const now = totalsOf(thisMonday, addDays(thisMonday, 6));
  const totals = totalsOf(from, to);
  const food = categoryBreakdown(txs, 'spending', ctx.currency, ctx.book, from, to)
    .rows.filter((c) => SHOPS_AND_CAFES.test(c.category))
    .reduce((s, c) => s + c.total, 0);
  // comparing makes sense only when the statements cover both weeks to the end
  const comparable =
    oldest !== undefined && newest !== undefined && oldest <= addDays(from, -7) && newest >= to;
  const before = comparable ? totalsOf(addDays(from, -7), addDays(to, -7)).spent : undefined;
  const money = (v: number) => moneyText(v, ctx.currency);
  // no statement of these days yet: that is not «0 ₽»
  const unknown = now.counted === 0 && (newest === undefined || newest < thisMonday);
  return (
    <Fold
      icon={CalendarDays}
      title="Эта неделя"
      {...(unknown ? { hint: 'данных нет' } : { answer: money(now.spent) })}
    >
      <div className="-mx-3.5 -mt-2 flex items-center justify-between" data-testid="money-week">
        <Button
          variant="ghost"
          size="icon"
          className="text-muted"
          aria-label="Предыдущая неделя"
          disabled={oldest === undefined || oldest >= from}
          onClick={() => setBack(back + 1)}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </Button>
        <span className="text-body font-medium" aria-live="polite">
          {weekText(from, to, today)}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted"
          aria-label="Следующая неделя"
          disabled={back === 0}
          onClick={() => setBack(back - 1)}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </Button>
      </div>
      {totals.counted === 0 ? (
        <TrayText>
          Операций нет
          {newest && newest < from && `: данные загружены по ${shortDate(newest, today)}`}
        </TrayText>
      ) : (
        <Facts
          rows={[
            ['Потрачено', money(totals.spent)],
            food > 0 && ['Продукты и кафе', money(food)],
            before !== undefined && ['Неделей раньше', money(before)],
            newest !== undefined && newest < to && ['Данные', `по ${shortDate(newest, today)}`],
            totals.unconverted > 0 && ['Без курса, не посчитано', totals.unconverted],
          ]}
        />
      )}
    </Fold>
  );
}

/** One month: as long as what came in, spent first, then what stayed. Spent more than came in: a gap and red. */
function MonthRow({
  name,
  spent,
  earned,
  top,
  ctx,
  current,
  onClick,
  label,
}: {
  name: ReactNode;
  spent: number;
  earned: number;
  /** The biggest sum of all months: the full row */
  top: number;
  ctx: TxContext;
  current?: boolean;
  onClick?: () => void;
  label?: string;
}) {
  const over = earned > 0 && spent > earned;
  const content = (
    <>
      <span className={cn('text-body font-medium', current && 'font-semibold')}>{name}</span>
      <span className="text-muted text-sm whitespace-nowrap">
        <b className="text-text narrow:text-body text-base font-semibold">
          {earned > 0
            ? moneyText(spent, ctx.currency).replace(/\u00a0[₽$]$/, '')
            : moneyText(spent, ctx.currency)}
        </b>
        {earned > 0 && ` из ${moneyText(earned, ctx.currency)}`}
      </span>
      <Segments
        size="list"
        bare
        className="col-span-2 mt-[7px]"
        parts={
          over || earned <= 0
            ? [{ tint: 'spent', value: spent }]
            : [
                { tint: 'spent', value: spent },
                { tint: 'ok', value: earned - Math.max(0, spent) },
              ]
        }
        {...(over
          ? {
              goal: earned,
              length: Math.max(1, Math.round((spent / top) * FULL_ROW)),
              padTo: FULL_ROW,
            }
          : { goal: top })}
      />
    </>
  );
  const className =
    'grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 px-3.5 pt-[5px] pb-[13px] text-left narrow:gap-x-2';
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={current}
      aria-label={label}
      className={cn(className, 'active:bg-raised transition-colors duration-150')}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

/** «По месяцам ⌄»: up to 12 months under each other. A press opens the month above. */
export function MonthsFold({
  txs,
  period,
  onChange,
  ctx,
  oldest,
  newest,
  covered = newest,
}: {
  txs: FinTx[];
  period: Period;
  onChange: (p: Period) => void;
  ctx: TxContext;
  oldest: string;
  newest: string;
  /** The last day in the statements; `newest` may be a purchase written by hand later */
  covered?: string;
}) {
  const today = useToday();
  const months = chartMonths(period, oldest, newest);
  if (months.length < 2) return null;
  const rows = monthlyTotals(txs, months, ctx.currency, ctx.book);
  const top = Math.max(...rows.flatMap((r) => [r.spent, r.earned]));
  if (!(top > 0)) return null;
  const average = monthlyAverage(rows, oldest, covered);
  const money = (v: number) => moneyText(v, ctx.currency);
  const chosen = period.kind === 'month' ? periodParam(period) : undefined;
  return (
    <Fold
      icon={ChartNoAxesColumn}
      title="По месяцам"
      {...(average ? { hint: 'в среднем', answer: money(average.spent) } : {})}
    >
      <div role="group" aria-label="Траты и доходы по месяцам" className="-mx-3.5 pb-1">
        {[...rows].reverse().map((r) => {
          const target = parsePeriodParam(r.month);
          if (!target) return null;
          return (
            <MonthRow
              key={r.month}
              name={periodName(target, today)}
              spent={r.spent}
              earned={r.earned}
              top={top}
              ctx={ctx}
              current={r.month === chosen}
              onClick={() => onChange(target)}
              label={`${periodTitle(target)}: потрачено ${money(r.spent)}, заработано ${money(r.earned)}. Открыть этот месяц`}
            />
          );
        })}
        {average && (
          <div data-testid="months-average">
            <MonthRow
              name={
                <>
                  В среднем
                  <span className="narrow:hidden"> за {monthsText(average.months)}</span>
                </>
              }
              spent={average.spent}
              earned={average.earned}
              top={top}
              ctx={ctx}
            />
          </div>
        )}
      </div>
      <p className="border-border text-muted -mx-3.5 -mb-3 flex flex-wrap gap-x-[18px] gap-y-1 border-t px-3.5 py-[11px] text-sm">
        <span className="flex items-center gap-[7px]">
          <Key tint="spent" />
          Потрачено
        </span>
        <span className="flex items-center gap-[7px]">
          <Key tint="ok" />
          Не потрачено
        </span>
      </p>
    </Fold>
  );
}
