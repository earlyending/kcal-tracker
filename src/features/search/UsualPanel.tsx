import { useLiveQuery } from 'dexie-react-hooks';
import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { addDays } from '../../lib/date';
import { db } from '../../lib/db/db';
import { addFoodEntry, copyEntries, deleteEntries } from '../../lib/db/diaryRepo';
import { setKcal } from '../../lib/db/setRepo';
import type { Food, LogEntry, Meal } from '../../lib/db/types';
import { USUAL_DAYS, usualFoods, type UsualFood } from '../../lib/foods/usual';
import { formatGrouped, formatNum } from '../../lib/format';
import { scaleNutrients, sumEntries } from '../../lib/nutrition/entries';
import { mealPortion } from '../../lib/nutrition/portion';
import { FoldArrow, Tray } from '../../ui/Fold';
import { Panel, PanelStrip } from '../../ui/Panel';
import { useToast } from '../../ui/Toast';
import { useFold } from '../../ui/useFold';
import { useOnce } from '../../ui/useOnce';
import { undoCopy } from '../diary/copied';
import { diaryPath, diaryQuery, mealTitle } from '../diary/diaryParams';
import { MEAL_ICONS } from '../diary/meals';
import { useDayNorms } from '../health/useDayNorms';
import { useAddSet, useSets } from '../sets/useAddSet';
import { DishTray } from './DishTray';
import { FavoriteMark, NameWithMarks, foodRowClass } from './FoodRows';

const SETS_SHOWN = 3;
const amountOf = (u: UsualFood) => u.amountLabel ?? `${formatNum(u.grams, 0)}\u00a0г`;
const names = (list: readonly string[]) => list.join(', ').toLowerCase();

