import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpenText, Droplet, Scale, Utensils } from 'lucide-react';
import { addDays } from '../../lib/date';
import { activityBetween } from '../../lib/db/activityRepo';
import { db } from '../../lib/db/db';
import { formatGrouped, formatNum } from '../../lib/format';
import { periodStats, totalsByDate, weekDates } from '../../lib/nutrition/stats';
import type { Profile } from '../../lib/nutrition/types';
import { waterGoalMl } from '../../lib/nutrition/water';
import { dayTargets, diaryStreak, weekWater, weekWeight } from '../../lib/nutrition/week';
import { plural } from '../../lib/plural';
import { Answer } from '../../ui/Answer';
import type { Icon } from '../../ui/icon';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { tintColor, type Tint } from '../../ui/tint';
import { LastDays } from './LastDays';
import { dayWord, goesOn, spanTitle } from './words';

const signed = (v: number, digits: number) => {
  const text = formatNum(Math.abs(v), digits);
  if (text === formatNum(0, digits)) return text;
  return `${v > 0 ? '+' : '−'}${text}`;
};

function Row({
  icon: RowIcon,
  tint,
  title,
  note,
  value,
  unit,
}: {
  icon: Icon;
  tint: Tint;
  title: string;
  note?: string;
  value: string;
  unit?: string;
}) {
  return (
    <li className="flex min-h-[50px] items-center gap-3 px-3.5 py-1.5">
      <RowIcon
        className="mx-px size-5 shrink-0"
        style={{ color: tintColor(tint) }}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span className="text-body block font-medium">{title}</span>
        {note && <span className="text-note text-muted block">{note}</span>}
      </span>
      <b className="shrink-0 text-base font-semibold">
        {value}
        {unit && <small className="text-note text-muted ml-1 font-normal">{unit}</small>}
      </b>
    </li>
  );
}

/** «Итоги»: food, weight and water of one week next to the week before. Money stands in «Траты». */
export function WeekSection({
  target,
  today,
  profile,
  weightKg,
  anchor,
  setAnchor,
}: {
  target: number;
  today: string;
  profile: Profile;
  weightKg: number | undefined;
  anchor: string | undefined;
  setAnchor: (date: string | undefined) => void;
}) {
  const dates = weekDates(anchor ?? today);
  const from = dates[0] as string;
  const to = dates[6] as string;
  const prevFrom = addDays(from, -7);
  const raw = useLiveQuery(async () => {
    const [entries, activity, water, weights, filled] = await Promise.all([
      db.log.where('date').between(prevFrom, to, true, true).toArray(),
      activityBetween(db, prevFrom, to),
      db.water.where('date').between(from, to, true, true).toArray(),
      db.weights.toArray(),
      db.log.orderBy('date').uniqueKeys(),
    ]);
    return { entries, activity, water, weights, filled: filled as string[] };
  }, [prevFrom, from, to]);
  if (!raw) return null;

  const targets = dayTargets(profile, weightKg, today, raw.activity);
  const targetOf = (d: string) => targets.get(d) ?? target;
  const totals = totalsByDate(raw.entries);
  const stats = periodStats(dates, totals, targetOf, today);
  const before = periodStats(weekDates(prevFrom), totals, targetOf, today);
  const goal = waterGoalMl(profile);
  const water = weekWater(raw.water, dates, goal);
  const weight = weekWeight(raw.weights, from, to);
  const streak = diaryStreak(raw.filled, today);
  const isCurrent = to >= today;
  const days = (word: 'перебор' | 'недобор') =>
    stats.days.filter((d) => dayWord(d, today) === word).length;
  const unusual = (['перебор', 'недобор'] as const)
    .filter((w) => days(w) > 0)
    .map((w) => `${w}\u00a0${days(w)}`);

  return (
    <>
      <ScreenTitle
        title="Неделя"
        date={<span data-testid="week-title">{spanTitle(from, to, today)}</span>}
        back={{ label: 'Предыдущая неделя', onClick: () => setAnchor(prevFrom) }}
        forth={{
          label: 'Следующая неделя',
          onClick: () => setAnchor(addDays(from, 7)),
          disabled: isCurrent,
        }}
      />
      <div className="mt-2.5 space-y-2.5">
        {stats.avg ? (
          <Answer
            label="Калории в норме"
            side={stats.days.some((d) => goesOn(d, today)) ? 'сегодня ещё идёт' : undefined}
            value={String(stats.counts.ok)}
            after={`из ${stats.filledDays} ${plural(stats.filledDays, 'дня', 'дней', 'дней')}`}
            testId="week-ok"
          />
        ) : (
          <EmptyPanel>За эту неделю записей в дневнике нет.</EmptyPanel>
        )}
        <Panel label="Неделя в числах">
          <ul className="divide-border divide-y">
            {stats.avg && (
              <Row
                icon={Utensils}
                tint="breakfast"
                title="Калории за день"
                note={[
                  ...unusual,
                  ...(before.avg ? [`неделей раньше ${formatGrouped(before.avg.kcal)}`] : []),
                ].join(', ')}
                value={formatGrouped(stats.avg.kcal)}
                unit="ккал"
              />
            )}
            <Row
              icon={Droplet}
              tint="water"
              title="Вода за день"
              note={
                water
                  ? `норма ${formatNum(goal / 1000, 2)} л была ${water.goalDays} из ${water.days} ${plural(water.days, 'дня', 'дней', 'дней')}`
                  : undefined
              }
              value={water ? formatNum(water.avgMl / 1000, 1) : 'нет записей'}
              unit={water ? 'л' : undefined}
            />
            <Row
              icon={Scale}
              tint="muted"
              title="Вес, тренд"
              note={
                weight?.change !== undefined
                  ? `${signed(weight.change, 1)} кг за неделю`
                  : undefined
              }
              value={weight ? formatNum(weight.trend, 1) : 'не взвешивались'}
              unit={weight ? 'кг' : undefined}
            />
            {isCurrent && streak > 1 && (
              <Row
                icon={BookOpenText}
                tint="ok"
                title="Дневник без пропусков"
                value={formatGrouped(streak)}
                unit={plural(streak, 'день', 'дня', 'дней')}
              />
            )}
          </ul>
        </Panel>
        <LastDays target={target} today={today} profile={profile} weightKg={weightKg} />
      </div>
    </>
  );
}
