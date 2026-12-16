// NUTRITION_MATH.md §5 (diary entries) and §7 (quality check).
import type { Nutrients } from '../db/types';
import { KCAL_PER_G } from './constants';

export const MACRO_KEYS = [
  'kcal',
  'protein',
  'fat',
  'carbs',
  'fiber',
  'sugar',
  'satFat',
  'salt',
  'alcohol',
] as const;
export type MacroKey = (typeof MACRO_KEYS)[number];

/** Default liquid density, g/ml (§5) */
export const DEFAULT_DENSITY_G_PER_ML = 1;

const valid = (n: number | undefined): n is number =>
  n !== undefined && Number.isFinite(n) && n >= 0;

/** §5: portions → grams. Invalid input → 0 g. */
export function gramsFromServings(count: number, servingGrams: number): number {
  return valid(count) && valid(servingGrams) ? count * servingGrams : 0;
}

/** §5: millilitres → grams using density (default 1.0 g/ml). */
export function gramsFromMl(ml: number, densityGPerMl?: number): number {
  const density =
    valid(densityGPerMl) && densityGPerMl > 0 ? densityGPerMl : DEFAULT_DENSITY_G_PER_ML;
  return valid(ml) ? ml * density : 0;
}

/**
 * §5: value of an entry = value per 100 g × grams / 100.
 * A missing value stays missing (undefined), it never becomes 0.
 */
export function scaleNutrients(per100g: Nutrients, grams: number): Nutrients {
  const g = valid(grams) ? grams : 0;
  const out: Nutrients = {};
  for (const key of MACRO_KEYS) {
    const v = per100g[key];
    if (valid(v)) out[key] = (v * g) / 100;
  }
  if (per100g.micro) {
    const micro: Record<string, number> = {};
    for (const [k, v] of Object.entries(per100g.micro)) if (valid(v)) micro[k] = (v * g) / 100;
    out.micro = micro;
  }
  return out;
}

export type Totals = {
  /** Exact sums of known values (rounded only when shown) */
  values: Record<MacroKey, number>;
  /** How many entries had NO data for this value (so the sum is incomplete) */
  missing: Record<MacroKey, number>;
  count: number;
};

const zeros = (): Record<MacroKey, number> =>
  Object.fromEntries(MACRO_KEYS.map((k) => [k, 0])) as Record<MacroKey, number>;

export function sumEntries(entries: { per100g: Nutrients; grams: number }[]): Totals {
  const values = zeros();
  const missing = zeros();
  for (const e of entries) {
    const scaled = scaleNutrients(e.per100g, e.grams);
    for (const key of MACRO_KEYS) {
      const v = scaled[key];
      if (v === undefined) missing[key] += 1;
      else values[key] += v;
    }
  }
  return { values, missing, count: entries.length };
}

export type Balance = { kind: 'left' | 'over' | 'exact'; amount: number };

/** «Осталось» or «перебор» against a target, both in the same unit. */
export function balance(target: number, eaten: number): Balance {
  const diff = target - eaten;
  if (Math.round(diff) === 0) return { kind: 'exact', amount: 0 };
  return diff > 0 ? { kind: 'left', amount: diff } : { kind: 'over', amount: -diff };
}

/**
 * §7 quality check for external data (OFF, user input):
 * calculated = 4·P + 9·F + 4·C + 7·alcohol; suspicious if |kcal − calc| / max(kcal, 1) > 0.2 and kcal > 20,
 * or if P + F + C > 100 g per 100 g.
 */
export function qualityFlag(per100g: Nutrients): 'ok' | 'suspicious' {
  const { kcal, protein, fat, carbs, alcohol } = per100g;
  const macroSum = (protein ?? 0) + (fat ?? 0) + (carbs ?? 0);
  if (macroSum > 100) return 'suspicious';
  if (!valid(kcal) || (protein === undefined && fat === undefined && carbs === undefined)) {
    return 'ok';
  }
  const calc =
    KCAL_PER_G.protein * (protein ?? 0) +
    KCAL_PER_G.fat * (fat ?? 0) +
    KCAL_PER_G.carbs * (carbs ?? 0) +
    KCAL_PER_G.alcohol * (alcohol ?? 0);
  if (kcal > 20 && Math.abs(kcal - calc) / Math.max(kcal, 1) > 0.2) return 'suspicious';
  return 'ok';
}
