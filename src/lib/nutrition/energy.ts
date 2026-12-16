// NUTRITION_MATH.md §1–§3
import {
  ACTIVITY_FACTORS,
  BMR_SEX_CONSTANT,
  KCAL_PER_KG_BODY_FAT,
  MAX_LOSS_FRACTION_OF_BODY_WEIGHT,
  MIN_SAFE_KCAL,
  RATE_RANGES,
  TARGET_KCAL_ROUNDING,
} from './constants';
import type { Activity, Goal, Sex } from './types';

/** §1 Mifflin — St Jeor */
export function bmr(sex: Sex, weightKg: number, heightCm: number, ageYears: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * ageYears + BMR_SEX_CONSTANT[sex];
}

/** §2 */
export function tdee(bmrKcal: number, activity: Activity): number {
  return bmrKcal * ACTIVITY_FACTORS[activity];
}

/** Max allowed loss rate for this weight: min(1.0 kg, 1% of body weight). */
export function maxLossRate(weightKg: number): number {
  return Math.min(RATE_RANGES.lose.max, weightKg * MAX_LOSS_FRACTION_OF_BODY_WEIGHT);
}

/**
 * §3 Rate actually used in the calculation, kept inside the safe range.
 * Loss: 0.25–1.0 kg/week and never above 1% of body weight (the 1% cap wins over the 0.25 minimum).
 * Gain: 0.1–0.5 kg/week. Maintain: 0.
 */
export function effectiveRate(goal: Goal, rateKgPerWeek: number, weightKg: number): number {
  if (goal === 'maintain') return 0;
  const range = RATE_RANGES[goal];
  const rate = Number.isFinite(rateKgPerWeek) ? rateKgPerWeek : range.default;
  const clamped = Math.min(Math.max(rate, range.min), range.max);
  return goal === 'lose' ? Math.min(clamped, maxLossRate(weightKg)) : clamped;
}

/** §3 kcal per day for a rate in kg/week */
export function dailyDelta(rateKgPerWeek: number): number {
  return (rateKgPerWeek * KCAL_PER_KG_BODY_FAT) / 7;
}

export function roundTargetKcal(kcal: number): number {
  return Math.round(kcal / TARGET_KCAL_ROUNDING) * TARGET_KCAL_ROUNDING;
}

/** §3 target before rounding */
export function rawTargetKcal(tdeeKcal: number, goal: Goal, rateKgPerWeek: number): number {
  const delta = dailyDelta(rateKgPerWeek);
  if (goal === 'lose') return tdeeKcal - delta;
  if (goal === 'gain') return tdeeKcal + delta;
  return tdeeKcal;
}

export type KcalWarning = 'below_bmr' | 'below_safe_minimum';

/** §3 soft warnings (input is never blocked) */
export function kcalWarnings(targetKcal: number, bmrKcal: number, sex: Sex): KcalWarning[] {
  const warnings: KcalWarning[] = [];
  if (targetKcal < bmrKcal) warnings.push('below_bmr');
  if (targetKcal < MIN_SAFE_KCAL[sex]) warnings.push('below_safe_minimum');
  return warnings;
}
