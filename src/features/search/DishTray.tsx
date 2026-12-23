import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { LogEntry, Meal } from '../../lib/db/types';
import { formatNum, parseDecimal } from '../../lib/format';
import { scaleNutrients, sumEntries } from '../../lib/nutrition/entries';
import type { Norms } from '../../lib/nutrition/norms';
import { proteinStatus, proteinText, type MealPortion } from '../../lib/nutrition/portion';
import { WideButton } from '../../ui/button';
import { AfterThis } from '../diary/AfterThis';
import { AmountRow, MacroTrio, MAX_G } from '../diary/amountParts';
import { writeLabel } from '../diary/diaryParams';
import type { UsualFood } from '../../lib/foods/usual';

const valuesOf = (entries: readonly LogEntry[]) =>
  entries.map((e) => ({ per100g: e.snapshot.per100g, grams: e.grams }));

/** How much, what it gives and what is left after it. Nothing is written before the wide button. */
export function DishTray({
  usual,
  meal,
  day,
  norms,
  portion,
  moreHref,
  busy,
  onSave,
}: {
  usual: UsualFood;
  meal: Meal;
  /** Everything already written on this day */
  day: readonly LogEntry[];
  norms: Norms | undefined;
  portion: MealPortion | undefined;
  /** The page of the food: other units, vitamins, favourites; it opens with the grams of the tray */
  moreHref: string;
  busy: boolean;
  onSave: (grams: number) => void;
}) {
  const { food } = usual;
  const [text, setText] = useState(formatNum(usual.grams));
  const typed = parseDecimal(text);
  const grams = typed !== undefined && typed > 0 && typed <= MAX_G ? typed : undefined;
  const now = scaleNutrients(food.per100g, grams ?? 0);

  const eaten = sumEntries(valuesOf(day)).values.kcal;

  const ofMeal = day.filter((e) => e.meal === meal);
  const together = sumEntries([...valuesOf(ofMeal), { per100g: food.per100g, grams: grams ?? 0 }]);
  const protein =
    grams === undefined
      ? undefined
      : proteinStatus(portion, {
          grams: together.values.protein,
          missing: together.missing.protein,
          meal,
          count: ofMeal.length + 1,
        });

  return (
    <div className="grid gap-3">
      <AmountRow text={text} onChange={setText} invalid={grams === undefined} kcal={now.kcal} />
      <MacroTrio n={now} />

      <AfterThis eaten={eaten} adding={now.kcal} target={norms?.values.kcal} meal={meal} />
      {protein && (
        <p className="text-muted text-sm text-pretty">
          {proteinText(protein, { adding: true }).replace(/(\d) г/g, '$1\u00a0г')}
        </p>
      )}

      <WideButton
        disabled={busy || grams === undefined}
        onClick={() => grams !== undefined && onSave(grams)}
      >
        {writeLabel(meal, grams === undefined ? undefined : now.kcal)}
      </WideButton>
      <Link
        to={`${moreHref}${grams === undefined ? '' : `&grams=${grams}`}`}
        className="text-muted active:text-text -my-1.5 flex min-h-11 items-center justify-center gap-1 text-sm font-medium transition-colors duration-150"
      >
        Другие единицы и состав
        <ChevronRight className="text-axis size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
