import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState, type TouchEvent } from 'react';
import {
  Apple,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers,
  Moon,
  Plus,
  Repeat,
  Save,
  Sun,
  Sunrise,
  Trash2,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { addDays, formatDayTitle } from '../../lib/date';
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

const totalsOf = (entries: LogEntry[]): Totals =>
  sumEntries(entries.map((e) => ({ per100g: e.snapshot.per100g, grams: e.grams })));

function Bar({
  label,
  eaten,
  target,
  missing,
}: {
  label: string;
  eaten: number;
  target: number;
  missing: number;
}) {
  const over = target > 0 && eaten / target > 1.0001;
  return (
    <div className="flex-1">
      <div className="mb-1.5 flex items-baseline justify-between gap-1 text-xs">
        <span className="text-muted">{label}</span>
        <span className={cn('tabular-nums', over && 'text-danger')}>
          {fmtGrams(eaten)}
          {missing > 0 ? '*' : ''}
          <span className="text-muted">/{fmtGrams(target)}</span>
        </span>
      </div>
      <ProgressBar value={eaten} max={target} label={label} />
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
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--color-surface-2)" strokeWidth="9" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke={over ? 'var(--color-danger)' : 'var(--color-chart)'}
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${Math.min(1, share) * c} ${c}`}
        className="transition-[stroke-dasharray] duration-500"
      />
    </svg>
  );
}

function Summary({ totals, norms }: { totals: Totals; norms: Norms | undefined }) {
  const eaten = totals.values.kcal;
  const target = norms?.values.kcal;
  const b = target === undefined ? undefined : balance(target, eaten);
  const incomplete = totals.missing.protein + totals.missing.fat + totals.missing.carbs > 0;
  const isOver = b?.kind === 'over';
  return (
    <Card>
      <div className="flex items-center gap-5">
        <div className="relative size-32 shrink-0">
          <Ring eaten={eaten} target={target} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p
              data-testid="balance"
              className={cn(
                'text-[28px] leading-none font-semibold tracking-tight tabular-nums',
                isOver && 'text-danger',
              )}
            >
              {b ? fmtKcal(b.amount) : '—'}
            </p>
            <p className={cn('mt-1 text-xs', isOver ? 'text-danger' : 'text-muted')}>
              {isOver ? 'Перебор' : 'Осталось'}
            </p>
          </div>
        </div>
        <dl className="grid flex-1 gap-3">
          <div>
            <dt className="text-muted text-xs">Съедено</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {fmtKcal(eaten)} <span className="text-muted text-sm font-normal">ккал</span>
            </dd>
          </div>
          <div>
            <dt className="text-muted text-xs">Цель</dt>
            <dd data-testid="target" className="text-xl font-semibold tabular-nums">
              {fmtKcal(target)} <span className="text-muted text-sm font-normal">ккал</span>
            </dd>
          </div>
        </dl>
      </div>
      {norms && (
        <div className="border-border mt-4 flex gap-4 border-t pt-4">
          <Bar
            label="Белки"
            eaten={totals.values.protein}
            target={norms.values.protein}
            missing={totals.missing.protein}
          />
          <Bar
            label="Жиры"
            eaten={totals.values.fat}
            target={norms.values.fat}
            missing={totals.missing.fat}
          />
          <Bar
            label="Углеводы"
            eaten={totals.values.carbs}
            target={norms.values.carbs}
            missing={totals.missing.carbs}
          />
        </div>
      )}
      {incomplete && (
        <p className="text-muted mt-2 text-xs">
          * у части записей нет данных о БЖУ — сумма неполная
        </p>
      )}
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

function MealIcon({ meal }: { meal: Meal }) {
  const Icon = MEAL_ICONS[meal];
  return (
    <span className="bg-surface-2 text-muted flex size-8 items-center justify-center rounded-lg">
      <Icon className="size-4" aria-hidden="true" />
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
        <h2 className="flex-1 font-semibold">{mealTitle(meal)}</h2>
        {entries.length > 0 && (
          <span className="text-sm font-medium tabular-nums">
            {fmtKcal(totals.values.kcal)} <span className="text-muted font-normal">ккал</span>
          </span>
        )}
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
                    className="border-border flex min-h-14 items-center gap-3 border-t py-2"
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
                    <span className="shrink-0 text-[15px] font-medium tabular-nums">
                      {fmtKcal(s.kcal)}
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
          'text-accent flex min-h-11 items-center gap-1.5 text-sm font-medium',
          entries.length > 0 && 'border-border border-t',
        )}
      >
        <Plus className="size-4" aria-hidden="true" />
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
      <div className="mb-3 flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Предыдущий день"
          onClick={() => go(addDays(date, -1))}
        >
          <ChevronLeft className="size-6" aria-hidden="true" />
        </Button>
        <div className="flex-1 text-center">
          <h1 className="text-xl font-semibold tracking-tight first-letter:uppercase">
            {formatDayTitle(date, today)}
          </h1>
          {date !== today && (
            <button
              type="button"
              className="text-accent text-xs font-medium"
              onClick={() => go(today)}
            >
              Вернуться к сегодня
            </button>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Следующий день"
          onClick={() => go(addDays(date, 1))}
        >
          <ChevronRight className="size-6" aria-hidden="true" />
        </Button>
        <Menu label="Действия с днём">
          <MenuItem icon={<Copy />} onSelect={() => setDayMenu(true)}>
            Копировать день…
          </MenuItem>
        </Menu>
      </div>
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

      {entries && <Summary totals={totalsOf(entries)} norms={norms} />}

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
