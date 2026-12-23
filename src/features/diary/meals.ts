import { Apple, Moon, Sun, Sunrise } from 'lucide-react';
import type { Meal } from '../../lib/db/types';
import type { Icon } from '../../ui/icon';

/** Order of the diary: as they are eaten during the day. The colour of a meal has its own name (tint.ts). */
export const MEAL_ORDER: readonly Meal[] = ['breakfast', 'lunch', 'snack', 'dinner'];

export const MEAL_ICONS: Record<Meal, Icon> = {
  breakfast: Sunrise,
  lunch: Sun,
  snack: Apple,
  dinner: Moon,
};

/** The hour when a main meal is over; a snack has no hour. */
const MAIN_MEALS = [
  { meal: 'breakfast', until: 11 },
  { meal: 'lunch', until: 16 },
  { meal: 'dinner', until: 24 },
] as const;
/** Before this hour it is still last night. */
const NIGHT_UNTIL = 4;

/**
 * The meal of the wide button: the first empty main meal that is not over yet, otherwise a snack.
 * Without `hour` it is another day, where the clock says nothing: its first empty main meal.
 */
export function nextMeal(filled: ReadonlySet<Meal>, hour?: number): Meal {
  if (hour !== undefined && hour < NIGHT_UNTIL) return 'snack';
  const next = MAIN_MEALS.find(
    ({ meal, until }) => !filled.has(meal) && (hour === undefined || hour < until),
  );
  return next?.meal ?? 'snack';
}

/** Is the time of this meal over? Then an empty one is «не записан». */
export function isMealOver(meal: Meal, hour: number): boolean {
  return MAIN_MEALS.some((m) => m.meal === meal && hour >= m.until);
}

/** The panel of a meal with foods; its cell in the legend leads there. */
export const mealPanelId = (meal: Meal) => `meal-${meal}`;
