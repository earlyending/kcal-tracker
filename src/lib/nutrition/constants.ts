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

/** §13: how much of the Apple Watch Active Energy is counted, % */
export const WATCH_TRUST = { min: 50, max: 100, default: 100, step: 10 } as const;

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

/**
 * §9: daily reference values for vitamins and minerals — EU NRV for adults,
 * Regulation (EU) No 1169/2011, Annex XIII, Part A. Same for men and women.
 * Only the nutrients our food data has (keys of Nutrients.micro). Order = display order.
 */
export const MICRO_NRV: { key: string; title: string; unit: 'мг' | 'мкг'; nrv: number }[] = [
  { key: 'vitA_ug', title: 'Витамин A', unit: 'мкг', nrv: 800 },
  { key: 'vitC_mg', title: 'Витамин C', unit: 'мг', nrv: 80 },
  { key: 'vitD_ug', title: 'Витамин D', unit: 'мкг', nrv: 5 },
  { key: 'vitE_mg', title: 'Витамин E', unit: 'мг', nrv: 12 },
  { key: 'vitK_ug', title: 'Витамин K', unit: 'мкг', nrv: 75 },
  { key: 'vitB6_mg', title: 'Витамин B6', unit: 'мг', nrv: 1.4 },
  { key: 'folate_ug', title: 'Фолаты (B9)', unit: 'мкг', nrv: 200 },
  { key: 'vitB12_ug', title: 'Витамин B12', unit: 'мкг', nrv: 2.5 },
  { key: 'potassium_mg', title: 'Калий', unit: 'мг', nrv: 2000 },
  { key: 'calcium_mg', title: 'Кальций', unit: 'мг', nrv: 800 },
  { key: 'phosphorus_mg', title: 'Фосфор', unit: 'мг', nrv: 700 },
  { key: 'magnesium_mg', title: 'Магний', unit: 'мг', nrv: 375 },
  { key: 'iron_mg', title: 'Железо', unit: 'мг', nrv: 14 },
  { key: 'zinc_mg', title: 'Цинк', unit: 'мг', nrv: 10 },
];

/**
 * §9: daily maximums («что ограничивать») — EU Reference Intakes for an adult,
 * Regulation (EU) No 1169/2011, Annex XIII, Part B. In grams.
 */
export const LIMIT_RI = { sugar: 90, satFat: 20, salt: 6 } as const;

/** §11: default daily water goal, ml (80 % of EFSA adequate intake; ~20 % comes with food) */
export const WATER_DEFAULT_ML: Record<Sex, number> = { male: 2000, female: 1600 };
/** Limits for an own water goal and for one drink, ml (input sanity) */
export const WATER_LIMITS = {
  goal: { min: 500, max: 6000 },
  drink: { min: 1, max: 3000 },
} as const;
/** The «+» button and one glass on the water card */
export const WATER_GLASS_ML = 250;

/**
 * §15: protein for one meal, g per kg of body weight. `from` is where muscles answer almost fully
 * (Moore 2015, ISSN 2017: 0.25; after 65: 0.4), `to` is the top of what is usually advised
 * (Schoenfeld & Aragon 2018: 2.2 g/kg a day in 4 meals = 0.55; Moore 2015 after 65: 0.6).
 * It is NOT a limit: more is absorbed and used too (Trommelen 2023).
 */
export const PROTEIN_PER_MEAL_G_PER_KG = {
  adult: { from: 0.25, to: 0.55 },
  older: { from: 0.4, to: 0.6 },
} as const;

/** §15: how the day is divided into meals and when a line about a meal is worth showing */
export const PORTION = {
  /** The studies are about adults */
  adultFromYears: 18,
  /** Between 22 and 71 years nobody measured where the need grows; 65 is an assumption */
  olderFromYears: 65,
  /** Weight above this BMI does not raise the portion (Weijs 2025, Dekker 2022) */
  bmiCap: 30,
  /** Main meals and a snack by default; a snack is half of a main meal (assumptions) */
  mealsDefault: 3,
  snackDefault: true,
  snackShare: 0.5,
  roundingG: 5,
  /** An own portion of protein counts as reached within ± 25 % (assumption) */
  ownTolerance: 0.25,
  /** Less protein in a meal (a cup of coffee) is not worth a line, g */
  silentBelowG: 5,
  /** Fat and carbs: mentioned from 1.5 even shares and this many grams above one (assumptions) */
  moreTimes: 1.5,
  moreG: { fat: 10, carbs: 30 },
} as const;
