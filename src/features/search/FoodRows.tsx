import { ChevronRight, Star } from 'lucide-react';
import { Link } from 'react-router';
import type { Food, Meal } from '../../lib/db/types';
import { formatGrouped } from '../../lib/format';
import { diaryQuery } from '../diary/diaryParams';

const SOURCE_LABEL: Record<Food['source'], string> = {
  local: 'USDA',
  off: 'Open Food Facts',
  usda: 'USDA',
  custom: 'своё',
  recipe: 'рецепт',
};

/** Look of a food in every list of «Добавить»: name, quiet second line, number at the right. */
export const foodRowClass =
  'active:bg-pressed flex min-h-[52px] w-full items-center gap-3 px-3.5 py-1.5 text-left transition-colors duration-150';

export function FavoriteMark() {
  return (
    <Star
      role="img"
      aria-label="в избранном"
      className="text-warning ml-1.5 inline size-3.5 align-[-1px]"
    />
  );
}

/** Kcal per 100 g; the strip above the list says so once. */
export function FoodRows({ foods, date, meal }: { foods: Food[]; date: string; meal: Meal }) {
  return (
    <ul className="divide-border divide-y">
      {foods.map((f) => (
        <li key={f.id}>
          <Link
            to={`/food/${encodeURIComponent(f.id)}${diaryQuery(date, meal)}`}
            className={foodRowClass}
          >
            <span className="min-w-0 flex-1">
              <span className="text-body line-clamp-2 leading-snug font-medium">
                {f.name}
                {f.favorite && <FavoriteMark />}
              </span>
              <span className="text-muted text-note block truncate">
                {f.brand ? `${f.brand}, ` : ''}
                {SOURCE_LABEL[f.source]}
              </span>
            </span>
            <b className="shrink-0 text-base font-semibold">
              {f.per100g.kcal === undefined ? '—' : formatGrouped(f.per100g.kcal)}
              <span className="sr-only"> ккал на 100 г</span>
            </b>
            <ChevronRight className="text-axis -ml-1 size-[18px] shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
