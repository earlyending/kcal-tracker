import type { PortionSettings } from './portion';

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type Goal = 'lose' | 'maintain' | 'gain';

export type NormOverrides = {
  kcal?: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  fiber?: number;
};

export type WatchSettings = {
  enabled: boolean;
  /** 50–100 %: share of the Active Energy that is counted */
  trustPercent: number;
};

/** One day of Active Energy from Apple Health, kcal (phase 8). */
export type DayActivity = { activeKcal: number; trustPercent: number };

/** User profile (docs/ARCHITECTURE.md). Current weight is NOT here: it is the latest WeightEntry. */
export type Profile = {
  sex: Sex;
  birthDate: string; // local 'YYYY-MM-DD'
  heightCm: number;
  activity: Activity;
  goal: Goal;
  rateKgPerWeek: number;
  proteinGPerKg?: number;
  fatPercent?: number;
  overrides?: NormOverrides;
  /** Optional target weight for the forecast (phase 6). Not used by the norm formulas. */
  targetWeightKg?: number;
  /** Own daily water goal, ml (phase 7). Absent = the default from NUTRITION_MATH §11. */
  waterGoalMl?: number;
  /** Apple Watch Active Energy drives the norm on days with data (phase 8, NUTRITION_MATH §13). */
  watch?: WatchSettings;
  /** «Порция за один раз» (NUTRITION_MATH §15). Absent = 3 meals and a snack, calculated grams. */
  portion?: Partial<PortionSettings>;
  /** The hour when the day of the diary ends (lib/day.ts). Absent = 6. */
  dayEndHour?: number;
};
