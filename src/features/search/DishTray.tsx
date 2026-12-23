import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import type { LogEntry, Meal } from '../../lib/db/types';
import { formatGrouped, formatNum, parseDecimal } from '../../lib/format';
import { scaleNutrients, sumEntries } from '../../lib/nutrition/entries';
import type { Norms } from '../../lib/nutrition/norms';
import { proteinStatus, proteinText, type MealPortion } from '../../lib/nutrition/portion';
import { cn } from '../../ui/cn';
import { Button, WideButton } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { Pill } from '../../ui/Pills';
import { Key, Segments } from '../../ui/Segments';
import { mealTitle } from '../diary/diaryParams';
import type { UsualFood } from '../../lib/foods/usual';

const STEP_G = 10;
const MAX_G = 5000;
const MACROS = [
  { key: 'protein', title: 'Белки' },
  { key: 'fat', title: 'Жиры' },
  { key: 'carbs', title: 'Углеводы' },
] as const;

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
  const step = (by: number) => setText(formatNum(Math.min(MAX_G, Math.max(0, (typed ?? 0) + by))));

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
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="icon"
          aria-label={`Меньше на ${STEP_G} г`}
          onClick={() => step(-STEP_G)}
        >
          <Minus className="size-5" aria-hidden="true" />
        </Button>
        <label className="relative w-[104px]">
          <input
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            aria-label="Сколько граммов"
            aria-invalid={grams === undefined}
            value={text}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className={cn(inputClass(grams === undefined), 'pr-9 text-center')}
          />
          <span
            className="text-muted pointer-events-none absolute inset-y-0 right-4 flex items-center"
            aria-hidden="true"
          >
            г
          </span>
        </label>
        <Button
          variant="secondary"
          size="icon"
          aria-label={`Больше на ${STEP_G} г`}
          onClick={() => step(STEP_G)}
        >
          <Plus className="size-5" aria-hidden="true" />
        </Button>
        <b className="ml-auto text-xl font-semibold whitespace-nowrap" data-testid="dish-kcal">
          {now.kcal === undefined ? '—' : formatGrouped(now.kcal)}
          <small className="text-note text-muted ml-1 font-normal">ккал</small>
        </b>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        {MACROS.map(({ key, title }) => (
          <div key={key} className="flex flex-col-reverse">
            <dt className="text-muted text-note whitespace-nowrap">
              <Key tint={key} className="mr-1.5" />
              {title}
            </dt>
            <dd className="text-body font-semibold">
              {now[key] === undefined ? '—' : `${formatNum(now[key])}\u00a0г`}
            </dd>
          </div>
        ))}
      </dl>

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
          <Segments
            parts={[
              { tint: 'spent', value: eaten },
              { tint: meal, value: now.kcal ?? 0 },
            ]}
            goal={target}
            grow
            className="mt-1.5"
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
