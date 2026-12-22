// What the owner usually eats (docs/NUTRITION_MATH.md §14): quick adding and the biggest sources of kcal.
import type { Food, LogEntry } from '../db/types';
import { scaleNutrients } from '../nutrition/entries';

export const USUAL_DAYS = 60;
/** On how many different days a food must have been eaten to be a habit */
const MIN_DAYS = 2;

export type UsualFood = {
  food: Food;
  /** The amount of the last time */
  grams: number;
  amountLabel?: string;
  days: number;
};

/**
 * Foods eaten most often. `entries`: one meal over the last weeks; `skip`: ids already added.
 * Foods that were deleted since then are left out: there is nothing to add.
 */
export function usualFoods(
  entries: readonly LogEntry[],
  foods: readonly Food[],
  skip: ReadonlySet<string>,
  limit = 5,
): UsualFood[] {
  const byId = new Map(foods.map((f) => [f.id, f]));
  const groups = new Map<string, { days: Set<string>; last: LogEntry }>();
  for (const e of entries) {
    if (!e.foodId || e.quick || skip.has(e.foodId)) continue;
    const g = groups.get(e.foodId);
    if (!g) {
      groups.set(e.foodId, { days: new Set([e.date]), last: e });
      continue;
    }
    g.days.add(e.date);
    if (e.date > g.last.date || (e.date === g.last.date && e.createdAt > g.last.createdAt)) {
      g.last = e;
    }
  }
  return [...groups]
    .flatMap(([id, { days, last }]) => {
      const food = byId.get(id);
      return food && days.size >= MIN_DAYS ? [{ food, last, days: days.size }] : [];
    })
    .sort((a, b) => b.days - a.days || b.last.date.localeCompare(a.last.date))
    .slice(0, limit)
    .map(({ food, last, days }) => ({
      food,
      grams: last.grams,
      ...(last.amountLabel ? { amountLabel: last.amountLabel } : {}),
      days,
    }));
}

export type TopFood = { key: string; name: string; kcal: number; share: number; times: number };

/** Which foods gave the most calories in a period; `share` is of all known calories of it. */
export function topFoods(entries: readonly LogEntry[], limit = 5): TopFood[] {
  const groups = new Map<string, Omit<TopFood, 'share'>>();
  let total = 0;
  for (const e of entries) {
    const kcal = scaleNutrients(e.snapshot.per100g, e.grams).kcal ?? 0;
    total += kcal;
    const key = e.foodId ?? `name:${e.snapshot.name.trim().toLowerCase()}`;
    const g = groups.get(key) ?? { key, name: e.snapshot.name, kcal: 0, times: 0 };
    groups.set(key, { ...g, kcal: g.kcal + kcal, times: g.times + 1 });
  }
  return [...groups.values()]
    .filter((g) => g.kcal > 0)
    .sort((a, b) => b.kcal - a.kcal)
    .slice(0, limit)
    .map((g) => ({ ...g, share: g.kcal / total }));
}