/** A whole meal in one press: «Как вчера» and the sets. */
function WholeMealRow({
  title,
  foods,
  kcal,
  label,
  disabled,
  onClick,
}: {
  title: string;
  foods: string;
  kcal: number;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${label}: ${foods}, ${formatGrouped(kcal)} ккал`}
      disabled={disabled}
      onClick={onClick}
      className={foodRowClass}
    >
      <Plus className="text-accent -mr-1 size-[18px] shrink-0" aria-hidden="true" />
      <span className="text-body max-w-[60%] shrink-0 truncate font-medium">{title}</span>
      <span className="text-muted min-w-0 flex-1 truncate text-sm">{foods}</span>
      <b className="shrink-0 text-base font-semibold">{formatGrouped(kcal)}</b>
    </button>
  );
}

/** A food with its last amount; a press opens the amount right under it. */
function UsualRow({
  usual,
  open,
  onOpenChange,
  children,
}: {
  usual: UsualFood;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const fold = useFold({ open, onOpenChange });
  const kcal = scaleNutrients(usual.food.per100g, usual.grams).kcal;
  return (
    <div>
      <button type="button" {...fold.toggle} className={foodRowClass}>
        <span className="min-w-0 flex-1">
          <span className="text-body line-clamp-2 leading-snug font-medium">
            <NameWithMarks name={usual.food.name}>
              {usual.food.favorite && <FavoriteMark />}
              <FoldArrow open={fold.open} className="ml-1 inline align-[-3px]" />
            </NameWithMarks>
          </span>
          <span className="text-muted text-note block">{amountOf(usual)}</span>
        </span>
        {!fold.open && (
          <b className="shrink-0 text-base font-semibold">
            {kcal === undefined ? '—' : formatGrouped(kcal)}
            <span className="sr-only"> ккал</span>
          </b>
        )}
      </button>
      <Tray fold={fold}>{children}</Tray>
    </div>
  );
}

const kcalOf = (entries: readonly LogEntry[]) =>
  sumEntries(entries.map((e) => ({ per100g: e.snapshot.per100g, grams: e.grams }))).values.kcal;

/** «Обычно на завтрак»: yesterday's meal, sets and habits of this meal, with the usual amount. */
export function UsualPanel({
  foods,
  date,
  meal,
  today,
}: {
  foods: Food[];
  date: string;
  meal: Meal;
  today: string;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, once] = useOnce();
  const [openId, setOpenId] = useState<string>();
  const sets = useSets();
  const addSet = useAddSet(date, meal);
  const norms = useDayNorms(date, today);
  const entries = useLiveQuery(
    () =>
      db.log
        .where('date')
        .between(addDays(date, -USUAL_DAYS), date, true, true)
        .filter((e) => e.meal === meal || e.date === date)
        .toArray(),
    [date, meal],
  );
  if (!entries || !sets) return null;

  const day = entries.filter((e) => e.date === date);
  const ofMeal = entries.filter((e) => e.meal === meal);
  const written = ofMeal.filter((e) => e.date === date);
  const before = ofMeal
    .filter((e) => e.date === addDays(date, -1))
    .sort((a, b) => a.createdAt - b.createdAt);
  // offered while the meal is empty, so that a second press never doubles it
  const repeat = written.length === 0 ? before : [];
  const usual = usualFoods(
    ofMeal,
    foods,
    new Set(written.flatMap((e) => (e.foodId ? [e.foodId] : []))),
  );
  if (repeat.length === 0 && sets.length === 0 && usual.length === 0) return null;

  const title = mealTitle(meal);
  const ready = norms.status === 'ready' ? norms : undefined;
  const portion = ready?.profile && mealPortion(ready.profile, ready.weightKg, today);

  const repeatMeal = () =>
    once(async () => {
      const copies = await copyEntries(db, { date: addDays(date, -1), meal }, { date, meal });
      void navigate(diaryPath(date));
      toast({
        done: true,
        text: `${title}: добавлено записей ${copies.length}`,
        ...undoCopy(copies),
      });
    });

  // stays here: the next food of the same meal is one press away
  const add = (u: UsualFood, grams: number) =>
    once(async () => {
      const same = grams === u.grams;
      const entry = await addFoodEntry(db, {
        food: u.food,
        date,
        meal,
        grams,
        ...(same && u.amountLabel ? { amountLabel: u.amountLabel } : {}),
      });
      setOpenId(undefined);
      toast({
        done: true,
        text: `${title}: ${u.food.name}, ${same ? amountOf(u) : `${formatNum(grams)}\u00a0г`}`,
        actionLabel: 'Отменить',
        onAction: () => void deleteEntries(db, [entry]),
      });
    });

  return (
    <Panel>
      <PanelStrip icon={MEAL_ICONS[meal]} tint={meal} title={`Обычно на ${title.toLowerCase()}`} />
      {repeat.length > 0 && (
        <WholeMealRow
          title={date === today ? 'Как вчера' : 'Как накануне'}
          foods={names(repeat.map((e) => e.snapshot.name))}
          kcal={kcalOf(repeat)}
          label={`Записать в ${title.toLowerCase()} как ${date === today ? 'вчера' : 'накануне'}`}
          disabled={busy}
          onClick={() => void repeatMeal()}
        />
      )}
      {sets.slice(0, SETS_SHOWN).map((s) => (
        <WholeMealRow
          key={s.id}
          title={s.name}
          foods={names(s.items.map((i) => i.snapshot.name))}
          kcal={setKcal(s.items) ?? 0}
          label={`Добавить набор «${s.name}»`}
          disabled={addSet.busy}
          onClick={() => void addSet.add(s)}
        />
      ))}
      {usual.map((u) => (
        <UsualRow
          key={u.food.id}
          usual={u}
          open={openId === u.food.id}
          onOpenChange={(open) => setOpenId(open ? u.food.id : undefined)}
        >
          <DishTray
            usual={u}
            meal={meal}
            day={day}
            norms={ready?.result?.ok ? ready.result.norms : undefined}
            portion={portion}
            moreHref={`/food/${encodeURIComponent(u.food.id)}${diaryQuery(date, meal)}`}
            busy={busy}
            onSave={(grams) => void add(u, grams)}
          />
        </UsualRow>
      ))}
    </Panel>
  );
}
