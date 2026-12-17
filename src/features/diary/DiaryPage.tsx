import { useLiveQuery } from 'dexie-react-hooks';
import { BackupReminder } from '../backup/BackupReminder';
import { WaterCard } from '../water/WaterCard';
import { waterGoalMl } from '../../lib/nutrition/water';
import { useRef, useState, type TouchEvent } from 'react';
import {
  Apple,
  CalendarCheck,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers,
  Moon,
  Pill,
  Plus,
  Repeat,
  Save,
  Sun,
  Sunrise,
  Target,
  Trash2,
  Utensils,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { addDays, formatDayTitle, formatLongDate } from '../../lib/date';
import { db } from '../../lib/db/db';
import {
  MEALS,
  clearMeal,
  copyEntries,
  deleteEntry,
  entriesForDay,
  restoreEntries,
  restoreEntry,
} from '../../lib/db/diaryRepo';
import { itemsFromEntries, saveSet } from '../../lib/db/setRepo';
import { SwipeRow } from '../../ui/SwipeRow';
import type { LogEntry, Meal } from '../../lib/db/types';
import { balance, sumEntries, type Totals } from '../../lib/nutrition/entries';
import { computeNorms, type Norms } from '../../lib/nutrition/norms';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { inputClass } from '../../ui/buttonVariants';
import { Card, ProgressBar } from '../../ui/controls';
import { Menu, MenuItem, MenuLink, MenuSeparator } from '../../ui/menu';
import { useToast } from '../../ui/Toast';
import { useProfileData } from '../profile/useProfileData';
import { diaryQuery, mealTitle, useDiaryParams } from './diaryParams';
import { MacroLine } from './nutrientsView';
import { fmtGrams, fmtKcal } from './fmt';

/** «запись / записи / записей» */
const plural = (n: number) => {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return 'запись';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'записи';
  return 'записей';
};

/** Small line above the day title: the weekday and date when the title is «Сегодня»/«Вчера»/«Завтра». */
function daySubtitle(date: string, today: string): string {
  const title = formatDayTitle(date, today);
  if (title.includes(',')) return 'Дневник';
  const [y, m, d] = date.split('-').map(Number);
  const weekday = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1).toLocaleDateString('ru-RU', {
    weekday: 'long',
  });
  return `${weekday}, ${formatLongDate(date, today)}`;
}

const totalsOf = (entries: LogEntry[]): Totals =>
  sumEntries(entries.map((e) => ({ per100g: e.snapshot.per100g, grams: e.grams })));

function Bar({
  label,
  eaten,
  target,
  missing,
  dot,
  bar,
}: {
  label: string;
  eaten: number;
  target: number;
  missing: number;
  /** Tailwind classes for the colour dot and the bar fill */
  dot: string;
  bar: string;
}) {
  const over = target > 0 && eaten / target > 1.0001;
  return (
    <div className="min-w-0 flex-1">
      <div className="text-muted mb-1 flex items-center gap-1.5 text-xs">
        <span className={cn('size-1.5 rounded-full', dot)} aria-hidden="true" />
        {label}
      </div>
      <p className={cn('mb-2 text-[15px] font-semibold tabular-nums', over && 'text-danger')}>
        {fmtGrams(eaten)}
        {missing > 0 ? '*' : ''}
        <span className="text-muted text-xs font-normal"> / {fmtGrams(target)} г</span>
      </p>
      <ProgressBar value={eaten} max={target} label={label} color={bar} />
    </div>
  );
}

