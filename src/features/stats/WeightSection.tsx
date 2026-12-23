import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Scale, TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  addDays,
  daysBetween,
  formatDayTitle,
  formatLongDate,
  formatShortDate,
} from '../../lib/date';
import { db } from '../../lib/db/db';
import { deleteWeight, restoreWeight, setTargetWeight, setWeight } from '../../lib/db/profileRepo';
import type { WeightEntry } from '../../lib/db/types';
import { formatNum, parseDecimal } from '../../lib/format';
import { INPUT_LIMITS } from '../../lib/nutrition/constants';
import { computeNorms, type Norms } from '../../lib/nutrition/norms';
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
import { plural } from '../../lib/plural';
import { Answer, Change } from '../../ui/Answer';
import { Button, WideButton } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { FieldError, FieldLabel, TextInput } from '../../ui/controls';
import { Fold, TrayText } from '../../ui/Fold';
import { Panel, PanelStrip } from '../../ui/Panel';
import { Pill, Pills } from '../../ui/Pills';
import { ScreenTitle } from '../../ui/ScreenTitle';
import { scrollPageToTop } from '../../ui/scroll';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { ActualTdee } from './ActualTdee';
import { WeightChart } from './WeightChart';

type Period = 'month' | 'quarter' | 'all';
const PERIODS: { value: Period; title: string; short: string; span: string; days?: number }[] = [
  { value: 'month', title: 'Месяц', short: 'Месяц', span: 'за месяц', days: 30 },
  { value: 'quarter', title: '3 месяца', short: '3 месяца', span: 'за 3 месяца', days: 90 },
  { value: 'all', title: 'Всё время', short: 'Всё', span: 'за всё время' },
];

/** Weigh-ins shown at first; years of daily entries would make the screen heavy */
const FIRST_ROWS = 5;
const MORE_ROWS = 90;

const kgText = (v: number) => formatNum(v, 1);
const signed = (v: number, digits = 2) =>
  `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatNum(Math.abs(v), digits)}`;

function validKg(text: string): number | undefined {
  const v = parseDecimal(text);
  const { min, max } = INPUT_LIMITS.weightKg;
  return v !== undefined && v >= min && v <= max ? Math.round(v * 10) / 10 : undefined;
}

/** Is this change where the owner wants to go: to the goal weight, otherwise as the goal of the profile says. */
function towardsGoal(profile: Profile, now: number, change: number): boolean {
  const { targetWeightKg: target, goal } = profile;
  if (target !== undefined && Math.abs(target - now) >= 0.05) return change > 0 === target > now;
  return goal === 'maintain' ? Math.abs(change) < 1 : change > 0 === (goal === 'gain');
}

