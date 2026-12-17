import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TrackerDB } from '../db/db';
import type { Food } from '../db/types';
import { computeRecipe } from '../nutrition/recipes';
import { BUILTIN_RECIPES, buildBuiltinRecipes, ensureBuiltinRecipes } from './builtinRecipes';
import { importLocalBase, type LocalBaseFile } from './localBase';
import baseJson from '../../../public/data/foods.ru.json?raw';

const base = JSON.parse(baseJson) as LocalBaseFile;
const foods = new Map<string, Food>(
  base.foods.map((f) => [
    f.id,
    { ...f, source: 'local', sourceId: String(f.fdcId), updatedAt: 0 } as Food,
  ]),
);

describe('built-in recipes', () => {
  it('every ingredient exists in the local base and every recipe is calculable', () => {
    for (const def of BUILTIN_RECIPES) {
      for (const [id] of def.ingredients) expect(foods.has(id), `${def.name}: ${id}`).toBe(true);
    }
    const recipes = buildBuiltinRecipes(foods, 1);
    expect(recipes).toHaveLength(BUILTIN_RECIPES.length);
    for (const r of recipes) {
      const res = computeRecipe(r.ingredients, r.cookedWeightG, r.servingsCount);
      expect(res.ok, r.name).toBe(true);
      // sanity: home dishes are between 30 and 400 kcal / 100 g
      if (res.ok) expect(res.per100g.kcal, r.name).toBeGreaterThan(30);
      if (res.ok) expect(res.per100g.kcal, r.name).toBeLessThan(400);
    }
  });

  it('omelet is computed from USDA values only', () => {
    const omelet = buildBuiltinRecipes(foods).find((r) => r.id === 'builtin-omelet');
    const egg = foods.get('usda-171287')?.per100g.kcal ?? NaN;
    const milk = foods.get('usda-171265')?.per100g.kcal ?? NaN;
    const butter = foods.get('usda-173430')?.per100g.kcal ?? NaN;
    const res = omelet && computeRecipe(omelet.ingredients, omelet.cookedWeightG, 1);
    expect(res?.ok && res.totals.values.kcal).toBeCloseTo(
      egg * 1.5 + milk * 0.6 + butter * 0.1,
      10,
    );
  });

  it('soups add water to the finished weight', () => {
    const borsch = buildBuiltinRecipes(foods).find((r) => r.id === 'builtin-borsch');
    expect(borsch?.cookedWeightG).toBe(1450 + 2000);
  });

  it('a missing ingredient skips the recipe instead of guessing', () => {
    const partial = new Map(foods);
    partial.delete('usda-171287'); // egg
    const names = buildBuiltinRecipes(partial).map((r) => r.id);
    expect(names).not.toContain('builtin-omelet');
    expect(names).toContain('builtin-borsch');
  });
});

describe('ensureBuiltinRecipes', () => {
  let db: TrackerDB;
  let n = 0;
  beforeEach(() => {
    db = new TrackerDB(`builtin-test-${n++}`);
  });
  afterEach(async () => {
    await db.delete();
  });

  it('waits for the base, then creates recipes once and keeps favourites on rebuild', async () => {
    expect(await ensureBuiltinRecipes(db)).toBe(0); // no base yet
    await importLocalBase(db, base);
    expect(await ensureBuiltinRecipes(db)).toBe(BUILTIN_RECIPES.length);
    expect(await ensureBuiltinRecipes(db)).toBe(0); // same version
    expect(await db.recipes.count()).toBe(BUILTIN_RECIPES.length);
    const food = await db.foods.get('recipe-builtin-borsch');
    expect(food).toMatchObject({ source: 'recipe', name: 'Борщ с говядиной' });

    await db.foods.update('recipe-builtin-borsch', { favorite: true });
    await importLocalBase(db, { ...base, version: base.version + 1 }); // new base → rebuild
    await ensureBuiltinRecipes(db);
    expect((await db.foods.get('recipe-builtin-borsch'))?.favorite).toBe(true);
  });

  it('an upgrade also recomputes own recipes (v2 adds vitamins), keeping favourites', async () => {
    await importLocalBase(db, base);
    const buckwheat = foods.get('usda-170686');
    expect(buckwheat?.per100g.micro?.iron_mg).toBeDefined();
    await db.recipes.put({
      id: 'own1',
      foodId: 'recipe-own1',
      name: 'Моя гречка',
      ingredients: [
        { foodId: 'usda-170686', name: 'Гречка', per100g: buckwheat?.per100g ?? {}, grams: 300 },
      ],
      updatedAt: 1,
    });
    // the food saved by an older version: no vitamins, marked favourite
    await db.foods.put({
      id: 'recipe-own1',
      source: 'recipe',
      sourceId: 'own1',
      name: 'Моя гречка',
      per100g: { kcal: 92 },
      servings: [],
      favorite: true,
      updatedAt: 1,
    });
    await db.settings.put({ key: 'builtinRecipesVersion', value: 1 });
    await ensureBuiltinRecipes(db);
    const food = await db.foods.get('recipe-own1');
    expect(food?.per100g.micro?.iron_mg).toBeCloseTo(buckwheat?.per100g.micro?.iron_mg ?? -1);
    expect(food?.favorite).toBe(true);
  });
});
