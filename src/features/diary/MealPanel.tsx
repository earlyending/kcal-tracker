import { useState } from 'react';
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
import { Fold, TrayText } from '../../ui/Fold';
import { Panel } from '../../ui/Panel';
import { Pill, Pills } from '../../ui/Pills';
import { SCROLL_TARGET } from '../../ui/scroll';
import { SwipeRow } from '../../ui/SwipeRow';
import { useToast } from '../../ui/Toast';
import { useOnce } from '../../ui/useOnce';
import { copiedToast, undoCopy } from './copied';
import { wholeGrams } from './dayWords';
import { diaryQuery, mealTitle } from './diaryParams';
import { MEAL_ICONS, mealPanelId } from './meals';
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

type MealProps = { meal: Meal; entries: LogEntry[]; date: string; today: string };

/** Everything that can be done with a meal. The frequent three are in the lower row, «Очистить» is far from the finger. */
function MealTray({
  meal,
  entries,
  date,
  today,
  line,
  close,
}: MealProps & { line?: string; close: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState<'copy' | 'set'>();
  const [busy, once] = useOnce();
  const title = mealTitle(meal);
  const back = () => setForm(undefined);

  async function repeatYesterday() {
    const copies = await copyEntries(db, { date: addDays(date, -1), meal }, { date, meal });
    if (copies.length === 0) {
      toast({ text: `Накануне в «${title}» ничего не было` });
      return;
    }
    toast({ text: `Добавлено записей: ${copies.length}`, ...undoCopy(copies) });
    close();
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
    toast({ text: `Набор сохранён: «${set.name}» (${set.items.length})` });
  }

  async function clearAll() {
    close();
    const removed = await clearMeal(db, date, meal);
    toast({
      text: `Очищено: ${title} (${removed.length})`,
      actionLabel: 'Отменить',
      onAction: () => void restoreEntries(db, removed),
    });
  }

  if (form === 'copy') {
    return (
      <CopyToForm
        label={`${title}: копировать на дату`}
        defaultDate={addDays(date, 1)}
        onCopy={(d) => void copyTo(d)}
        onCancel={back}
      />
    );
  }
  if (form === 'set') {
    return (
      <SaveSetForm
        defaultName={`Мой ${title.toLowerCase()}`}
        onSave={(name) => void saveAsSet(name)}
        onCancel={back}
      />
    );
  }
  return (
    <>
      {line && <TrayText>{line}</TrayText>}
      <div className="grid gap-2">
        {entries.length > 0 && (
          <Pills>
            <Pill onClick={() => setForm('copy')} label="Копировать на другую дату">
              Копировать
            </Pill>
            <Pill onClick={() => setForm('set')} label="Сохранить как набор">
              В набор
            </Pill>
            <Pill danger onClick={() => void clearAll()} label={`Очистить: ${title}`}>
              Очистить
            </Pill>
          </Pills>
        )}
        <Pills>
          <Pill to={`/add${diaryQuery(date, meal)}`} label={`Добавить: ${title}`}>
            Добавить
          </Pill>
          <Pill
            onClick={() => void once(repeatYesterday)}
            disabled={busy}
            label="Повторить как вчера"
          >
            Как вчера
          </Pill>
          <Pill to={`/sets${diaryQuery(date, meal)}`}>Из набора</Pill>
        </Pills>
        <Pill to={`/quick${diaryQuery(date, meal)}`}>Быстрая запись, только калории</Pill>
      </div>
    </>
  );
}

/** A meal with its foods, always in sight. */
export function MealPanel({
  kcal: exact,
  line,
  ...props
}: MealProps & { kcal: number; /** The quiet line of the tray, see mealLine() */ line: string }) {
  const { meal, entries } = props;
  const toast = useToast();
  const kcal = formatGrouped(exact);

  async function removeEntry(entry: LogEntry) {
    const deleted = await deleteEntry(db, entry.id);
    if (!deleted) return;
    toast({
      text: `Удалено: ${deleted.snapshot.name}`,
      actionLabel: 'Отменить',
      onAction: () => void restoreEntry(db, deleted),
    });
  }

  return (
    <div id={mealPanelId(meal)} className={SCROLL_TARGET}>
      <Panel noDaySwipe>
        <Fold
          icon={MEAL_ICONS[meal]}
          tint={meal}
          title={mealTitle(meal)}
          answer={kcal}
          answerLabel={`${kcal} ккал`}
        >
          {(close) => <MealTray {...props} line={line} close={close} />}
        </Fold>
        <ul className="divide-border divide-y">
          {entries.map((e) => (
            <li key={e.id}>
              <SwipeRow label={e.snapshot.name} onDelete={() => void removeEntry(e)}>
                <FoodRow entry={e} />
              </SwipeRow>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

/** Meals without foods stand together, one low row each. «не записан»: its time is over. */
export function EmptyMeals({
  meals,
  isOver,
  date,
  today,
}: {
  meals: readonly Meal[];
  isOver: (meal: Meal) => boolean;
  date: string;
  today: string;
}) {
  if (meals.length === 0) return null;
  return (
    <Panel dashed>
      {meals.map((meal) => (
        <Fold
          key={meal}
          icon={MEAL_ICONS[meal]}
          tint={meal}
          title={mealTitle(meal)}
          note={isOver(meal) ? 'не записан' : undefined}
        >
          {(close) => <MealTray meal={meal} entries={[]} date={date} today={today} close={close} />}
        </Fold>
      ))}
    </Panel>
  );
}