/** Calories ring: the filled part is what was eaten; red once over the goal. */
function Ring({ eaten, target }: { eaten: number; target: number | undefined }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const share = target ? eaten / target : 0;
  const over = share > 1.0001;
  return (
    <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true">
      <defs>
        <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4a6fe0" />
          <stop offset="100%" stopColor="#a5b8f0" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(255 255 255 / 0.07)" strokeWidth="10" />
      {share > 0 && (
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={over ? 'var(--color-danger)' : 'url(#ring-grad)'}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${Math.min(1, share) * c} ${c}`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
          style={{
            filter: `drop-shadow(0 0 6px ${over ? 'rgb(248 113 113 / 0.45)' : 'rgb(107 134 214 / 0.55)'})`,
          }}
        />
      )}
    </svg>
  );
}

function Summary({
  totals,
  norms,
  date,
}: {
  totals: Totals;
  norms: Norms | undefined;
  date: string;
}) {
  const eaten = totals.values.kcal;
  const target = norms?.values.kcal;
  const b = target === undefined ? undefined : balance(target, eaten);
  const incomplete = totals.missing.protein + totals.missing.fat + totals.missing.carbs > 0;
  const isOver = b?.kind === 'over';
  return (
    <Card className="from-primary/25 via-surface to-surface bg-gradient-to-br">
      <div className="flex items-center gap-5">
        <div className="relative size-[136px] shrink-0">
          <Ring eaten={eaten} target={target} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p
              data-testid="balance"
              className={cn(
                'text-[30px] leading-none font-bold tracking-tight tabular-nums',
                isOver && 'text-danger',
              )}
            >
              {b ? fmtKcal(b.amount) : '—'}
            </p>
            <p className={cn('mt-1.5 text-xs', isOver ? 'text-danger' : 'text-muted')}>
              {isOver ? 'Перебор' : 'Осталось'}
            </p>
          </div>
        </div>
        <dl className="grid flex-1 gap-3.5">
          <div>
            <dt className="text-muted flex items-center gap-1.5 text-xs">
              <Utensils className="size-3.5 text-amber-300" aria-hidden="true" />
              Съедено
            </dt>
            <dd className="text-xl font-semibold tabular-nums">
              {fmtKcal(eaten)} <span className="text-muted text-sm font-normal">ккал</span>
            </dd>
          </div>
          <div>
            <dt className="text-muted flex items-center gap-1.5 text-xs">
              <Target className="text-accent size-3.5" aria-hidden="true" />
              Цель
            </dt>
            <dd data-testid="target" className="text-xl font-semibold tabular-nums">
              {fmtKcal(target)} <span className="text-muted text-sm font-normal">ккал</span>
            </dd>
          </div>
        </dl>
      </div>
      {norms && (
        <div className="mt-4 flex gap-4 border-t border-white/[0.07] pt-4">
          <Bar
            label="Белки"
            eaten={totals.values.protein}
            target={norms.values.protein}
            missing={totals.missing.protein}
            dot="bg-protein"
            bar="bg-protein"
          />
          <Bar
            label="Жиры"
            eaten={totals.values.fat}
            target={norms.values.fat}
            missing={totals.missing.fat}
            dot="bg-fat"
            bar="bg-fat"
          />
          <Bar
            label="Углеводы"
            eaten={totals.values.carbs}
            target={norms.values.carbs}
            missing={totals.missing.carbs}
            dot="bg-carbs"
            bar="bg-carbs"
          />
        </div>
      )}
      {incomplete && (
        <p className="text-muted mt-2 text-xs">
          * у части записей нет данных о БЖУ — сумма неполная
        </p>
      )}
      <Link
        to={`/micros${diaryQuery(date)}`}
        className="text-muted active:text-text -mb-1 mt-3 flex min-h-11 items-center gap-2 border-t border-white/[0.07] pt-1 text-sm"
      >
        <Pill className="size-4 text-emerald-300" aria-hidden="true" />
        <span className="text-text flex-1">Витамины и минералы</span>
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </Card>
  );
}

function CopyTo({
  onCopy,
  onCancel,
  defaultDate,
}: {
  onCopy: (date: string) => void;
  onCancel: () => void;
  defaultDate: string;
}) {
  const [date, setDate] = useState(defaultDate);
  return (
    <div className="border-border mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
      <label className="text-muted text-sm" htmlFor="copy-date">
        На дату
      </label>
      <input
        id="copy-date"
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className={cn(inputClass(), 'min-h-11 w-auto flex-1')}
      />
      <Button onClick={() => date && onCopy(date)}>Копировать</Button>
      <Button variant="ghost" onClick={onCancel}>
        Отмена
      </Button>
    </div>
  );
}

function SaveSetForm({
  defaultName,
  onSave,
  onCancel,
}: {
  defaultName: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(defaultName);
  return (
    <form
      className="border-border mt-3 flex w-full items-center gap-2 border-t pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSave(name);
      }}
    >
      <input
        aria-label="Название набора"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onFocus={(e) => e.target.select()}
        className={cn(inputClass(), 'min-h-11 min-w-0 flex-1')}
      />
      <Button type="submit" disabled={!name.trim()}>
        Сохранить
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        Отмена
      </Button>
    </form>
  );
}

const MEAL_ICONS: Record<Meal, LucideIcon> = {
  breakfast: Sunrise,
  lunch: Sun,
  dinner: Moon,
  snack: Apple,
};

const MEAL_TINT: Record<Meal, string> = {
  breakfast: 'bg-amber-400/12 text-amber-300',
  lunch: 'bg-orange-400/12 text-orange-300',
  dinner: 'bg-indigo-400/15 text-indigo-300',
  snack: 'bg-emerald-400/12 text-emerald-300',
};

function MealIcon({ meal }: { meal: Meal }) {
  const Icon = MEAL_ICONS[meal];
  return (
    <span
      className={cn(
        'flex size-9 items-center justify-center rounded-xl ring-1 ring-white/[0.06] ring-inset',
        MEAL_TINT[meal],
      )}
    >
      <Icon className="duotone size-[18px]" aria-hidden="true" />
    </span>
  );
}

function MealSection({
  meal,
  entries,
  date,
  today,
}: {
  meal: Meal;
  entries: LogEntry[];
  date: string;
  today: string;
}) {
  const toast = useToast();
  const [copying, setCopying] = useState(false);
  const [savingSet, setSavingSet] = useState(false);
  const totals = totalsOf(entries);

  async function saveAsSet(name: string) {
    setSavingSet(false);
    const set = await saveSet(db, { name, items: itemsFromEntries(entries) });
    toast({ text: `Набор сохранён: «${set.name}» (${set.items.length})` });
  }

  async function repeatYesterday() {
    const n = await copyEntries(db, { date: addDays(date, -1), meal }, { date, meal });
    toast({
      text: n > 0 ? `Добавлено записей: ${n}` : `Вчера в «${mealTitle(meal)}» ничего не было`,
    });
  }

  async function removeEntry(entry: LogEntry) {
    const deleted = await deleteEntry(db, entry.id);
    if (deleted) {
      toast({
        text: `Удалено: ${deleted.snapshot.name}`,
        actionLabel: 'Отменить',
        onAction: () => void restoreEntry(db, deleted),
      });
    }
  }

  async function clearAll() {
    const removed = await clearMeal(db, date, meal);
    toast({
      text: `Очищено: ${mealTitle(meal)} (${removed.length})`,
      actionLabel: 'Отменить',
      onAction: () => void restoreEntries(db, removed),
    });
  }

  async function copyTo(target: string) {
    setCopying(false);
    const n = await copyEntries(db, { date, meal }, { date: target, meal });
    toast({ text: `Скопировано записей: ${n} → ${formatDayTitle(target, today)}` });
  }

  return (
    <Card noDaySwipe={entries.length > 0} className="pb-2">
      <div className="-mt-1 flex items-center gap-3">
        <MealIcon meal={meal} />
        <div className="min-w-0 flex-1">
          <h2 className="leading-tight font-semibold">{mealTitle(meal)}</h2>
          <p className="text-muted text-xs tabular-nums">
            {entries.length > 0 ? (
              <>
                <span className="text-text font-medium">{fmtKcal(totals.values.kcal)}</span> ккал ·{' '}
                {entries.length} {plural(entries.length)}
              </>
            ) : (
              'пока пусто'
            )}
          </p>
        </div>
        <Menu label={`Действия: ${mealTitle(meal)}`}>
          <MenuItem icon={<Repeat />} onSelect={() => void repeatYesterday()}>
            Повторить как вчера
          </MenuItem>
          {entries.length > 0 && (
            <MenuItem icon={<CalendarPlus />} onSelect={() => setCopying(true)}>
              Копировать на дату…
            </MenuItem>
          )}
          {entries.length > 0 && (
            <MenuItem icon={<Save />} onSelect={() => setSavingSet(true)}>
              Сохранить как набор…
            </MenuItem>
          )}
          <MenuLink icon={<Layers />} to={`/sets${diaryQuery(date, meal)}`}>
            Добавить набор…
          </MenuLink>
          <MenuLink icon={<Zap />} to={`/quick${diaryQuery(date, meal)}`}>
            Быстрая запись (только калории)
          </MenuLink>
          {entries.length > 0 && (
            <>
              <MenuSeparator />
              <MenuItem icon={<Trash2 />} destructive onSelect={() => void clearAll()}>
                Очистить всё
              </MenuItem>
            </>
          )}
        </Menu>
      </div>
      {savingSet && (
        <SaveSetForm
          defaultName={`Мой ${mealTitle(meal).toLowerCase()}`}
          onSave={(n) => void saveAsSet(n)}
          onCancel={() => setSavingSet(false)}
        />
      )}
      {copying && (
        <CopyTo
          defaultDate={addDays(date, 1)}
          onCopy={(d) => void copyTo(d)}
          onCancel={() => setCopying(false)}
        />
      )}
      {entries.length > 0 && (
        <ul className="mt-1">
          {entries.map((e) => {
            const s = sumEntries([{ per100g: e.snapshot.per100g, grams: e.grams }]).values;
            return (
              <li key={e.id}>
                <SwipeRow label={e.snapshot.name} onDelete={() => void removeEntry(e)}>
                  <Link
                    to={`/entry/${e.id}`}
                    className="flex min-h-14 items-center gap-3 border-t border-white/[0.06] py-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]">{e.snapshot.name}</span>
                      <span className="text-muted block text-xs">
                        {e.quick ? 'быстрая запись' : (e.amountLabel ?? `${fmtGrams(e.grams)} г`)}
                        {e.quick ? '' : ' · '}
                        {!e.quick && (
                          <MacroLine n={{ protein: s.protein, fat: s.fat, carbs: s.carbs }} />
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[15px] font-semibold tabular-nums">
                      {fmtKcal(s.kcal)}
                      <span className="text-muted block text-[10px] font-normal">ккал</span>
                    </span>
                  </Link>
                </SwipeRow>
              </li>
            );
          })}
        </ul>
      )}
      <Link
        to={`/add${diaryQuery(date, meal)}`}
        className={cn(
          'text-accent flex min-h-11 items-center gap-2 text-sm font-medium',
          entries.length > 0 && 'border-t border-white/[0.06]',
        )}
      >
        <span className="bg-primary/25 flex size-6 items-center justify-center rounded-full">
          <Plus className="size-3.5" style={{ strokeWidth: 2.5 }} aria-hidden="true" />
        </span>
        Добавить
      </Link>
    </Card>
  );
}

export function DiaryPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { date, today } = useDiaryParams();
  const profile = useProfileData();
  const entries = useLiveQuery(() => entriesForDay(db, date), [date]);
  const [dayMenu, setDayMenu] = useState(false);
  const touch = useRef<{ x: number; y: number }>(undefined);

  const normsResult =
    profile.status === 'ready' && profile.profile
      ? computeNorms(profile.profile, profile.weightKg, today)
      : undefined;
  const norms = normsResult?.ok ? normsResult.norms : undefined;

  const go = (d: string) =>
    void navigate(`/${d === today ? '' : diaryQuery(d)}`, { replace: true });

  function onTouchStart(e: TouchEvent) {
    // Meal cards belong to their rows (swipe-to-delete): the day changes only from the top area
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

  async function copyDay(target: string) {
    setDayMenu(false);
    const n = await copyEntries(db, { date }, { date: target });
    toast({ text: `Скопировано записей: ${n} → ${formatDayTitle(target, today)}` });
  }

  const byMeal = (meal: Meal) => (entries ?? []).filter((e) => e.meal === meal);

  return (
    <section onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="mb-4 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-muted text-xs font-medium tracking-wide uppercase">
            {daySubtitle(date, today)}
          </p>
          <h1 className="text-[28px] leading-tight font-bold tracking-tight first-letter:uppercase">
            {formatDayTitle(date, today)}
          </h1>
        </div>
        <div className="glass flex rounded-xl p-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-[10px]"
            aria-label="Предыдущий день"
            onClick={() => go(addDays(date, -1))}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-[10px]"
            aria-label="Следующий день"
            onClick={() => go(addDays(date, 1))}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </Button>
        </div>
        <Menu label="Действия с днём">
          <MenuItem icon={<Copy />} onSelect={() => setDayMenu(true)}>
            Копировать день…
          </MenuItem>
        </Menu>
      </div>
      {date !== today && (
        <button
          type="button"
          className="bg-primary/20 text-accent animate-rise -mt-2 mb-3 inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
          onClick={() => go(today)}
        >
          <CalendarCheck className="size-3.5" aria-hidden="true" />
          Вернуться к сегодня
        </button>
      )}
      {dayMenu && (
        <Card>
          <p className="text-sm">Скопировать все записи этого дня:</p>
          <CopyTo
            defaultDate={date === today ? addDays(date, 1) : today}
            onCopy={(d) => void copyDay(d)}
            onCancel={() => setDayMenu(false)}
          />
        </Card>
      )}

      {date === today && <BackupReminder />}
      {entries && <Summary totals={totalsOf(entries)} norms={norms} date={date} />}
      {profile.status === 'ready' && profile.profile && (
        <WaterCard date={date} goalMl={waterGoalMl(profile.profile)} />
      )}

      {MEALS.map((m) => (
        <MealSection
          key={m.value}
          meal={m.value}
          entries={byMeal(m.value)}
          date={date}
          today={today}
        />
      ))}
    </section>
  );
}
