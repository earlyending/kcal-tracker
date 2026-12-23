import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarCheck, Watch } from 'lucide-react';
import { useRef, type TouchEvent } from 'react';
import { useNavigate } from 'react-router';
import { addDays } from '../../lib/date';
import { db } from '../../lib/db/db';
import { entriesForDay } from '../../lib/db/diaryRepo';
import type { ActivityRecord, LogEntry, WaterEntry } from '../../lib/db/types';
import { waterForDay } from '../../lib/db/waterRepo';
import { formatGrouped } from '../../lib/format';
import { watchEnabled } from '../../lib/health/activity';
import { sumEntries, type Totals } from '../../lib/nutrition/entries';
import { mealPortion } from '../../lib/nutrition/portion';
import { waterGoalMl } from '../../lib/nutrition/water';
import { Button, WideButton } from '../../ui/button';
import { LowLine } from '../../ui/Line';
import { Panel } from '../../ui/Panel';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { useHour } from '../../ui/useToday';
import { BackupLine } from '../backup/BackupLine';
import { useBackupReminder } from '../backup/useBackupReminder';
import { useDayNorms, type DayNorms } from '../health/useDayNorms';
import { activityExplained } from '../health/watchTexts';
import { WaterRow } from '../water/WaterRow';
import { DayAnswer, DayMacros, type DayMeals } from './DaySummary';
import { DayTotal } from './DayTotal';
import { dayHead, mealLine } from './dayWords';
import { diaryPath, diaryQuery, mealTitle, useDiaryParams } from './diaryParams';
import { EmptyMeals, MealPanel } from './MealPanel';
import { MEAL_ORDER, isMealOver, nextMeal } from './meals';

const totalsOf = (entries: LogEntry[]): Totals =>
  sumEntries(entries.map((e) => ({ per100g: e.snapshot.per100g, grams: e.grams })));

/** Activity from the watch leads to its screen: update, trust, the last 7 days. */
function ActivityLine({
  record,
  isToday,
}: {
  record: ActivityRecord | undefined;
  isToday: boolean;
}) {
  const kcal = Math.round(record?.activeKcal ?? 0);
  return (
    <LowLine
      to="/profile/watch"
      icon={Watch}
      tint="move"
      title="Активность"
      {...(kcal > 0
        ? { answer: formatGrouped(kcal), unit: 'ккал' }
        : { hint: isToday ? 'пока пусто' : 'нет данных' })}
    />
  );
}

/** Everything under the title. The blocks above the meals keep their height in every hour. */
function DayView({
  date,
  today,
  entries,
  drinks,
  day,
}: {
  date: string;
  today: string;
  entries: LogEntry[];
  drinks: WaterEntry[];
  day: Extract<DayNorms, { status: 'ready' }>;
}) {
  const isToday = date === today;
  const hour = useHour();
  const reminder = useBackupReminder(today);
  const { profile, weightKg, activity, result } = day;
  const norms = result?.ok ? result.norms : undefined; // §13: with that day's Apple Watch activity, if any
  const totals = totalsOf(entries);
  const meals = Object.fromEntries(
    MEAL_ORDER.map((meal) => {
      const own = entries.filter((e) => e.meal === meal);
      return [meal, { entries: own, totals: totalsOf(own) }];
    }),
  ) as DayMeals;
  const filled = MEAL_ORDER.filter((m) => meals[m].entries.length > 0);
  const next = nextMeal(new Set(filled), isToday ? hour : undefined);
  const portion = profile && mealPortion(profile, weightKg, today);
  const dayDone = norms !== undefined && totals.values.protein >= norms.values.protein;
  const watch = watchEnabled(profile);
  const remind = isToday && reminder?.show;

  return (
    <>
      <DayAnswer meals={meals} eaten={totals.values.kcal} target={norms?.values.kcal} date={date} />
      <WideButton to={`/add${diaryQuery(date, next)}`}>
        Записать {mealTitle(next).toLowerCase()}
      </WideButton>
      <DayMacros totals={totals} norms={norms} />
      {profile && <WaterRow date={date} drinks={drinks} goalMl={waterGoalMl(profile)} />}
      {filled.map((meal) => (
        <MealPanel
          key={meal}
          meal={meal}
          entries={meals[meal].entries}
          kcal={meals[meal].totals.values.kcal}
          line={mealLine({ meal, ...meals[meal], portion, dayDone }, date, today)}
          date={date}
          today={today}
        />
      ))}
      <EmptyMeals
        meals={MEAL_ORDER.filter((m) => !filled.includes(m))}
        isOver={(m) => isMealOver(m, isToday ? hour : date < today ? 24 : 0)}
        date={date}
        today={today}
      />
      {entries.length > 0 && (
        <DayTotal
          totals={totals}
          norms={norms}
          explained={watch && norms ? activityExplained(norms, isToday) : undefined}
          date={date}
          today={today}
        />
      )}
      {(remind || watch) && (
        <Panel lines>
          {remind && <BackupLine days={reminder.days} />}
          {watch && <ActivityLine record={activity} isToday={isToday} />}
        </Panel>
      )}
    </>
  );
}

export function DiaryPage() {
  const navigate = useNavigate();
  const { date, today } = useDiaryParams();
  // The records come with their day: until the next day is read, the old one stays whole, title and all.
  // Otherwise a glass of water pressed in this moment would go to a day that the title does not name.
  const records = useLiveQuery(
    async () => ({
      date,
      entries: await entriesForDay(db, date),
      drinks: await waterForDay(db, date),
    }),
    [date],
  );
  const day = useDayNorms(date, today);
  const touch = useRef<{ x: number; y: number }>(undefined);
  const shown = records?.date ?? date;
  const head = dayHead(shown, today);

  const go = (d: string) => void navigate(diaryPath(d), { replace: true });

  function onTouchStart(e: TouchEvent) {
    // Meals belong to their rows (swipe-to-delete): the day changes only from the top area
    if (e.target instanceof Element && e.target.closest('[data-no-day-swipe]')) {
      touch.current = undefined;
      return;
    }
    const t = e.touches[0];
    if (t) touch.current = { x: t.clientX, y: t.clientY };
  }
  function onTouchEnd(e: TouchEvent) {
    const start = touch.current;
    const t = e.changedTouches[0];
    touch.current = undefined;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 40) go(addDays(date, dx < 0 ? 1 : -1));
  }

  return (
    <section className="flex flex-col gap-2.5" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <ScreenTitle
        title={head.title}
        date={
          head.date === head.dateNarrow ? (
            head.date
          ) : (
            <>
              <span className="narrow:hidden">{head.date}</span>
              <span className="narrow:inline hidden">{head.dateNarrow}</span>
            </>
          )
        }
        aside={
          shown !== today && (
            <Button
              variant="ghost"
              size="icon"
              className="text-muted"
              aria-label="Вернуться к сегодня"
              onClick={() => go(today)}
            >
              <CalendarCheck className="size-5" aria-hidden="true" />
            </Button>
          )
        }
        back={{ label: 'Предыдущий день', onClick: () => go(addDays(date, -1)) }}
        forth={{ label: 'Следующий день', onClick: () => go(addDays(date, 1)) }}
      />
      {records && day.status === 'ready' && (
        <DayView
          key={shown}
          date={shown}
          today={today}
          entries={records.entries}
          drinks={records.drinks}
          day={day}
        />
      )}
    </section>
  );
}
