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
};
