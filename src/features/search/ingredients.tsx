import { Plus, X } from 'lucide-react';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import type { Food } from '../../lib/db/types';
import { searchFoods } from '../../lib/foods/search';
import { formatGrouped } from '../../lib/format';
import { Button } from '../../ui/button';
import { inputClass } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { SearchField } from '../../ui/SearchField';
import { foodRowClass } from './FoodRows';

const RESULTS = 8;

/** A food inside a recipe or a set: name, its kcal, grams, «Убрать». */
export function IngredientRow({
  id,
  name,
  kcal,
  gramsText,
  onGrams,
  invalid,
  onRemove,
  instead,
}: {
  id: string;
  name: string;
  kcal: number | undefined;
  gramsText: string;
  onGrams: (text: string) => void;
  invalid: boolean;
  onRemove: () => void;
  /** Words in place of the grams: a quick entry has none */
  instead?: ReactNode;
}) {
  return (
    <li className="flex min-h-[56px] items-center gap-2 py-1.5 pr-1 pl-3.5">
      <span className="min-w-0 flex-1">
        <span className="text-body narrow:text-sm line-clamp-3 leading-snug font-medium">
          {name}
        </span>
        <span className="text-muted text-note block">
          {kcal === undefined ? 'нет данных' : `${formatGrouped(kcal)} ккал`}
        </span>
      </span>
      {instead ?? (
        <span className="relative w-[92px] shrink-0">
          <label className="sr-only" htmlFor={id}>
            Граммы: {name}
          </label>
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            value={gramsText}
            aria-invalid={invalid || undefined}
            onChange={(e) => onGrams(e.target.value)}
            onFocus={(e) => e.target.select()}
            className={cn(inputClass(invalid), 'pr-8 pl-3 text-right')}
          />
          <span
            className="text-muted pointer-events-none absolute inset-y-0 right-3.5 flex items-center"
            aria-hidden="true"
          >
            г
          </span>
        </span>
      )}
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0"
        aria-label={`Убрать: ${name}`}
        onClick={onRemove}
      >
        <X className="text-axis size-[18px]" aria-hidden="true" />
      </Button>
    </li>
  );
}

/** The search that adds a food to a recipe or a set; it empties itself after each one. */
export function FoodPicker({
  label,
  foods,
  onAdd,
}: {
  label: string;
  /** What may be added; undefined while the base is loading */
  foods: Food[] | undefined;
  onAdd: (food: Food) => void;
}) {
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const results = useMemo(
    () => (foods && deferred.trim() ? searchFoods(foods, deferred, RESULTS) : []),
    [foods, deferred],
  );
  return (
    <div>
      <div className="px-2.5 py-2.5">
        <SearchField
          label={label}
          placeholder="Добавить продукт"
          value={query}
          onChange={setQuery}
        />
      </div>
      {foods && deferred.trim() && results.length === 0 && (
        <p className="text-muted px-3.5 pb-3 text-sm">Ничего не нашлось. Попробуйте короче.</p>
      )}
      {results.length > 0 && (
        <ul className="divide-border border-border divide-y border-t">
          {results.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => {
                  onAdd(f);
                  setQuery('');
                }}
                className={foodRowClass}
              >
                <span className="text-body line-clamp-2 min-w-0 flex-1 leading-snug font-medium">
                  {f.name}
                </span>
                <b className="shrink-0 text-base font-semibold">
                  {f.per100g.kcal === undefined ? '—' : formatGrouped(f.per100g.kcal)}
                  <span className="sr-only"> ккал на 100 г</span>
                </b>
                <Plus className="text-accent size-[18px] shrink-0" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
