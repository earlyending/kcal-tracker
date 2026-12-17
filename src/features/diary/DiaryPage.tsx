import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState, type TouchEvent } from 'react';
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
import { Card } from '../../ui/controls';
import { useToast } from '../../ui/Toast';
import { useProfileData } from '../profile/useProfileData';
import { diaryQuery, mealTitle, useDiaryParams } from './diaryParams';
import { MacroLine } from './nutrientsView';
import { fmtGrams, fmtKcal, fmtMacro } from './fmt';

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
  const ratio = target > 0 ? eaten / target : 0;
  const over = ratio > 1.0001;
  return (
    <div className="flex-1">
      <div className="mb-1 flex items-baseline justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className={`tabular-nums ${over ? 'text-danger' : ''}`}>
          {fmtMacro(eaten)}
          {missing > 0 ? '*' : ''} / {fmtGrams(target)}
        </span>
      </div>
      <div className="bg-surface-2 h-2 overflow-hidden rounded-full" role="presentation">
        <div
          className={`h-full rounded-full ${over ? 'bg-danger' : 'bg-accent'}`}
          style={{ width: `${Math.min(100, ratio * 100)}%` }}
        />
      </div>
    </div>
  );
}

function Summary({ totals, norms }: { totals: Totals; norms: Norms | undefined }) {
  const eaten = totals.values.kcal;
  const target = norms?.values.kcal;
  const b = target === undefined ? undefined : balance(target, eaten);
  const incomplete = totals.missing.protein + totals.missing.fat + totals.missing.carbs > 0;
  return (
    <Card>
      <div className="mb-3 grid grid-cols-3 text-center">
        <div>
          <p className="text-muted text-xs">Съедено</p>
          <p className="text-xl font-bold tabular-nums">{fmtKcal(eaten)}</p>
        </div>
        <div>
          <p className="text-muted text-xs">Цель</p>
          <p data-testid="target" className="text-xl font-bold tabular-nums">
            {fmtKcal(target)}
          </p>
        </div>
        <div>
          <p className={`text-xs ${b?.kind === 'over' ? 'text-danger' : 'text-muted'}`}>
            {b?.kind === 'over' ? 'Перебор' : 'Осталось'}
          </p>
          <p
            data-testid="balance"
            className={`text-xl font-bold tabular-nums ${b?.kind === 'over' ? 'text-danger' : 'text-ok'}`}
          >
            {b ? fmtKcal(b.amount) : '—'}
          </p>
        </div>
      </div>
      {norms && (
        <div className="flex gap-3">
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
    <div className="border-border mt-2 flex flex-wrap items-center gap-2 border-t pt-2">
      <label className="text-muted text-sm" htmlFor="copy-date">
        На дату
      </label>
      <input
        id="copy-date"
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="bg-surface-2 border-border min-h-11 rounded-lg border px-2"
      />
      <button
        type="button"
        className="text-accent min-h-11 px-2 font-semibold"
        onClick={() => date && onCopy(date)}
      >
        Копировать
      </button>
      <button type="button" className="text-muted min-h-11 px-2" onClick={onCancel}>
        Отмена
      </button>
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
      className="flex w-full items-center gap-2 py-1"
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
        className="bg-surface-2 border-border min-h-11 min-w-0 flex-1 rounded-lg border px-2"
      />
      <button
        type="submit"
        disabled={!name.trim()}
        className="bg-accent min-h-11 rounded-lg px-3 text-white disabled:opacity-50"
      >
        Сохранить
      </button>
      <button type="button" className="text-muted min-h-11 px-2" onClick={onCancel}>
        Отмена
      </button>
    </form>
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
  const [menu, setMenu] = useState(false);
  const [copying, setCopying] = useState(false);
  const [savingSet, setSavingSet] = useState(false);
  const totals = totalsOf(entries);

  async function saveAsSet(name: string) {
    setSavingSet(false);
    setMenu(false);
    const set = await saveSet(db, { name, items: itemsFromEntries(entries) });
    toast({ text: `Набор сохранён: «${set.name}» (${set.items.length})` });
  }

  async function repeatYesterday() {
    setMenu(false);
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
    setMenu(false);
    const removed = await clearMeal(db, date, meal);
    toast({
      text: `Очищено: ${mealTitle(meal)} (${removed.length})`,
      actionLabel: 'Отменить',
      onAction: () => void restoreEntries(db, removed),
    });
  }

  async function copyTo(target: string) {
    setCopying(false);
    setMenu(false);
    const n = await copyEntries(db, { date, meal }, { date: target, meal });
    toast({ text: `Скопировано записей: ${n} → ${formatDayTitle(target, today)}` });
  }

  return (
    <Card noDaySwipe={entries.length > 0}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-semibold">{mealTitle(meal)}</h2>
        {entries.length > 0 && (
          <span className="text-muted text-sm tabular-nums">
            {fmtKcal(totals.values.kcal)} ккал
          </span>
        )}
        <button
          type="button"
          aria-label={`Действия: ${mealTitle(meal)}`}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
          className="text-muted min-h-11 min-w-11 text-xl"
        >
          ⋯
        </button>
      </div>
      {menu && (
        <div className="border-border mt-1 flex flex-col items-start border-t pt-1">
          <button
            type="button"
            className="text-accent min-h-11"
            onClick={() => void repeatYesterday()}
          >
            Повторить как вчера
          </button>
          {entries.length > 0 && (
            <button type="button" className="text-accent min-h-11" onClick={() => setCopying(true)}>
              Копировать на дату…
            </button>
          )}
          {entries.length > 0 && (
            <button
              type="button"
              className="text-accent min-h-11"
              onClick={() => setSavingSet(true)}
            >
              Сохранить как набор…
            </button>
          )}
          <Link
            to={`/sets${diaryQuery(date, meal)}`}
            className="text-accent flex min-h-11 items-center"
          >
            Добавить набор…
          </Link>
          {entries.length > 0 && (
            <button type="button" className="text-danger min-h-11" onClick={() => void clearAll()}>
              Очистить всё
            </button>
          )}
          <Link
            to={`/quick${diaryQuery(date, meal)}`}
            className="text-accent flex min-h-11 items-center"
          >
            Быстрая запись (только калории)
          </Link>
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
        </div>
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
                    className="border-border flex min-h-12 items-center gap-3 border-t py-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{e.snapshot.name}</span>
                      <span className="text-muted block text-xs">
                        {e.quick ? 'быстрая запись' : (e.amountLabel ?? `${fmtGrams(e.grams)} г`)}
                        {e.quick ? '' : ' · '}
                        {!e.quick && (
                          <MacroLine n={{ protein: s.protein, fat: s.fat, carbs: s.carbs }} />
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{fmtKcal(s.kcal)}</span>
                  </Link>
                </SwipeRow>
              </li>
            );
          })}
        </ul>
      )}
      <Link
        to={`/add${diaryQuery(date, meal)}`}
        className="text-accent mt-1 flex min-h-11 items-center text-sm"
      >
        + Добавить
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
        <button
          type="button"
          aria-label="Предыдущий день"
          onClick={() => go(addDays(date, -1))}
          className="text-accent min-h-11 min-w-11 text-2xl"
        >
          ‹
        </button>
        <h1 className="flex-1 text-center text-xl font-bold first-letter:uppercase">
          {formatDayTitle(date, today)}
        </h1>
        <button
          type="button"
          aria-label="Следующий день"
          onClick={() => go(addDays(date, 1))}
          className="text-accent min-h-11 min-w-11 text-2xl"
        >
          ›
        </button>
      </div>
      <div className="mb-3 flex justify-center gap-4 text-sm">
        {date !== today && (
          <button type="button" className="text-accent min-h-9" onClick={() => go(today)}>
            Сегодня
          </button>
        )}
        <button
          type="button"
          className="text-muted min-h-9"
          aria-expanded={dayMenu}
          onClick={() => setDayMenu(!dayMenu)}
        >
          Копировать день…
        </button>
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