export function WeightSection({
  profile,
  norms,
  today,
}: {
  profile: Profile;
  /** Missing when the norm cannot be counted */
  norms: Norms | undefined;
  today: string;
}) {
  const toast = useToast();
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), []);
  const trend = useMemo(() => weightTrend(weights ?? []), [weights]);
  const [period, setPeriod] = useState<Period>('month');
  const [writing, setWriting] = useState(false);
  const [kg, setKg] = useState<string>();
  // undefined = today: the field must not keep yesterday when the app stays open overnight
  const [chosenDate, setDate] = useState<string>();
  const date = chosenDate ?? today;
  const [showError, setShowError] = useState(false);
  const [shownRows, setShownRows] = useState(FIRST_ROWS);
  const [busy, once] = useOnce();

  if (weights === undefined) return null;
  const latest = weights[weights.length - 1];
  const kgValue = kg ?? (latest ? kgText(latest.kg) : '');
  const parsed = validKg(kgValue);
  const dateOk = Boolean(date) && date <= today;

  function closeForm() {
    setWriting(false);
    setKg(undefined);
    setDate(undefined);
    setShowError(false);
  }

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
      done: true,
      actionLabel: 'Отменить',
      onAction: () => void (replaced ? restoreWeight(db, replaced) : deleteWeight(db, date)),
    });
    closeForm();
  }

  async function remove(entry: WeightEntry) {
    const r = await deleteWeight(db, entry.date);
    if (r.kind === 'only') {
      toast({ text: 'Это единственная запись веса — от неё считается норма. Исправьте её.' });
    } else if (r.kind === 'deleted') {
      toast({
        text: `Удалён вес за ${formatDayTitle(entry.date, today).toLowerCase()}`,
        done: true,
        actionLabel: 'Отменить',
        onAction: () => void restoreWeight(db, r.entry),
      });
    }
  }

  const { days, title, span } = PERIODS.find((p) => p.value === period) as (typeof PERIODS)[number];
  const from = days === undefined ? '' : addDays(today, -(days - 1));
  const shownPoints = trend.filter((p) => p.date >= from);
  const change =
    shownPoints.length > 1
      ? Math.round(((shownPoints.at(-1)?.kg ?? 0) - (shownPoints[0]?.kg ?? 0)) * 10) / 10
      : undefined;
  const lastTrend = trend[trend.length - 1];
  const written = trend.find((p) => p.date === date);

  return (
    <>
      <ScreenTitle
        title={title}
        date={shownPoints[0] && `с ${formatLongDate(shownPoints[0].date, today)}`}
        tray={
          <Pills label="Период">
            {PERIODS.map((p) => (
              <Pill
                key={p.value}
                pressed={p.value === period}
                onClick={() => setPeriod(p.value)}
                label={p.title}
              >
                {p.short}
              </Pill>
            ))}
          </Pills>
        }
      />
      <div className="mt-2.5 space-y-2.5">
        {latest && (
          <Answer
            label={`Вес ${latest.date === today ? 'сегодня' : formatShortDate(latest.date, today)}`}
            side={
              change === undefined ? undefined : change === 0 ? (
                `без изменений ${span}`
              ) : (
                <Change up={change > 0} good={towardsGoal(profile, latest.kg, change)}>
                  {signed(change, 1)} кг {span}
                </Change>
              )
            }
            value={kgText(latest.kg)}
            after={`кг${profile.targetWeightKg !== undefined ? `, цель ${kgText(profile.targetWeightKg)}` : ''}`}
            testId="weight-now"
          />
        )}
        {!writing ? (
          <WideButton icon={Plus} onClick={() => setWriting(true)}>
            Записать вес
          </WideButton>
        ) : (
          <Panel>
            <PanelStrip icon={Scale} title="Записать вес" />
            <form
              className="px-3.5 pt-3 pb-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                void once(save);
              }}
            >
              <div className="grid grid-cols-2 gap-2.5">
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
              <p className="text-note text-muted my-2.5">
                {written
                  ? `За этот день записано ${kgText(written.kg)} кг, тренд ${kgText(written.trend)}. Новый вес заменит старый.`
                  : 'Лучше утром, натощак, в одно время.'}
              </p>
              <Pills>
                <Pill type="submit" disabled={busy} label="Сохранить вес">
                  Сохранить
                </Pill>
                <Pill onClick={closeForm}>Отмена</Pill>
              </Pills>
            </form>
          </Panel>
        )}

        {lastTrend && (
          <Panel>
            <Fold
              icon={(weightPaceKg(trend, today) ?? 0) > 0 ? TrendingUp : TrendingDown}
              title="Тренд и цель"
              answer={<span data-testid="trend-now">{kgText(lastTrend.trend)} кг</span>}
            >
              {(close) => <TrendTray profile={profile} trend={trend} today={today} close={close} />}
            </Fold>
            <div className="px-3.5 pt-2.5 pb-3">
              {shownPoints.length > 0 ? (
                <WeightChart points={shownPoints} targetKg={profile.targetWeightKg} />
              ) : (
                <p className="text-muted text-sm">За этот период взвешиваний нет.</p>
              )}
            </div>
          </Panel>
        )}

        <Panel>
          <PanelStrip icon={Scale} title="Взвешивания" />
          <ul className="divide-border divide-y">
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
                        setWriting(true);
                        scrollPageToTop();
                      }}
                      className="active:bg-pressed flex min-h-[46px] w-full items-center gap-3 px-3.5 text-left transition-colors duration-150"
                    >
                      <span className="text-body flex-1 font-medium">
                        {daysBetween(p.date, today) < 2
                          ? formatDayTitle(p.date, today)
                          : formatLongDate(p.date, today)}
                      </span>
                      <b className="text-base font-semibold">
                        {kgText(p.kg)}
                        <small className="text-note text-muted ml-1 font-normal">кг</small>
                      </b>
                    </button>
                  </SwipeRow>
                </li>
              ))}
          </ul>
          <div className="px-3.5 pt-2 pb-2.5">
            <p className="text-note text-muted">
              Нажмите на запись, чтобы исправить. Свайп влево удаляет.
            </p>
            {trend.length > shownRows && (
              <Button
                variant="link"
                size="sm"
                className="-ml-3.5"
                onClick={() => setShownRows((n) => n + MORE_ROWS)}
              >
                {shownRows === FIRST_ROWS && trend.length <= MORE_ROWS + FIRST_ROWS
                  ? `Все ${trend.length} ${plural(trend.length, 'взвешивание', 'взвешивания', 'взвешиваний')}`
                  : `Показать ещё (${trend.length - shownRows})`}
              </Button>
            )}
          </div>
        </Panel>

        {norms && <ActualTdee profile={profile} norms={norms} today={today} />}
      </div>
    </>
  );
}

