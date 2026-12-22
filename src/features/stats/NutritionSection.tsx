import { useLiveQuery } from 'dexie-react-hooks';
import { buttonVariants } from '../../ui/buttonVariants';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { addDays, formatShortDate, parseLocalDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { formatNum } from '../../lib/format';
import {
  KCAL_PER_KG,
  OVER_SHARE,
  UNDER_SHARE,
  monthDates,
  periodStats,
  shiftMonth,
  totalsByDate,
  weekDates,
  type DayStat,
  type DayStatus,
} from '../../lib/nutrition/stats';
import { Card, Segmented } from '../../ui/controls';
import { diaryQuery } from '../diary/diaryParams';
import { KcalChart } from './KcalChart';
import { activityBetween } from '../../lib/db/activityRepo';
import { dayActivity } from '../../lib/health/activity';
import { computeNorms } from '../../lib/nutrition/norms';
import type { Profile } from '../../lib/nutrition/types';

type Mode = 'week' | 'month';
const MODES: { value: Mode; title: string }[] = [
  { value: 'week', title: 'Неделя' },
  { value: 'month', title: 'Месяц' },
];

const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTHS = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

/** Validated for the dark surface (dataviz validator): blue / teal / red, plus a glyph each. */
const STATUS_STYLE: Record<
  Exclude<DayStatus, 'none'>,
  { color: string; glyph: string; title: string }
> = {
  ok: { color: '#00a888', glyph: '✓', title: 'в норме' },
  under: { color: '#338ced', glyph: '↓', title: 'недобор' },
  over: { color: '#eb6263', glyph: '↑', title: 'перебор' },
};

const signedKcal = (v: number) =>
  `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatNum(Math.abs(Math.round(v)), 0)}`;

function periodTitle(mode: Mode, dates: string[]): string {
  const first = dates[0] ?? '';
  const last = dates[dates.length - 1] ?? '';
  const p = parseLocalDate(first);
  if (!p) return '';
  if (mode === 'month') return `${MONTHS[p.m - 1] ?? ''} ${p.y}`;
  return `${formatShortDate(first)} – ${formatShortDate(last)}`;
}

function MacroStat({ dot, label, value }: { dot: string; label: string; value: number }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5">
      <span className={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />
      <span className="text-muted">{label}</span>
      <span className="font-medium tabular-nums">{formatNum(value, 0)} г</span>
    </span>
  );
}

export function NutritionSection({
  target,
  today,
  profile,
  weightKg,
}: {
  /** The profile norm (no activity): the target of days without Apple Watch data */
  target: number;
  today: string;
  profile: Profile;
  weightKg: number | undefined;
}) {
  const [mode, setMode] = useState<Mode>('week');
  // undefined = the current week or month, also after a night with the app left open
  const [chosenAnchor, setAnchor] = useState<string>();
  const anchor = chosenAnchor ?? today;
  const dates = mode === 'week' ? weekDates(anchor) : monthDates(anchor);
  const first = dates[0] as string;
  const last = dates[dates.length - 1] as string;
  const entries = useLiveQuery(
    () => db.log.where('date').between(first, last, true, true).toArray(),
    [first, last],
  );
  const activity = useLiveQuery(() => activityBetween(db, first, last), [first, last]);
  // §13: a day with Apple Watch activity has its own norm
  const targets = new Map<string, number>();
  for (const a of activity ?? []) {
    const act = dayActivity(profile, a);
    const r = act ? computeNorms(profile, weightKg, today, act) : undefined;
    if (r?.ok) targets.set(a.date, r.norms.values.kcal);
  }
  const targetFor = (date: string) => targets.get(date) ?? target;
  const stats =
    entries && activity ? periodStats(dates, totalsByDate(entries), targetFor, today) : undefined;
  // the number shown as «из … ккал» and the chart line: average target of the filled days
  const filledDates = stats?.days.filter((d) => d.kcal !== undefined).map((d) => d.date) ?? [];
  const shownTarget =
    filledDates.length > 0
      ? filledDates.reduce((sum, d) => sum + targetFor(d), 0) / filledDates.length
      : target;
  const variableTarget = filledDates.some((d) => targetFor(d) !== target);
  const move = (dir: -1 | 1) =>
    setAnchor(mode === 'week' ? addDays(anchor, 7 * dir) : shiftMonth(anchor, dir));
  const nextDisabled = addDays(last, 1) > today;
  const dayTitle = (d: DayStat) => {
    const p = parseLocalDate(d.date);
    const dow = p ? (new Date(p.y, p.m - 1, p.d).getDay() + 6) % 7 : 0;
    return `${WEEKDAYS_SHORT[dow] ?? ''}, ${formatShortDate(d.date)}`;
  };

  return (
    <>
      <div className="mb-3">
        <Segmented
          size="sm"
          label="Период"
          value={mode}
          options={MODES}
          onChange={(m) => {
            setMode(m);
            setAnchor(undefined);
          }}
        />
      </div>
      <div className="mb-3 flex items-center">
        <button
          type="button"
          aria-label="Предыдущий период"
          onClick={() => move(-1)}
          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <h2 className="flex-1 text-center font-semibold" data-testid="period-title">
          {periodTitle(mode, dates)}
        </h2>
        <button
          type="button"
          aria-label="Следующий период"
          onClick={() => move(1)}
          disabled={nextDisabled}
          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>

      {stats && (
        <>
          <Card className="">
            <div className="flex items-baseline">
              <h3 className="text-muted flex-1 text-sm font-medium">В среднем за день</h3>
              <span className="text-muted text-xs" data-testid="filled-days">
                заполнено {stats.filledDays} из {stats.elapsedDays} дн.
              </span>
            </div>
            {stats.avg ? (
              <>
                <p className="mt-1" data-testid="avg-kcal">
                  <span className="text-4xl font-bold tracking-tight">
                    {formatNum(stats.avg.kcal, 0)}
                  </span>
                  <span className="text-muted">
                    {' '}
                    из {variableTarget ? '≈ ' : ''}
                    {formatNum(shownTarget, 0)} ккал
                  </span>
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2 text-sm">
                  <MacroStat dot="bg-protein" label="Б" value={stats.avg.protein} />
                  <MacroStat dot="bg-fat" label="Ж" value={stats.avg.fat} />
                  <MacroStat dot="bg-carbs" label="У" value={stats.avg.carbs} />
                </div>
                <p className="mt-3 border-t border-border pt-3 text-sm" data-testid="balance">
                  Баланс:{' '}
                  <span className="font-semibold">{signedKcal(stats.balanceKcal)} ккал</span>
                  <span className="text-muted">
                    {' '}
                    ≈ {stats.balanceKg > 0 ? '+' : stats.balanceKg < 0 ? '−' : ''}
                    {formatNum(Math.abs(stats.balanceKg), 2)} кг
                  </span>
                </p>
                <p className="text-muted text-xs">
                  Сумма «съедено − цель» по заполненным дням. Минус — съели меньше цели (
                  {formatNum(KCAL_PER_KG, 0)} ккал ≈ 1 кг).
                </p>
              </>
            ) : (
              <p className="text-muted mt-2 text-sm">За этот период записей нет.</p>
            )}
          </Card>

          <Card>
            <KcalChart
              days={stats.days}
              target={Math.round(shownTarget)}
              dayTitle={dayTitle}
              xLabel={(d, i) => {
                if (mode === 'week') return WEEKDAYS_SHORT[i] ?? '';
                const day = Number(d.date.slice(8));
                return day === 1 || day % 7 === 1 ? String(day) : '';
              }}
            />
          </Card>

          {mode === 'month' && <MonthCalendar days={stats.days} today={today} />}

          <Card>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" data-testid="status-counts">
              {(['ok', 'under', 'over'] as const).map((s) => (
                <li key={s} className="flex items-center gap-1">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-5 items-center justify-center rounded text-xs text-[#0b1120]"
                    style={{ background: STATUS_STYLE[s].color }}
                  >
                    {STATUS_STYLE[s].glyph}
                  </span>
                  {STATUS_STYLE[s].title}: {stats.counts[s]}
                </li>
              ))}
              <li className="flex items-center gap-1">
                <span aria-hidden="true" className="bg-surface-2 inline-block size-5 rounded" />
                без записей: {stats.counts.none}
              </li>
            </ul>
            <p className="text-muted mt-2 text-xs">
              В норме — от {formatNum(UNDER_SHARE * 100, 0)} до {formatNum(OVER_SHARE * 100, 0)} %
              цели.{' '}
              {profile.watch?.enabled
                ? 'Цель дня с данными Apple Watch — норма с его активностью, остальных дней — текущая норма.'
                : 'Цель для всех дней — текущая норма.'}
            </p>
          </Card>
        </>
      )}
    </>
  );
}

function MonthCalendar({ days, today }: { days: DayStat[]; today: string }) {
  const firstDate = days[0]?.date;
  const p = firstDate ? parseLocalDate(firstDate) : undefined;
  const offset = p ? (new Date(p.y, p.m - 1, 1).getDay() + 6) % 7 : 0;
  return (
    <Card>
      <div className="grid grid-cols-7 gap-1 text-center" data-testid="calendar">
        {WEEKDAYS_SHORT.map((d) => (
          <span key={d} className="text-muted text-xs">
            {d}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {days.map((d) => {
          const day = Number(d.date.slice(8));
          const style = d.status === 'none' ? undefined : STATUS_STYLE[d.status];
          const label = `${formatShortDate(d.date)}: ${
            d.future
              ? 'ещё не наступил'
              : d.kcal === undefined
                ? 'нет записей'
                : `${formatNum(d.kcal, 0)} ккал, ${style?.title ?? ''}`
          }`;
          const cls = `flex aspect-square flex-col items-center justify-center rounded-lg text-sm ${
            d.date === today ? 'ring-text ring-2' : ''
          }`;
          if (d.future) {
            return (
              <span key={d.date} aria-label={label} className={`${cls} text-muted opacity-40`}>
                {day}
              </span>
            );
          }
          return (
            <Link
              key={d.date}
              to={`/${diaryQuery(d.date)}`}
              aria-label={label}
              className={`${cls} ${style ? 'text-[#0b1120]' : 'bg-surface-2'}`}
              style={style ? { background: style.color } : undefined}
            >
              <span className="leading-none">{day}</span>
              {style && (
                <span aria-hidden="true" className="text-[10px] leading-none">
                  {style.glyph}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      <p className="text-muted mt-2 text-xs">Нажмите на день, чтобы открыть его в дневнике.</p>
    </Card>
  );
}
