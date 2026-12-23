// The week in a few numbers (docs/NUTRITION_MATH.md §14).
import { addDays } from '../date';
import type { ActivityRecord, WaterEntry, WeightEntry } from '../db/types';
import { dayActivity } from '../health/activity';
import { computeNorms, type Norms } from './norms';
import type { Profile } from './types';
import { sumWaterMl } from './water';
import { weightTrend } from './weight';

/** §13: a day with Apple Watch activity has its own norm (kcal, protein, fat, carbs). Only such days are in the map. */
export function dayNorms(
  profile: Profile,
  weightKg: number | undefined,
  today: string,
  activity: readonly ActivityRecord[],
): Map<string, Norms['values']> {
  const norms = new Map<string, Norms['values']>();
  for (const a of activity) {
    const act = dayActivity(profile, a);
    const r = act ? computeNorms(profile, weightKg, today, act) : undefined;
    if (r?.ok) norms.set(a.date, r.norms.values);
  }
  return norms;
}

/** The same, only the kcal. */
export const dayTargets = (...args: Parameters<typeof dayNorms>): Map<string, number> =>
  new Map([...dayNorms(...args)].map(([date, values]) => [date, values.kcal]));

export type WeekWater = { avgMl: number; days: number; goalDays: number };

/** Average over the days with at least one drink written down. */
export function weekWater(
  entries: readonly WaterEntry[],
  dates: readonly string[],
  goalMl: number,
): WeekWater | undefined {
  const sums = dates
    .map((d) => sumWaterMl(entries.filter((e) => e.date === d)))
    .filter((ml) => ml > 0);
  if (sums.length === 0) return undefined;
  return {
    avgMl: sums.reduce((s, ml) => s + ml, 0) / sums.length,
    days: sums.length,
    goalDays: sums.filter((ml) => ml >= goalMl).length,
  };
}

export type WeekWeight = { trend: number; change?: number };

/** Trend at the last weigh-in of the week, against the last one of the week before. */
export function weekWeight(
  weights: WeightEntry[],
  from: string,
  to: string,
): WeekWeight | undefined {
  const trend = weightTrend(weights);
  const lastIn = (a: string, b: string) => trend.filter((p) => p.date >= a && p.date <= b).at(-1);
  const now = lastIn(from, to);
  if (!now) return undefined;
  const before = lastIn(addDays(from, -7), addDays(from, -1));
  return { trend: now.trend, ...(before ? { change: now.trend - before.trend } : {}) };
}

/** Days in a row with entries, up to today; a day that is not filled yet does not break it. */
export function diaryStreak(dates: Iterable<string>, today: string): number {
  const filled = new Set(dates);
  let day = filled.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (filled.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}
