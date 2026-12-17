import { recipeFoodId, recipeToFood } from '../nutrition/recipes';
import type { TrackerDB } from './db';
import { newId } from './diaryRepo';
import type { Food, Recipe } from './types';

export type RecipeInput = Pick<Recipe, 'name' | 'ingredients' | 'cookedWeightG' | 'servingsCount'>;

/** Creates or updates an own recipe together with its Food. Returns the Food. */
export async function saveRecipe(
  db: TrackerDB,
  input: RecipeInput,
  existingId?: string,
): Promise<Food> {
  const id = existingId ?? newId();
  const recipe: Recipe = {
    id,
    name: input.name.trim(),
    ingredients: input.ingredients,
    ...(input.cookedWeightG ? { cookedWeightG: input.cookedWeightG } : {}),
    ...(input.servingsCount ? { servingsCount: input.servingsCount } : {}),
    foodId: recipeFoodId(id),
    updatedAt: Date.now(),
  };
  return db.transaction('rw', db.recipes, db.foods, async () => {
    const previous = await db.foods.get(recipe.foodId);
    const food = recipeToFood(recipe, previous);
    if (!food) throw new Error('Recipe cannot be calculated');
    await db.recipes.put(recipe);
    await db.foods.put(food);
    return food;
  });
}

/** Deletes a recipe and its Food; returns both for «Отменить». Diary entries keep their snapshots. */
export async function deleteRecipe(
  db: TrackerDB,
  recipeId: string,
): Promise<{ recipe: Recipe; food?: Food } | undefined> {
  return db.transaction('rw', db.recipes, db.foods, async () => {
    const recipe = await db.recipes.get(recipeId);
    if (!recipe) return undefined;
    const food = await db.foods.get(recipe.foodId);
    await db.recipes.delete(recipeId);
    await db.foods.delete(recipe.foodId);
    return food ? { recipe, food } : { recipe };
  });
}

export async function restoreRecipe(db: TrackerDB, saved: { recipe: Recipe; food?: Food }) {
  await db.transaction('rw', db.recipes, db.foods, async () => {
    await db.recipes.put(saved.recipe);
    if (saved.food) await db.foods.put(saved.food);
  });
}
