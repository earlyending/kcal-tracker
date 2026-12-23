import { useSearchParams } from 'react-router';
import { parseLocalDate } from '../../lib/date';
import { currentDay } from '../../lib/day';
import { MEALS } from '../../lib/db/diaryRepo';
import type { Meal } from '../../lib/db/types';
import { formatGrouped } from '../../lib/format';
import { useToday } from '../../ui/useToday';
import { useNextMeal } from './useNextMeal';

export function isMeal(value: string | null): value is Meal {
  return MEALS.some((m) => m.value === value);
}

export function mealTitle(meal: Meal): string {
  return MEALS.find((m) => m.value === meal)?.title ?? meal;
}

/** The words of the button: «Записать в ужин, 255 ккал», without a number if there is none. */
export function writeLabel(meal: Meal, kcal: number | undefined): string {
  const where = `Записать в ${mealTitle(meal).toLowerCase()}`;
  return kcal === undefined ? where : `${where}, ${formatGrouped(kcal)}\u00a0ккал`;
}

/** ?date=YYYY-MM-DD&meal=lunch; without a meal the next one by the list (`next`). */
export function useDiaryParams(): {
  date: string;
  meal: Meal;
  next: Meal | undefined;
  today: string;
} {
  const [params] = useSearchParams();
  const today = useToday();
  const rawDate = params.get('date');
  const date = rawDate && parseLocalDate(rawDate) ? rawDate : today;
  const rawMeal = params.get('meal');
  const next = useNextMeal(date, today);
  return { date, meal: isMeal(rawMeal) ? rawMeal : (next ?? 'breakfast'), next, today };
}

/** The diary of a day. Today has no date in the address, so tomorrow the same screen shows tomorrow. */
export function diaryPath(date: string): string {
  return date === currentDay() ? '/' : `/${diaryQuery(date)}`;
}

export function diaryQuery(date: string, meal?: Meal): string {
  const p = new URLSearchParams({ date });
  if (meal) p.set('meal', meal);
  return `?${p.toString()}`;
}
