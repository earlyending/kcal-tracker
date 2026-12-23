import { ChevronRight, Star } from 'lucide-react';
import type { ReactNode } from 'react';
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

/** A longer word must stay breakable */
const LONG_WORD = 18;

/** Look of a food in every list: name, quiet second line, number at the right. */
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

/** A name with its marks: the star and the arrow never go to a line of their own. */
export function NameWithMarks({ name, children }: { name: string; children?: ReactNode }) {
  const last = name.slice(name.lastIndexOf(' ') + 1);
  if (!children || last.length > LONG_WORD) {
    return (
      <>
        {name}
        {children}
      </>
    );
  }
  return (
    <>
      {name.slice(0, name.length - last.length)}
      <span className="whitespace-nowrap">
        {last}
        {children}
      </span>
    </>
  );
}

/** One food that opens its page. Kcal per 100 g; the strip above the list says so once. */
export function FoodRow({
  food,
  query,
  note,
  aside = <ChevronRight className="text-axis -ml-1 size-[18px] shrink-0" aria-hidden="true" />,
}: {
  food: Food;
  /** Day and meal that go along */
  query: string;
  note?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <Link to={`/food/${encodeURIComponent(food.id)}${query}`} className={foodRowClass}>
      <span className="min-w-0 flex-1">
        <span className="text-body line-clamp-2 leading-snug font-medium">
          <NameWithMarks name={food.name}>{food.favorite && <FavoriteMark />}</NameWithMarks>
        </span>
        {note && <span className="text-muted text-note block truncate">{note}</span>}
      </span>
      <b className="shrink-0 text-base font-semibold">
        {food.per100g.kcal === undefined ? '—' : formatGrouped(food.per100g.kcal)}
        <span className="sr-only"> ккал на 100 г</span>
      </b>
      {aside}
    </Link>
  );
}

export function FoodRows({ foods, date, meal }: { foods: Food[]; date: string; meal: Meal }) {
  return (
    <ul className="divide-border divide-y">
      {foods.map((f) => (
        <li key={f.id}>
          <FoodRow
            food={f}
            query={diaryQuery(date, meal)}
            note={`${f.brand ? `${f.brand}, ` : ''}${SOURCE_LABEL[f.source]}`}
          />
        </li>
      ))}
    </ul>
  );
}
