import { CalendarPlus, Ellipsis, Layers, Plus, Repeat2, Trash2 } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { addDays } from '../../lib/date';
import { db } from '../../lib/db/db';
import {
  clearMeal,
  copyEntries,
  deleteEntry,
  restoreEntries,
  restoreEntry,
} from '../../lib/db/diaryRepo';
import { itemsFromEntries, saveSet } from '../../lib/db/setRepo';
import type { LogEntry, Meal, Nutrients } from '../../lib/db/types';
import { formatGrouped } from '../../lib/format';
import { scaleNutrients } from '../../lib/nutrition/entries';
import { cn } from '../../ui/cn';
import { LineContent } from '../../ui/Line';
import { Menu, MenuItem, MenuNote, MenuSeparator } from '../../ui/menu';
import { Panel } from '../../ui/Panel';
import { revealInPage } from '../../ui/scroll';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { copiedToast, undoCopy } from './copied';
import { wholeGrams } from './dayWords';
import { diaryQuery, mealTitle } from './diaryParams';
import { MEAL_ICONS } from './meals';
import { CopyToForm, SaveSetForm } from './trayForms';

/** Columns of a food and of «За день»: the amount, Б, Ж and У under the kcal. */
export const FOOD_GRID =
  'grid grid-cols-[minmax(0,1fr)_52px_50px_56px] gap-x-1 px-3.5 narrow:grid-cols-[minmax(0,1fr)_48px_46px_52px] narrow:gap-x-0.5';

/** Three cells of FOOD_GRID; «—» where the product has no data. */
export function MacroCells({ n }: { n: Pick<Nutrients, 'protein' | 'fat' | 'carbs'> }) {
  return [['Б', n.protein] as const, ['Ж', n.fat] as const, ['У', n.carbs] as const].map(
    ([letter, grams]) => (
      <span key={letter} className="text-muted text-right text-sm leading-[1.45] whitespace-nowrap">
        <span className="text-axis mr-1">{letter}</span>
        {wholeGrams(grams)}
      </span>
    ),
  );
}

function FoodRow({ entry }: { entry: LogEntry }) {
  const n = scaleNutrients(entry.snapshot.per100g, entry.grams);
  const amount = entry.quick
    ? 'быстрая запись'
    : (entry.amountLabel ?? `${formatGrouped(entry.grams)} г`);
  const known = n.protein !== undefined || n.fat !== undefined || n.carbs !== undefined;
  return (
    <Link
      to={`/entry/${entry.id}`}
      className={cn(FOOD_GRID, 'active:bg-pressed py-2 transition-colors duration-150')}
    >
      <span className="text-body col-span-3 leading-[1.3] font-medium text-pretty wrap-anywhere">
        {entry.snapshot.name}
      </span>
      <b className="text-right text-base leading-tight font-semibold">
        {n.kcal === undefined ? '—' : formatGrouped(n.kcal)}
        <span className="sr-only"> ккал</span>
      </b>
      <span
        className={cn(
          'text-muted text-sm leading-[1.45]',
          entry.quick && !known && 'col-span-full',
        )}
      >
        {amount.replace(/ (?=\S+$)/, '\u00a0')}
      </span>
      {(known || !entry.quick) && <MacroCells n={n} />}
    </Link>
  );
}

