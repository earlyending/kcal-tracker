// All numbers come from docs/NUTRITION_MATH.md. Change them there first, then here.
import type { Activity, Goal, Sex } from './types';

/** §4: energy per gram */
export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9, alcohol: 7 } as const;

/** §1: Mifflin — St Jeor sex constant */
export const BMR_SEX_CONSTANT: Record<Sex, number> = { male: 5, female: -161 };

/** §2: activity factors and their UI descriptions */
export const ACTIVITY_FACTORS: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_OPTIONS: { value: Activity; title: string; description: string }[] = [
  { value: 'sedentary', title: 'Минимальная', description: 'Сидячая работа, почти без движения' },
  {
    value: 'light',
    title: 'Лёгкая',
    description: 'Лёгкая активность / тренировки 1–3 раза в неделю',
  },
  {
    value: 'moderate',
    title: 'Умеренная',
    description: 'Умеренная активность / 3–5 тренировок в неделю',
  },
  {
    value: 'active',
    title: 'Высокая',
    description: 'Высокая активность / 6–7 тренировок в неделю',
  },
  { value: 'very_active', title: 'Очень высокая', description: 'Физическая работа + тренировки' },
];

export const GOAL_OPTIONS: { value: Goal; title: string }[] = [
  { value: 'lose', title: 'Похудеть' },
  { value: 'maintain', title: 'Держать вес' },
  { value: 'gain', title: 'Набрать' },
];

/** §3: 1 kg of body fat ≈ 7700 kcal */
export const KCAL_PER_KG_BODY_FAT = 7700;

/** §3: safe rate ranges, kg per week */
export const RATE_RANGES = {
  lose: { min: 0.25, max: 1.0, default: 0.5, step: 0.05 },
  gain: { min: 0.1, max: 0.5, default: 0.25, step: 0.05 },
} as const;

/** §3: weight loss no faster than 1% of body weight per week */
export const MAX_LOSS_FRACTION_OF_BODY_WEIGHT = 0.01;

/** §3: soft warning below these targets */
export const MIN_SAFE_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };

/** §3: target calories are rounded to 10 kcal */
export const TARGET_KCAL_ROUNDING = 10;

/** §4.1: protein, g per kg */
export const PROTEIN_G_PER_KG = { lose: 1.8, default: 1.6, min: 1.2, max: 2.2, step: 0.1 } as const;

/** §4.2–4.3: fat */
export const FAT = {
  percentDefault: 25,
  percentMin: 20,
  percentMax: 35,
  minGPerKg: 0.8,
  floorGPerKg: 0.6,
} as const;

/** §4.4: fiber reference */
export const FIBER_G_PER_1000_KCAL = 14;

/** Input sanity limits for the profile form (not from NUTRITION_MATH; UI validation only). */
export const INPUT_LIMITS = {
  heightCm: { min: 100, max: 250 },
  weightKg: { min: 30, max: 300 },
  ageYears: { min: 14, max: 100 },
} as const;
