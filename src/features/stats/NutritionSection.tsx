import { useLiveQuery } from 'dexie-react-hooks';
import { ChartNoAxesColumn } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { addDays, formatShortDate } from '../../lib/date';
import { activityBetween } from '../../lib/db/activityRepo';
import { db } from '../../lib/db/db';
import { mealTitle } from '../diary/diaryParams';
import type { LogEntry, Meal } from '../../lib/db/types';
import { formatGrouped, formatNum } from '../../lib/format';
import { scaleNutrients } from '../../lib/nutrition/entries';
import type { Norms } from '../../lib/nutrition/norms';
import {
  OVER_SHARE,
  UNDER_SHARE,
  monthDates,
  periodStats,
  shiftMonth,
  totalsByDate,
  weekDates,
  type DayStat,
  type PeriodStats,
} from '../../lib/nutrition/stats';
import type { Profile } from '../../lib/nutrition/types';
import { dayNorms } from '../../lib/nutrition/week';
import { rowLength } from '../../lib/segments';
import { Answer } from '../../ui/Answer';
import { Cell, Cells } from '../../ui/Cells';
import { cn } from '../../ui/cn';
import { TrayText } from '../../ui/Fold';
import { EmptyPanel, Panel, PanelStrip } from '../../ui/Panel';
import { Pill, Pills } from '../../ui/Pills';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { Key, Segments } from '../../ui/Segments';
import { diaryQuery } from '../diary/diaryParams';
import { MEAL_ICONS, MEAL_ORDER } from '../diary/meals';
import { KcalChart } from './KcalChart';
import { TopFoodsFold } from './TopFoodsFold';
import { dayLabel, dayNumber, dayWord, goesOn, monthTitle, spanTitle, weekday } from './words';

type Mode = 'week' | 'month';
type ByMeal = Record<Meal, number>;

const MACROS = [
  { key: 'protein', title: 'Белки' },
  { key: 'fat', title: 'Жиры' },
  { key: 'carbs', title: 'Углеводы' },
] as const;

