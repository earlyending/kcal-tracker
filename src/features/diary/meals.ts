import { Apple, Moon, Sun, Sunrise } from 'lucide-react';
import type { LogEntry, Meal } from '../../lib/db/types';
import type { Icon } from '../../ui/icon';

/** Order of the diary: as they are eaten during the day. The colour of a meal has its own name (tint.ts). */
export const MEAL_ORDER: readonly Meal[] = ['breakfast', 'lunch', 'snack', 'dinner'];

export const MEAL_ICONS: Record<Meal, Icon> = {
  breakfast: Sunrise,
  lunch: Sun,
  snack: Apple,
  dinner: Moon,
};

/** The list the app goes by; a snack comes when it is over. */
const MAIN_MEALS: readonly Meal[] = ['breakfast', 'lunch', 'dinner'];
/** One more food within an hour belongs to the same meal. */
const SAME_MEAL_MS = 60 * 60_000;

/**
 * The meal that «Добавить» and the wide button offer. By the list, not by the clock: who gets up at two has
 * breakfast at two. Breakfast, then the one after the last written one, after dinner a snack.
 * On a past day the first empty one: there the holes are filled.
 */
export function nextMeal(
  entries: readonly Pick<LogEntry, 'meal' | 'createdAt'>[],
  now: number,
  past = false,
): Meal {
  const last = entries.reduce<(typeof entries)[number] | undefined>(
    (a, b) => (a && a.createdAt >= b.createdAt ? a : b),
    undefined,
  );
  if (last && now - last.createdAt < SAME_MEAL_MS) return last.meal;
  const filled = new Set(entries.map((e) => e.meal));
  const at = past
    ? MAIN_MEALS.findIndex((m) => !filled.has(m))
    : MAIN_MEALS.findLastIndex((m) => filled.has(m)) + 1;
  return MAIN_MEALS[at] ?? 'snack';
}

/** Was an empty main meal left out? Then it is «не записан»: the day is over or a later one is written. */
export function isMealOver(meal: Meal, filled: readonly Meal[], past: boolean): boolean {
  const at = MAIN_MEALS.indexOf(meal);
  return at >= 0 && (past || MAIN_MEALS.slice(at + 1).some((m) => filled.includes(m)));
}
