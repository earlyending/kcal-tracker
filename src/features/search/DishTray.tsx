import { useState } from 'react';
import type { LogEntry, Meal } from '../../lib/db/types';
import { formatGrouped, formatNum, parseDecimal } from '../../lib/format';
import { scaleNutrients, sumEntries } from '../../lib/nutrition/entries';
import type { Norms } from '../../lib/nutrition/norms';
import { proteinStatus, proteinText, type MealPortion } from '../../lib/nutrition/portion';
import { cn } from '../../ui/cn';
import { WideButton } from '../../ui/button';
import { Pill } from '../../ui/Pills';
import { PartsBar } from '../../ui/Bar';
import { AmountRow, MacroTrio, MAX_G } from '../diary/amountParts';
import { mealTitle } from '../diary/diaryParams';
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
  /** The page of the food: other units, vitamins, favourites */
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
  const target = norms?.values.kcal;
  const left = target === undefined ? undefined : Math.round(target - eaten - (now.kcal ?? 0));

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

      {target !== undefined && left !== undefined && (
        <div>
          <p className="text-body flex items-baseline justify-between gap-2">
            <span className="text-muted">После этого</span>
            <b className={cn('font-semibold', left < 0 && 'text-danger')} data-testid="dish-left">
              {left < 0
                ? `перебор ${formatGrouped(-left)}\u00a0ккал`
                : `останется ${formatGrouped(left)}\u00a0ккал`}
            </b>
          </p>
          <PartsBar
            size="parts"
            parts={[
              { tint: 'spent', value: eaten },
              { tint: meal, value: now.kcal ?? 0 },
            ]}
            goal={target}
            className="mt-2 mb-1"
          />
        </div>
      )}
      {protein && (
        <p className="text-muted text-sm text-pretty">
          {proteinText(protein, { adding: true }).replace(/(\d) г/g, '$1\u00a0г')}
        </p>
      )}

      <WideButton
        disabled={busy || grams === undefined}
        onClick={() => grams !== undefined && onSave(grams)}
      >
        Записать в {mealTitle(meal).toLowerCase()}
      </WideButton>
      <Pill to={moreHref}>Другие единицы и состав</Pill>
    </div>
  );
}
