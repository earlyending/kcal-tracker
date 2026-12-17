// NUTRITION_MATH.md §6 — recipes.
import type { Food, Nutrients, Recipe, RecipeIngredient } from '../db/types';
import { MACRO_KEYS, sumEntries, type Totals } from './entries';

const validNum = (n: number | undefined): n is number =>
  n !== undefined && Number.isFinite(n) && n >= 0;

export const RECIPE_PORTION_LABEL = '1 порция';
export const RECIPE_WHOLE_LABEL = 'всё блюдо';

export type RecipeResult =
  | {
      ok: true;
      totals: Totals;
      rawWeightG: number;
      finalWeightG: number;
      /** Only nutrients known for every ingredient; the rest is «нет данных» */
      per100g: Nutrients;
      perServing?: Nutrients;
      servingG?: number;
    }
  | { ok: false; error: string };

/**
 * total = Σ value_per_100g × grams / 100
 * per 100 g = total × 100 / cooked weight (or the sum of raw weights)
 * per serving = total / servings
 */
export function computeRecipe(
  ingredients: Pick<RecipeIngredient, 'per100g' | 'grams'>[],
  cookedWeightG?: number,
  servingsCount?: number,
): RecipeResult {
  const used = ingredients.filter((i) => Number.isFinite(i.grams) && i.grams > 0);
  if (used.length === 0) return { ok: false, error: 'Добавьте хотя бы один продукт с весом' };
  const totals = sumEntries(used);
  const rawWeightG = used.reduce((s, i) => s + i.grams, 0);
  const finalWeightG =
    cookedWeightG !== undefined && Number.isFinite(cookedWeightG) && cookedWeightG > 0
      ? cookedWeightG
      : rawWeightG;

  const per100g: Nutrients = {};
  const perServing: Nutrients = {};
  const servings =
    servingsCount !== undefined && Number.isFinite(servingsCount) && servingsCount >= 1
      ? servingsCount
      : undefined;
  for (const key of MACRO_KEYS) {
    if (totals.missing[key] > 0) continue; // partial sum would look exact: show «нет данных»
    per100g[key] = (totals.values[key] * 100) / finalWeightG;
    if (servings) perServing[key] = totals.values[key] / servings;
  }
  // Vitamins/minerals: same rule — only those known for EVERY ingredient (§6)
  const microKeys = Object.keys(used[0]?.per100g.micro ?? {}).filter((k) =>
    used.every((i) => validNum(i.per100g.micro?.[k])),
  );
  if (microKeys.length > 0) {
    const micro100: Record<string, number> = {};
    const microServing: Record<string, number> = {};
    for (const k of microKeys) {
      const total = used.reduce((sum, i) => sum + ((i.per100g.micro?.[k] ?? 0) * i.grams) / 100, 0);
      micro100[k] = (total * 100) / finalWeightG;
      if (servings) microServing[k] = total / servings;
    }
    per100g.micro = micro100;
    if (servings) perServing.micro = microServing;
  }
  if (per100g.kcal === undefined) {
    return { ok: false, error: 'У одного из продуктов нет калорий — его нельзя посчитать' };
  }
  return {
    ok: true,
    totals,
    rawWeightG,
    finalWeightG,
    per100g,
    ...(servings ? { perServing, servingG: finalWeightG / servings } : {}),
  };
}

export const recipeFoodId = (recipeId: string) => `recipe-${recipeId}`;

/** The Food that stands for a recipe in search and in the diary. */
export function recipeToFood(recipe: Recipe, previous?: Food): Food | undefined {
  const r = computeRecipe(recipe.ingredients, recipe.cookedWeightG, recipe.servingsCount);
  if (!r.ok) return undefined;
  const servings = [{ label: RECIPE_WHOLE_LABEL, grams: r.finalWeightG }];
  if (r.servingG !== undefined)
    servings.unshift({ label: RECIPE_PORTION_LABEL, grams: r.servingG });
  const food: Food = {
    id: recipe.foodId,
    source: 'recipe',
    sourceId: recipe.id,
    name: recipe.name,
    aliases: ['рецепт'],
    per100g: r.per100g,
    servings,
    updatedAt: recipe.updatedAt,
  };
  if (previous?.favorite) food.favorite = true;
  if (previous?.lastUsedAt !== undefined) food.lastUsedAt = previous.lastUsedAt;
  return food;
}