/** The name of a meal with «⋯» after it: everything rare is in its menu, the forms open under this strip. */
function MealStrip({
  meal,
  entries,
  date,
  today,
  kcal,
  line,
}: {
  meal: Meal;
  entries: LogEntry[];
  date: string;
  today: string;
  kcal: string;
  line: string;
}) {
  const toast = useToast();
  const [form, setForm] = useState<'copy' | 'set'>();
  const [busy, once] = useOnce();
  const strip = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const title = mealTitle(meal);
  const close = () => setForm(undefined);

  useLayoutEffect(() => {
    if (form && strip.current && box.current) revealInPage(strip.current, box.current);
  }, [form]);

  async function repeatYesterday() {
    const copies = await copyEntries(db, { date: addDays(date, -1), meal }, { date, meal });
    if (copies.length === 0) {
      toast({ text: `Накануне в «${title}» ничего не было` });
      return;
    }
    toast({ done: true, text: `Добавлено записей: ${copies.length}`, ...undoCopy(copies) });
  }

  async function copyTo(target: string) {
    close();
    toast(
      copiedToast(await copyEntries(db, { date, meal }, { date: target, meal }), target, today),
    );
  }

  async function saveAsSet(name: string) {
    close();
    const set = await saveSet(db, { name, items: itemsFromEntries(entries) });
    toast({ done: true, text: `Набор сохранён: «${set.name}» (${set.items.length})` });
  }

  async function clearAll() {
    close();
    const removed = await clearMeal(db, date, meal);
    toast({
      done: true,
      text: `Очищено: ${title} (${removed.length})`,
      actionLabel: 'Отменить',
      onAction: () => void restoreEntries(db, removed),
    });
  }

  return (
    <div>
      <h2
        ref={strip}
        className="has-[button:active]:bg-pressed has-[[data-state=open]]:bg-pressed flex items-center pr-3.5 transition-colors duration-150"
      >
        <Menu
          label={`${title}: действия`}
          align="start"
          alignOffset={36}
          trigger={
            <button
              type="button"
              aria-label={`${title}: действия`}
              className="narrow:gap-2 flex min-h-11 min-w-0 flex-1 items-center gap-3 pl-3.5 text-left"
            >
              <LineContent
                icon={MEAL_ICONS[meal]}
                tint={meal}
                title={title}
                arrow={
                  <Ellipsis
                    className="text-muted -ml-0.5 size-[18px] shrink-0 self-center"
                    aria-hidden="true"
                  />
                }
              />
            </button>
          }
        >
          <MenuNote>{line}</MenuNote>
          <MenuItem icon={<CalendarPlus />} onSelect={() => setForm('copy')}>
            Копировать на другой день
          </MenuItem>
          <MenuItem icon={<Layers />} onSelect={() => setForm('set')}>
            Сохранить как набор
          </MenuItem>
          <MenuItem icon={<Repeat2 />} onSelect={() => !busy && void once(repeatYesterday)}>
            {date === today ? 'Добавить как вчера' : 'Добавить как накануне'}
          </MenuItem>
          <MenuSeparator />
          <MenuItem icon={<Trash2 />} destructive onSelect={() => void clearAll()}>
            Очистить {title.toLowerCase()}
          </MenuItem>
        </Menu>
        <b className="narrow:text-body shrink-0 pl-2 text-base font-semibold">
          {kcal}
          <span className="sr-only"> ккал</span>
        </b>
      </h2>
      {form && (
        <div ref={box} className="bg-pressed border-border border-t px-3.5 pt-2.5 pb-3">
          {form === 'copy' ? (
            <CopyToForm
              label={`${title}: копировать на дату`}
              defaultDate={addDays(date, 1)}
              onCopy={(d) => void copyTo(d)}
              onCancel={close}
            />
          ) : (
            <SaveSetForm
              defaultName={`Мой ${title.toLowerCase()}`}
              onSave={(name) => void saveAsSet(name)}
              onCancel={close}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** A meal with its foods, always in sight; one action under them, the rare ones behind «⋯». */
export function MealPanel({
  meal,
  entries,
  date,
  today,
  kcal,
  line,
}: {
  meal: Meal;
  entries: LogEntry[];
  date: string;
  today: string;
  kcal: number;
  /** The quiet line of the menu, see mealLine() */
  line: string;
}) {
  const toast = useToast();

  async function removeEntry(entry: LogEntry) {
    const deleted = await deleteEntry(db, entry.id);
    if (!deleted) return;
    toast({
      done: true,
      text: `Удалено: ${deleted.snapshot.name}`,
      actionLabel: 'Отменить',
      onAction: () => void restoreEntry(db, deleted),
    });
  }

  return (
    <Panel noDaySwipe>
      <MealStrip
        meal={meal}
        entries={entries}
        date={date}
        today={today}
        kcal={formatGrouped(kcal)}
        line={line}
      />
      <ul className="divide-border divide-y">
        {entries.map((e) => (
          <li key={e.id}>
            <SwipeRow label={e.snapshot.name} onDelete={() => void removeEntry(e)}>
              <FoodRow entry={e} />
            </SwipeRow>
          </li>
        ))}
      </ul>
      <Link
        to={`/add${diaryQuery(date, meal)}`}
        aria-label={`Добавить продукт в ${mealTitle(meal).toLowerCase()}`}
        className="text-accent text-body active:bg-pressed flex min-h-11 items-center gap-2 px-3.5 font-medium transition-colors duration-150"
      >
        <Plus className="size-[18px] shrink-0" aria-hidden="true" />
        Добавить продукт
      </Link>
    </Panel>
  );
}

/** Meals without foods stand together, one low row each; the whole row opens «Добавить». «не записан»: its time is over. */
export function EmptyMeals({
  meals,
  isOver,
  date,
}: {
  meals: readonly Meal[];
  isOver: (meal: Meal) => boolean;
  date: string;
}) {
  if (meals.length === 0) return null;
  return (
    <Panel dashed>
      {meals.map((meal) => (
        <h2 key={meal}>
          <Link
            to={`/add${diaryQuery(date, meal)}`}
            aria-label={`${mealTitle(meal)}${isOver(meal) ? ' не записан' : ''}: добавить продукт`}
            className="active:bg-pressed narrow:gap-2 flex min-h-11 items-center gap-3 px-3.5 transition-colors duration-150"
          >
            <LineContent
              icon={MEAL_ICONS[meal]}
              tint={meal}
              title={mealTitle(meal)}
              note={isOver(meal) ? 'не записан' : undefined}
            />
            <Plus className="text-accent size-5 shrink-0" aria-hidden="true" />
          </Link>
        </h2>
      ))}
    </Panel>
  );
}
