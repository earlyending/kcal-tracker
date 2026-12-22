import { scrollPageToTop } from '../../ui/scroll';
import { useLiveQuery } from 'dexie-react-hooks';
import { buttonVariants, inputClass } from '../../ui/buttonVariants';
import { useMemo, useState } from 'react';
import { addDays, formatDayTitle, formatLongDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import { deleteWeight, restoreWeight, setTargetWeight, setWeight } from '../../lib/db/profileRepo';
import type { WeightEntry } from '../../lib/db/types';
import { formatNum, parseDecimal } from '../../lib/format';
import { INPUT_LIMITS } from '../../lib/nutrition/constants';
import { computeNorms } from '../../lib/nutrition/norms';
import type { Profile } from '../../lib/nutrition/types';
import {
  PACE_MIN_POINTS,
  PACE_MIN_SPAN_DAYS,
  plannedPace,
  weightForecast,
  weightPace,
  weightTrend,
  type TrendPoint,
} from '../../lib/nutrition/weight';
import {
  Card,
  FieldError,
  FieldLabel,
  PrimaryButton,
  Segmented,
  TextInput,
} from '../../ui/controls';
import { Button } from '../../ui/button';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { WeightChart } from './WeightChart';

type Period = 'month' | 'quarter' | 'all';
const PERIODS: { value: Period; title: string }[] = [
  { value: 'month', title: 'Месяц' },
  { value: 'quarter', title: '3 месяца' },
  { value: 'all', title: 'Всё' },
];
const PERIOD_DAYS: Record<Period, number | undefined> = { month: 30, quarter: 90, all: undefined };

/** Weigh-ins shown at first: years of daily entries would make the screen heavy */
const WEIGHT_ROWS = 30;

const kgText = (v: number) => formatNum(v, 1);
const signed = (v: number, digits = 2) =>
  `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatNum(Math.abs(v), digits)}`;

function validKg(text: string): number | undefined {
  const v = parseDecimal(text);
  const { min, max } = INPUT_LIMITS.weightKg;
  return v !== undefined && v >= min && v <= max ? Math.round(v * 10) / 10 : undefined;
}

export function WeightSection({ profile, today }: { profile: Profile; today: string }) {
  const toast = useToast();
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), []);
  const trend = useMemo(() => weightTrend(weights ?? []), [weights]);
  const [period, setPeriod] = useState<Period>('month');
  const [kg, setKg] = useState<string>();
  // undefined = today: the field must not keep yesterday when the app stays open overnight
  const [chosenDate, setDate] = useState<string>();
  const date = chosenDate ?? today;
  const [showError, setShowError] = useState(false);
  const [shownRows, setShownRows] = useState(WEIGHT_ROWS);
  const [busy, once] = useOnce();

  if (weights === undefined) return null;
  const latest = weights[weights.length - 1];
  const kgValue = kg ?? (latest ? kgText(latest.kg) : '');
  const parsed = validKg(kgValue);
  const dateOk = Boolean(date) && date <= today;

  async function save() {
    if (parsed === undefined || !dateOk) {
      setShowError(true);
      return;
    }
    const before = computeNorms(profile, latest?.kg, today);
    const replaced = await setWeight(db, date, parsed);
    const newLatest = await db.weights.orderBy('date').last();
    const after = computeNorms(profile, newLatest?.kg, today);
    const changed = replaced && replaced.kg !== parsed;
    let text = `${changed ? `Вес заменён: ${kgText(replaced.kg)} →` : 'Вес записан:'} ${kgText(parsed)} кг, ${formatDayTitle(date, today).toLowerCase()}`;
    if (
      before.ok &&
      after.ok &&
      !after.norms.overridden.kcal &&
      before.norms.values.kcal !== after.norms.values.kcal
    ) {
      text += `. Норма: ${before.norms.values.kcal} → ${after.norms.values.kcal} ккал`;
    }
    toast({
      text,
      actionLabel: 'Отменить',
      onAction: () => void (replaced ? restoreWeight(db, replaced) : deleteWeight(db, date)),
    });
    setKg(undefined);
    setDate(undefined);
    setShowError(false);
  }

  async function remove(entry: WeightEntry) {
    const r = await deleteWeight(db, entry.date);
    if (r.kind === 'only') {
      toast({ text: 'Это единственная запись веса — от неё считается норма. Исправьте её.' });
    } else if (r.kind === 'deleted') {
      toast({
        text: `Удалён вес за ${formatDayTitle(entry.date, today).toLowerCase()}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreWeight(db, r.entry),
      });
    }
  }

  const days = PERIOD_DAYS[period];
  const from = days === undefined ? '' : addDays(today, -(days - 1));
  const shownPoints = trend.filter((p) => p.date >= from);

  return (
    <>
      <Card>
        <h2 className="mb-2 font-semibold">Записать вес</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="w-kg">Вес</FieldLabel>
            <TextInput
              id="w-kg"
              inputMode="decimal"
              suffix="кг"
              value={kgValue}
              onChange={setKg}
              invalid={showError && parsed === undefined}
            />
          </div>
          <div>
            <FieldLabel htmlFor="w-date">Дата</FieldLabel>
            <input
              id="w-date"
              type="date"
              value={date}
              max={today}
              onChange={(e) => setDate(e.target.value)}
              className={inputClass()}
            />
          </div>
        </div>
        <FieldError>
          {showError && parsed === undefined
            ? `Вес от ${INPUT_LIMITS.weightKg.min} до ${INPUT_LIMITS.weightKg.max} кг`
            : showError && !dateOk
              ? 'Дата не может быть в будущем'
              : undefined}
        </FieldError>
        <p className="text-muted mt-2 mb-3 text-xs">
          Лучше взвешиваться утром, натощак, в одно время. Одна запись на день: новая заменит
          старую.
        </p>
        <PrimaryButton onClick={() => void once(save)} disabled={busy}>
          Записать вес
        </PrimaryButton>
      </Card>

      <ProgressCard profile={profile} trend={trend} today={today} />

      {trend.length > 0 && (
        <Card>
          <div className="mb-3">
            <Segmented
              label="Период"
              size="sm"
              value={period}
              options={PERIODS}
              onChange={setPeriod}
            />
          </div>
          {shownPoints.length > 0 ? (
            <WeightChart points={shownPoints} targetKg={profile.targetWeightKg} />
          ) : (
            <p className="text-muted text-sm">За этот период взвешиваний нет.</p>
          )}
        </Card>
      )}

      <Card>
        <h2 className="mb-1 font-semibold">Взвешивания</h2>
        <ul>
          {[...trend]
            .reverse()
            .slice(0, shownRows)
            .map((p) => (
              <li key={p.date}>
                <SwipeRow
                  label={`вес за ${formatLongDate(p.date, today)}`}
                  onDelete={() => void remove({ date: p.date, kg: p.kg })}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setDate(p.date);
                      setKg(kgText(p.kg));
                      scrollPageToTop();
                    }}
                    className="border-border flex min-h-12 w-full items-center gap-3 border-t py-2 text-left"
                  >
                    <span className="flex-1">{formatDayTitle(p.date, today)}</span>
                    <span className="text-muted text-xs tabular-nums">тренд {kgText(p.trend)}</span>
                    <span className="w-16 text-right tabular-nums">{kgText(p.kg)} кг</span>
                  </button>
                </SwipeRow>
              </li>
            ))}
        </ul>
        {trend.length > shownRows && (
          <Button
            variant="outline"
            block
            className="mt-3"
            onClick={() => setShownRows((n) => n + WEIGHT_ROWS * 3)}
          >
            Показать ещё ({trend.length - shownRows})
          </Button>
        )}
        <p className="text-muted mt-2 text-xs">
          Нажмите на запись, чтобы исправить; свайп влево — удалить.
        </p>
      </Card>
    </>
  );
}

function ProgressCard({
  profile,
  trend,
  today,
}: {
  profile: Profile;
  trend: TrendPoint[];
  today: string;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [targetText, setTargetText] = useState('');
  const [error, setError] = useState(false);
  const last = trend[trend.length - 1];
  if (!last) return null;
  const pace = weightPace(trend, today);
  const plan = plannedPace(profile.goal, profile.rateKgPerWeek);
  const target = profile.targetWeightKg;
  const forecast =
    target !== undefined && pace.ok
      ? weightForecast(last.trend, target, pace.kgPerWeek, today)
      : undefined;

  async function saveTarget() {
    const text = targetText.trim();
    if (text === '') {
      await setTargetWeight(db, undefined);
      setEditing(false);
      toast({ text: 'Целевой вес убран' });
      return;
    }
    const v = validKg(text);
    if (v === undefined) {
      setError(true);
      return;
    }
    await setTargetWeight(db, v);
    setEditing(false);
    setError(false);
  }

  return (
    <Card>
      <div className="flex items-baseline gap-2">
        <h2 className="flex-1 font-semibold">Тренд сейчас</h2>
        <span className="text-xl font-semibold" data-testid="trend-now">
          {kgText(last.trend)} кг
        </span>
      </div>
      <p className="text-muted mb-3 text-xs">
        Среднее за 7 дней. Вес за день скачет из-за воды и соли — смотрите на тренд.
      </p>

      <div className="border-border border-t py-2 text-sm">
        <div className="flex">
          <span className="flex-1">Темп</span>
          <span className="tabular-nums" data-testid="pace">
            {pace.ok ? `${signed(pace.kgPerWeek)} кг/нед` : '—'}
          </span>
        </div>
        <div className="text-muted flex text-xs">
          <span className="flex-1">План</span>
          <span className="tabular-nums">
            {plan === 0 ? 'держать вес' : `${signed(plan)} кг/нед`}
          </span>
        </div>
        {!pace.ok && (
          <p className="text-muted mt-1 text-xs">
            Для темпа нужно минимум {PACE_MIN_POINTS} взвешивания за последние 4 недели, первое и
            последнее — с разницей не меньше {PACE_MIN_SPAN_DAYS} дней
            {pace.points > 0 ? ` (сейчас: ${pace.points}, разница ${pace.spanDays} дн.)` : ''}.
          </p>
        )}
      </div>

      <div className="border-border border-t pt-2 text-sm">
        {editing ? (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void saveTarget();
            }}
          >
            <div className="flex-1">
              <FieldLabel htmlFor="w-target">Целевой вес (пусто — убрать)</FieldLabel>
              <TextInput
                id="w-target"
                inputMode="decimal"
                suffix="кг"
                value={targetText}
                onChange={setTargetText}
                invalid={error}
              />
            </div>
            <button type="submit" className={buttonVariants({ size: 'lg' })}>
              Сохранить
            </button>
          </form>
        ) : (
          <div className="flex items-center">
            <span className="flex-1">
              Цель{target !== undefined ? `: ${kgText(target)} кг` : ''}
            </span>
            <button
              type="button"
              className="text-accent min-h-11"
              onClick={() => {
                setTargetText(target !== undefined ? kgText(target) : '');
                setEditing(true);
              }}
            >
              {target !== undefined ? 'Изменить' : 'Задать целевой вес'}
            </button>
          </div>
        )}
        <FieldError>
          {error
            ? `Вес от ${INPUT_LIMITS.weightKg.min} до ${INPUT_LIMITS.weightKg.max} кг`
            : undefined}
        </FieldError>
        {target !== undefined && !editing && (
          <p className="text-muted text-xs" data-testid="forecast">
            {forecastText(forecast, target, last.trend, today)}
          </p>
        )}
      </div>
    </Card>
  );
}

function forecastText(
  f: ReturnType<typeof weightForecast> | undefined,
  target: number,
  current: number,
  today: string,
): string {
  const left = `Осталось ${formatNum(Math.abs(target - current), 1)} кг.`;
  if (!f) return `${left} Прогноз появится, когда будет известен темп.`;
  switch (f.kind) {
    case 'reached':
      return 'Цель достигнута 🎉';
    case 'date':
      return `${left} При текущем темпе — примерно к ${formatLongDate(f.date, today)}.`;
    case 'wrong_direction':
      return `${left} Сейчас вес идёт в другую сторону от цели, прогноз не строю.`;
    case 'too_slow':
      return `${left} Вес почти не меняется — прогноз не строю.`;
    case 'too_far':
      return `${left} При текущем темпе это больше двух лет.`;
  }
}