const weightPaceKg = (trend: TrendPoint[], today: string) => {
  const pace = weightPace(trend, today);
  return pace.ok ? pace.kgPerWeek : undefined;
};

/** Pace, plan, forecast and the goal weight. */
function TrendTray({
  profile,
  trend,
  today,
  close,
}: {
  profile: Profile;
  trend: TrendPoint[];
  today: string;
  close: () => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [targetText, setTargetText] = useState('');
  const [error, setError] = useState(false);
  const last = trend[trend.length - 1] as TrendPoint;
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
      close();
      toast({ text: 'Целевой вес убран', done: true });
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
    toast({ text: `Целевой вес: ${kgText(v)} кг`, done: true });
  }

  return (
    <>
      <TrayText>
        <span className="mb-1.5 block">
          Темп{' '}
          <b className="text-text font-semibold" data-testid="pace">
            {pace.ok ? `${signed(pace.kgPerWeek)} кг/нед` : '—'}
          </b>
          , план: <span>{plan === 0 ? 'держать вес' : `${signed(plan)} кг/нед`}</span>.
        </span>
        {!pace.ok && (
          <span className="mb-1.5 block">
            Для темпа нужно минимум {PACE_MIN_POINTS} взвешивания за последние 4 недели, первое и
            последнее с разницей не меньше {PACE_MIN_SPAN_DAYS} дней
            {pace.points > 0 ? ` (сейчас: ${pace.points}, разница ${pace.spanDays} дн.)` : ''}.
          </span>
        )}
        {target !== undefined && !editing && (
          <span className="mb-1.5 block" data-testid="forecast">
            {forecastText(forecast, target, last.trend, today)}
          </span>
        )}
        <span className="block">
          Тренд — среднее за 7 дней. Вес за день скачет из-за воды и соли.
        </span>
      </TrayText>
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void saveTarget();
          }}
        >
          <FieldLabel htmlFor="w-target">Целевой вес (пусто — убрать)</FieldLabel>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <TextInput
                id="w-target"
                inputMode="decimal"
                suffix="кг"
                value={targetText}
                onChange={setTargetText}
                invalid={error}
              />
            </div>
            <Pill type="submit">Сохранить</Pill>
          </div>
          <FieldError>
            {error
              ? `Вес от ${INPUT_LIMITS.weightKg.min} до ${INPUT_LIMITS.weightKg.max} кг`
              : undefined}
          </FieldError>
        </form>
      ) : (
        <Pill
          onClick={() => {
            setTargetText(target !== undefined ? kgText(target) : '');
            setEditing(true);
          }}
        >
          {target !== undefined ? 'Изменить целевой вес' : 'Задать целевой вес'}
        </Pill>
      )}
    </>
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
      return 'Цель достигнута.';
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