const signed = (v: number, text: string) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${text}`;

/** Kcal of every meal of a day, for the colours of the rows. */
function mealsByDate(entries: readonly LogEntry[]): Map<string, ByMeal> {
  const out = new Map<string, ByMeal>();
  for (const e of entries) {
    const day = out.get(e.date) ?? { breakfast: 0, lunch: 0, snack: 0, dinner: 0 };
    day[e.meal] += scaleNutrients(e.snapshot.per100g, e.grams).kcal ?? 0;
    out.set(e.date, day);
  }
  return out;
}
const mealParts = (meals: ByMeal | undefined) =>
  MEAL_ORDER.map((m) => ({ tint: m, value: meals?.[m] ?? 0 }));

export function NutritionSection({
  norm,
  today,
  profile,
  weightKg,
  anchor: chosenAnchor,
  setAnchor,
}: {
  /** The profile norm (no activity): the target of days without Apple Watch data */
  norm: Norms['values'];
  today: string;
  profile: Profile;
  weightKg: number | undefined;
  anchor: string | undefined;
  setAnchor: (date: string | undefined) => void;
}) {
  const [mode, setMode] = useState<Mode>('week');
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
  const norms = dayNorms(profile, weightKg, today, activity ?? []);
  const normOf = (date: string) => norms.get(date) ?? norm;
  const targetFor = (date: string) => normOf(date).kcal;
  const stats =
    entries && activity ? periodStats(dates, totalsByDate(entries), targetFor, today) : undefined;
  const filled = stats?.days.filter((d) => d.kcal !== undefined).map((d) => d.date) ?? [];
  // the number after «из» and the line of the chart: average norm of the filled days
  const averageNorm = (key: 'kcal' | 'protein' | 'fat' | 'carbs') =>
    filled.length > 0 ? filled.reduce((s, d) => s + normOf(d)[key], 0) / filled.length : norm[key];
  const target = averageNorm('kcal');
  const variableTarget = filled.some((d) => targetFor(d) !== norm.kcal);
  const meals = mealsByDate(entries ?? []);
  const average = (m: Meal) =>
    [...meals.values()].reduce((s, day) => s + day[m], 0) / Math.max(1, filled.length);
  const move = (dir: -1 | 1) =>
    setAnchor(mode === 'week' ? addDays(anchor, 7 * dir) : shiftMonth(anchor, dir));
  const choose = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setAnchor(undefined);
  };

  return (
    <>
      <ScreenTitle
        title={mode === 'week' ? 'Неделя' : 'Месяц'}
        date={mode === 'week' ? spanTitle(first, last, today) : monthTitle(first, today)}
        back={{ label: 'Предыдущий период', onClick: () => move(-1) }}
        forth={{
          label: 'Следующий период',
          onClick: () => move(1),
          disabled: addDays(last, 1) > today,
        }}
        tray={
          <>
            {stats && (
              <Balance stats={stats} watch={Boolean(profile.watch?.enabled)} today={today} />
            )}
            <Pills label="Период">
              <Pill pressed={mode === 'week'} onClick={() => choose('week')}>
                Неделя
              </Pill>
              <Pill pressed={mode === 'month'} onClick={() => choose('month')}>
                Месяц
              </Pill>
            </Pills>
          </>
        }
      />
      {stats && !stats.avg && (
        <div className="mt-2.5">
          <EmptyPanel>За этот период записей нет.</EmptyPanel>
        </div>
      )}
      {stats?.avg && (
        <div className="mt-2.5 space-y-2.5">
          <Answer
            label="В среднем за день, ккал"
            side={stats.days.some((d) => goesOn(d, today)) ? 'сегодня ещё идёт' : undefined}
            value={formatGrouped(stats.avg.kcal)}
            after={`из ${variableTarget ? '≈ ' : ''}${formatGrouped(target)}`}
            afterOver={stats.avg.kcal > target * OVER_SHARE}
            testId="avg-kcal"
            row={
              <Segments
                size="main"
                grow
                parts={MEAL_ORDER.map((m) => ({ tint: m, value: average(m) }))}
                goal={target}
                length={rowLength(target)}
              />
            }
            cells={
              <Cells>
                {MEAL_ORDER.map((m) => (
                  <Cell
                    key={m}
                    icon={MEAL_ICONS[m]}
                    tint={m}
                    value={formatGrouped(average(m))}
                    label={`${mealTitle(m)}, в среднем ${formatGrouped(average(m))} ккал`}
                  />
                ))}
              </Cells>
            }
          />
          <Panel>
            <PanelStrip icon={ChartNoAxesColumn} title="По дням" />
            {mode === 'week' ? (
              <WeekDays
                days={stats.days.filter((d) => !d.future)}
                meals={meals}
                targetFor={targetFor}
                today={today}
              />
            ) : (
              <>
                <div className="px-3.5 pt-2.5 pb-3">
                  <KcalChart
                    days={stats.days}
                    target={Math.round(target)}
                    dayTitle={(d) => `${weekday(d.date)}, ${formatShortDate(d.date)}`}
                    xLabel={(d) => {
                      const day = dayNumber(d.date);
                      return day === 1 || day % 7 === 1 ? String(day) : '';
                    }}
                  />
                </div>
                <MonthCalendar days={stats.days} today={today} />
              </>
            )}
          </Panel>
          <Panel label="Белки, жиры и углеводы в среднем за день">
            <div className="space-y-2.5 px-3.5 pt-2.5 pb-3.5">
              {MACROS.map(({ key, title }) => (
                <div key={key}>
                  <p className="text-body mb-1.5 flex items-baseline justify-between gap-3">
                    <span className="flex items-center gap-2 font-medium">
                      <Key tint={key} />
                      {title}
                    </span>
                    <span className="text-muted text-sm">
                      <b className="text-text text-base font-semibold">
                        {formatGrouped(stats.avg?.[key] ?? 0)}
                      </b>{' '}
                      из {formatGrouped(averageNorm(key))} г
                    </span>
                  </p>
                  <Segments
                    parts={[{ tint: key, value: stats.avg?.[key] ?? 0 }]}
                    goal={averageNorm(key)}
                    excess="fine"
                  />
                </div>
              ))}
            </div>
          </Panel>
          <TopFoodsFold entries={entries ?? []} period={mode} />
        </div>
      )}
    </>
  );
}

/** What is asked for now and then: balance, filled days, and what counts as the norm. */
function Balance({ stats, watch, today }: { stats: PeriodStats; watch: boolean; today: string }) {
  const { counts, balanceKcal, balanceKg } = stats;
  const goingOn = stats.days.some((d) => goesOn(d, today));
  return (
    <TrayText>
      {stats.avg && (
        <span className="mb-1.5 block" data-testid="balance">
          Баланс{' '}
          <b className="text-text font-semibold">
            {signed(Math.round(balanceKcal), formatGrouped(Math.abs(balanceKcal)))}&nbsp;ккал
          </b>
          , около {signed(balanceKg, formatNum(Math.abs(balanceKg), 2))}&nbsp;кг: съедено минус цель
          за дни с записями.
        </span>
      )}
      <span className="mb-1.5 block" data-testid="status-counts">
        Заполнено {stats.filledDays} из {stats.elapsedDays} дн. В норме: {counts.ok}, недобор:{' '}
        {counts.under - (goingOn ? 1 : 0)}, перебор: {counts.over}
        {goingOn && ', сегодня ещё идёт'}.
      </span>
      <span className="block">
        В норме — от {formatNum(UNDER_SHARE * 100, 0)} до {formatNum(OVER_SHARE * 100, 0)} % цели.{' '}
        {watch
          ? 'Цель дня с данными Apple Watch — норма с его активностью, остальных дней — текущая норма.'
          : 'Цель для всех дней — текущая норма.'}
      </span>
    </TrayText>
  );
}

const perSegment = (kcal: number) => Math.max(1, Math.round(kcal / 100));

function WeekDays({
  days,
  meals,
  targetFor,
  today,
}: {
  days: DayStat[];
  meals: Map<string, ByMeal>;
  targetFor: (date: string) => number;
  today: string;
}) {
  // one segment is about 100 kcal, so the days can be compared
  const longest = Math.max(
    ...days.map((d) => perSegment(Math.max(targetFor(d.date), d.kcal ?? 0))),
  );
  return (
    <ul className="py-[3px]">
      {days.map((d) => {
        const word = dayWord(d, today);
        const value = d.kcal === undefined ? '—' : formatGrouped(d.kcal);
        return (
          <li key={d.date} data-testid="kcal-bar">
            <Link
              to={`/${diaryQuery(d.date)}`}
              aria-label={dayLabel(d, today, value)}
              className="active:bg-pressed grid min-h-11 grid-cols-[44px_1fr_58px] items-center gap-2.5 px-3.5 transition-colors duration-150"
            >
              <span className="text-sm font-medium whitespace-nowrap">
                {weekday(d.date)}{' '}
                <span className="text-note text-muted font-normal">{dayNumber(d.date)}</span>
              </span>
              <Segments
                grow
                parts={mealParts(meals.get(d.date))}
                goal={targetFor(d.date)}
                length={perSegment(targetFor(d.date))}
                padTo={longest}
                excess={word === 'перебор' ? 'over' : 'fine'}
              />
              <span className="text-right leading-[1.15]">
                <b className={cn('text-base font-semibold', d.kcal === undefined && 'text-axis')}>
                  {value}
                </b>
                {word && (
                  <span
                    className={cn(
                      'block text-xs leading-[1.2]',
                      word === 'перебор' ? 'text-danger' : 'text-muted',
                    )}
                  >
                    {word}
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Every day of the month with its kcal; an arrow and a colour only where it is not as usual. */
function MonthCalendar({ days, today }: { days: DayStat[]; today: string }) {
  const start = days[0]
    ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].indexOf(weekday(days[0].date))
    : 0;
  return (
    <div className="px-2 pt-2.5 pb-3">
      <div className="grid grid-cols-7 text-center" data-testid="calendar">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => (
          <span key={d} className="text-axis pb-1 text-xs">
            {d}
          </span>
        ))}
        {Array.from({ length: start }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {days.map((d) => {
          const value = d.kcal === undefined ? '' : formatGrouped(d.kcal);
          const word = dayWord(d, today);
          const label = dayLabel(d, today, value);
          const box = cn(
            'flex min-h-12 flex-col items-center justify-center rounded-lg',
            d.date === today && 'ring-edge ring-1 ring-inset',
          );
          if (d.future) {
            return (
              <span key={d.date} aria-label={label} className={cn(box, 'text-axis text-sm')}>
                {dayNumber(d.date)}
              </span>
            );
          }
          return (
            <Link
              key={d.date}
              to={`/${diaryQuery(d.date)}`}
              aria-label={label}
              className={cn(box, 'active:bg-pressed transition-colors duration-150')}
            >
              <span className={cn('text-sm', value ? 'font-semibold' : 'text-muted')}>
                {dayNumber(d.date)}
                {word === 'перебор' ? '↑' : word === 'недобор' ? '↓' : ''}
              </span>
              <span
                className={cn(
                  'text-xs tracking-tight',
                  word === 'перебор' ? 'text-danger' : 'text-muted',
                )}
              >
                {value || '—'}
              </span>
            </Link>
          );
        })}
      </div>
      <p className="text-note text-muted mt-2 px-1.5">
        ↑ перебор, ↓ недобор. Нажмите на день, чтобы открыть его в дневнике.
      </p>
    </div>
  );
}
