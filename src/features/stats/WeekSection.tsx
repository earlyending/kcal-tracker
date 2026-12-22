import { useLiveQuery } from 'dexie-react-hooks';
import {
  ChevronLeft,
  ChevronRight,
  Droplet,
  Flame,
  Scale,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { addDays, formatShortDate } from '../../lib/date';
import { activityBetween } from '../../lib/db/activityRepo';
import { db } from '../../lib/db/db';
import { formatMoney } from '../../lib/finance/money';
import { categoryBreakdown, periodTotals } from '../../lib/finance/summary';
import { formatNum } from '../../lib/format';
import { periodStats, totalsByDate, weekDates } from '../../lib/nutrition/stats';
import type { Profile } from '../../lib/nutrition/types';
import { waterGoalMl } from '../../lib/nutrition/water';
import { dayTargets, diaryStreak, weekWater, weekWeight } from '../../lib/nutrition/week';
import { buttonVariants } from '../../ui/buttonVariants';
import { Card } from '../../ui/controls';
import { IconTile } from '../../ui/IconTile';
import type { Tone } from '../../ui/tones';
import { coverage, useMoneyData, useViewCurrency } from '../money/useMoney';

const signed = (v: number, digits: number) => {
  const text = formatNum(Math.abs(v), digits);
  if (text === formatNum(0, digits)) return text;
  return `${v > 0 ? '+' : '−'}${text}`;
};

function Block({
  icon,
  tone,
  title,
  value,
  children,
}: {
  icon: LucideIcon;
  tone: Tone;
  title: string;
  value: string;
  children?: ReactNode;
}) {
  return (
    <Card>
      <div className="flex items-start gap-3">
        <IconTile icon={icon} tone={tone} size="sm" />
        <div className="min-w-0 flex-1">
          <h3 className="text-muted text-sm">{title}</h3>
          <p className="text-xl font-semibold tabular-nums">{value}</p>
          <div className="text-muted mt-1 space-y-0.5 text-sm">{children}</div>
        </div>
      </div>
    </Card>
  );
}

/** Categories that are about food, whatever Claude called them exactly */
const FOOD_CATEGORY = /^(продукты|кафе|рестор|доставка еды|еда)/i;

function MoneyBlock({ from, to }: { from: string; to: string }) {
  const data = useMoneyData();
  const [currency] = useViewCurrency();
  if (!data || data.txs.length === 0) return null;
  const { oldest, newest } = coverage(data.txs);
  const spentIn = (a: string, b: string) => periodTotals(data.txs, currency, data.book, a, b).spent;
  const totals = periodTotals(data.txs, currency, data.book, from, to);
  if (totals.counted === 0) {
    return (
      <Block icon={Wallet} tone="emerald" title="Потрачено" value="Нет операций">
        {newest && newest < from && <p>Данные загружены по {formatShortDate(newest)}</p>}
      </Block>
    );
  }
  const food = categoryBreakdown(data.txs, 'spending', currency, data.book, from, to)
    .rows.filter((c) => FOOD_CATEGORY.test(c.category))
    .reduce((s, c) => s + c.total, 0);
  // comparing makes sense only when the statements cover both weeks to the end
  const comparable = oldest && newest && oldest <= addDays(from, -7) && newest >= to;
  const before = comparable ? spentIn(addDays(from, -7), addDays(to, -7)) : undefined;
  return (
    <Block
      icon={Wallet}
      tone="emerald"
      title="Потрачено"
      value={formatMoney(totals.spent, currency)}
    >
      {food > 0 && <p>Из них на еду: {formatMoney(food, currency)}</p>}
      {before !== undefined && <p>Неделей раньше: {formatMoney(before, currency)}</p>}
      {newest && newest < to && <p>Данные загружены по {formatShortDate(newest)}</p>}
      {totals.unconverted > 0 && <p>Без курса и не посчитано операций: {totals.unconverted}</p>}
    </Block>
  );
}

/** «Итоги»: food, weight, water and money of one week next to the week before. */
export function WeekSection({
  target,
  today,
  profile,
  weightKg,
}: {
  target: number;
  today: string;
  profile: Profile;
  weightKg: number | undefined;
}) {
  const [chosen, setChosen] = useState<string>();
  const dates = weekDates(chosen ?? today);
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

  return (
    <>
      <div className="mb-3 flex items-center">
        <button
          type="button"
          aria-label="Предыдущая неделя"
          onClick={() => setChosen(prevFrom)}
          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <h2 className="flex-1 text-center font-semibold" data-testid="week-title">
          {isCurrent ? 'Эта неделя' : `${formatShortDate(from)} – ${formatShortDate(to)}`}
        </h2>
        <button
          type="button"
          aria-label="Следующая неделя"
          onClick={() => setChosen(addDays(from, 7))}
          disabled={isCurrent}
          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>

      <Block
        icon={Utensils}
        tone="amber"
        title="Калории в среднем за день"
        value={stats.avg ? `${formatNum(stats.avg.kcal, 0)} ккал` : 'Нет записей'}
      >
        {stats.avg && (
          <>
            {before.avg && <p>Неделей раньше: {formatNum(before.avg.kcal, 0)} ккал</p>}
            <p>
              В норме дней: {stats.counts.ok} из {stats.filledDays}
              {stats.counts.over > 0 && `, с перебором: ${stats.counts.over}`}
            </p>
            <p>Белка в день: {formatNum(stats.avg.protein, 0)} г</p>
          </>
        )}
      </Block>
      <Block
        icon={Scale}
        tone="blue"
        title="Вес (сглаженный)"
        value={weight ? `${formatNum(weight.trend, 1)} кг` : 'Не взвешивались'}
      >
        {weight?.change !== undefined && <p>За неделю: {signed(weight.change, 1)} кг</p>}
      </Block>
      <Block
        icon={Droplet}
        tone="sky"
        title="Вода в среднем за день"
        value={water ? `${formatNum(water.avgMl / 1000, 1)} л` : 'Нет записей'}
      >
        {water && (
          <p>
            Цель {formatNum(goal / 1000, 1)} л выполнена: {water.goalDays} из {water.days} дн. с
            записями
          </p>
        )}
      </Block>
      <MoneyBlock from={from} to={to} />
      {isCurrent && streak > 1 && (
        <Block icon={Flame} tone="orange" title="Дневник заполнен подряд" value={`${streak} дн.`} />
      )}
    </>
  );
}
