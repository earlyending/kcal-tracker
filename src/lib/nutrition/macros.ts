// NUTRITION_MATH.md §4
import { FAT, FIBER_G_PER_1000_KCAL, KCAL_PER_G, PROTEIN_G_PER_KG } from './constants';
import type { Goal } from './types';

export function defaultProteinGPerKg(goal: Goal): number {
  return goal === 'lose' ? PROTEIN_G_PER_KG.lose : PROTEIN_G_PER_KG.default;
}

export type MacroAdjustment = 'fat_lowered' | 'carbs_zero';

export type Macros = {
  protein: number;
  fat: number;
  carbs: number;
  /** Fat before the "minimum" rule, g (for the explanation) */
  fatFromPercent: number;
  /** Carbs before rounding, g */
  carbsRaw: number;
  adjustments: MacroAdjustment[];
};

export type MacroInput = {
  kcal: number;
  weightKg: number;
  proteinGPerKg: number;
  fatPercent: number;
  /** Manually fixed grams: used as-is, carbs are the remainder */
  fixedProtein?: number;
  fixedFat?: number;
};

const remainderCarbs = (kcal: number, protein: number, fat: number) =>
  (kcal - protein * KCAL_PER_G.protein - fat * KCAL_PER_G.fat) / KCAL_PER_G.carbs;

/**
 * 1. protein = g/kg × weight
 * 2. fat = max(percent × kcal / 9, 0.8 g/kg)
 * 3. carbs = remainder / 4; if < 0, fat drops to 0.6 g/kg; if still < 0, carbs = 0.
 * Grams are rounded to integers (Math.round); carbs use the rounded protein and fat.
 */
export function macros(input: MacroInput): Macros {
  const { kcal, weightKg, proteinGPerKg, fatPercent, fixedProtein, fixedFat } = input;
  const protein = fixedProtein ?? Math.round(proteinGPerKg * weightKg);
  const fatFromPercent = ((fatPercent / 100) * kcal) / KCAL_PER_G.fat;
  let fat = fixedFat ?? Math.round(Math.max(fatFromPercent, FAT.minGPerKg * weightKg));
  const adjustments: MacroAdjustment[] = [];

  let carbsRaw = remainderCarbs(kcal, protein, fat);
  if (carbsRaw < 0 && fixedFat === undefined) {
    const floor = Math.round(FAT.floorGPerKg * weightKg);
    if (floor < fat) {
      fat = floor;
      adjustments.push('fat_lowered');
      carbsRaw = remainderCarbs(kcal, protein, fat);
    }
  }
  if (carbsRaw < 0) adjustments.push('carbs_zero');
  const carbs = Math.max(0, Math.round(carbsRaw));
  return { protein, fat, carbs, fatFromPercent, carbsRaw, adjustments };
}

/** §4.4: 14 g per 1000 kcal, rounded */
export function fiberTarget(kcal: number): number {
  return Math.round((FIBER_G_PER_1000_KCAL * kcal) / 1000);
}
