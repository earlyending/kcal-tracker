// NUTRITION_MATH.md §11 — water.
import type { Profile } from './types';
import { WATER_DEFAULT_ML, WATER_LIMITS } from './constants';

const inRange = (v: number | undefined, r: { min: number; max: number }): v is number =>
  v !== undefined && Number.isFinite(v) && v >= r.min && v <= r.max;

/** The day's goal: the own goal from the profile if it is sane, otherwise the default by sex. */
export function waterGoalMl(profile: Pick<Profile, 'sex' | 'waterGoalMl'>): number {
  return inRange(profile.waterGoalMl, WATER_LIMITS.goal)
    ? profile.waterGoalMl
    : WATER_DEFAULT_ML[profile.sex];
}

/** Sum of the day's drinks; broken values are skipped. */
export function sumWaterMl(entries: { ml: number }[]): number {
  return entries.reduce((s, e) => (Number.isFinite(e.ml) && e.ml > 0 ? s + e.ml : s), 0);
}

/** Is one drink a sane amount? (1…3000 ml) */
export const isValidDrinkMl = (ml: number) => inRange(ml, WATER_LIMITS.drink);
