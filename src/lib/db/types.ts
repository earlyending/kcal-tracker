// Data model from docs/ARCHITECTURE.md. foods/recipes/log are created in schema v1 but used from phase 3.
import type { Profile } from '../nutrition/types';

/** Everything per 100 g; undefined = no data (never 0). */
export type Nutrients = {
  kcal?: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  fiber?: number;
  sugar?: number;
  satFat?: number;
  salt?: number;
  alcohol?: number;
  micro?: Record<string, number>;
};

export type Serving = { label: string; grams: number };

export type Food = {
  id: string;
  source: 'local' | 'off' | 'usda' | 'custom' | 'recipe';
  sourceId?: string;
  barcode?: string;
  name: string;
  brand?: string;
  aliases?: string[];
  per100g: Nutrients;
  servings: Serving[];
  densityGPerMl?: number;
  qualityFlag?: 'ok' | 'suspicious';
  favorite?: boolean;
  lastUsedAt?: number;
  updatedAt: number;
};

/** Ingredient with a snapshot of its values: editing or deleting the food later does not change the recipe. */
export type RecipeIngredient = { foodId: string; name: string; per100g: Nutrients; grams: number };

export type Recipe = {
  id: string;
  name: string;
  ingredients: RecipeIngredient[];
  /** Weight of the finished dish; without it the raw weights are summed (NUTRITION_MATH §6) */
  cookedWeightG?: number;
  servingsCount?: number;
  /** The Food (source 'recipe') that represents this recipe in search and the diary */
  foodId: string;
  /** Shipped with the app («усреднённый рецепт»), rebuilt from the local base */
  builtIn?: boolean;
  updatedAt: number;
};

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type LogEntry = {
  id: string;
  date: string; // local 'YYYY-MM-DD'
  meal: Meal;
  foodId?: string;
  snapshot: { name: string; brand?: string; per100g: Nutrients };
  grams: number;
  /** How the amount was entered, for display: "2 × 1 шт (крупное)", "250 мл". Not indexed. */
  amountLabel?: string;
  /** «Только калории»: snapshot.per100g holds the totals and grams = 100. Not indexed. */
  quick?: boolean;
  createdAt: number;
};

/** One line of a set: what a diary entry would hold. Values are refreshed from the food when added. */
export type MealSetItem = Pick<LogEntry, 'foodId' | 'snapshot' | 'grams' | 'amountLabel' | 'quick'>;

/** «Набор»: several foods added to the diary with one tap («мой обычный завтрак»). Schema v2. */
export type MealSet = {
  id: string;
  name: string;
  items: MealSetItem[];
  lastUsedAt?: number;
  updatedAt: number;
};

export type WeightEntry = { date: string; kg: number };

/** The single profile row */
export type ProfileRecord = Profile & { id: 'me'; updatedAt: number };

export type SettingRecord = { key: string; value: unknown };

/** One drink of water (phase 7). Several per day; the day's total is their sum. */
export type WaterEntry = {
  id: string;
  date: string; // local 'YYYY-MM-DD'
  ml: number;
  createdAt: number;
};

/** Active Energy of one day from Apple Health (phase 8, NUTRITION_MATH §13). One record per date. */
export type ActivityRecord = {
  date: string; // local 'YYYY-MM-DD'
  activeKcal: number;
  /** When the value was last sent from the shortcut (ms) */
  updatedAt: number;
};
