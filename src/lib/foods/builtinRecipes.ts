// Built-in «усреднённые» recipes of typical home dishes. Only ingredient weights are written here;
// all nutrition values come from the local USDA base at run time (never typed by hand).
import type { TrackerDB } from '../db/db';
import type { Food, Recipe } from '../db/types';
import { recipeFoodId, recipeToFood } from '../nutrition/recipes';

/** Bump when the list or the weights change: phones rebuild their built-in recipes. */
/** 2: recipes now carry vitamins/minerals (phase 7) — re-save the built-ins */
export const BUILTIN_RECIPES_VERSION = 2;
export const BUILTIN_RECIPES_KEY = 'builtinRecipesVersion';

export const isBuiltInRecipeFood = (food: Pick<Food, 'id'>) =>
  food.id.startsWith('recipe-builtin-');

type Def = {
  slug: string;
  name: string;
  /** [local base id, grams] — raw weights unless the food name says otherwise */
  ingredients: [string, number][];
  /** Water for soups / cereals: adds weight, no nutrients; finished weight = ingredients + water */
  waterG?: number;
  servings: number;
};

export const BUILTIN_RECIPES: Def[] = [
  {
    slug: 'borsch',
    name: 'Борщ с говядиной',
    ingredients: [
      ['usda-171757', 300], // говядина постная
      ['usda-169145', 300], // свёкла
      ['usda-169975', 300], // капуста
      ['usda-170026', 300], // картофель
      ['usda-170393', 100], // морковь
      ['usda-170000', 100], // лук
      ['usda-170459', 30], // томатная паста
      ['usda-171025', 20], // масло подсолнечное
    ],
    waterG: 2000,
    servings: 8,
  },
  {
    slug: 'chicken-noodle-soup',
    name: 'Куриный суп с лапшой',
    ingredients: [
      ['usda-171077', 300], // куриная грудка
      ['usda-170026', 200], // картофель
      ['usda-170393', 80], // морковь
      ['usda-170000', 80], // лук
      ['usda-169736', 60], // макароны сухие
    ],
    waterG: 1500,
    servings: 6,
  },
  {
    slug: 'plov',
    name: 'Плов с бараниной',
    ingredients: [
      ['usda-174311', 400], // баранина
      ['usda-168931', 400], // рис круглозёрный сухой
      ['usda-170393', 300], // морковь
      ['usda-170000', 200], // лук
      ['usda-171025', 80], // масло
      ['usda-169230', 30], // чеснок
    ],
    waterG: 600,
    servings: 6,
  },
  {
    slug: 'olivier',
    name: 'Салат оливье',
    ingredients: [
      ['usda-170440', 300], // картофель варёный
      ['usda-170394', 100], // морковь варёная
      ['usda-173424', 200], // яйцо варёное
      ['usda-172013', 250], // колбаса варёная
      ['usda-168558', 150], // огурец солёный
      ['usda-170104', 150], // горошек консервированный
      ['usda-171009', 150], // майонез
    ],
    servings: 6,
  },
  {
    slug: 'vinegret',
    name: 'Винегрет',
    ingredients: [
      ['usda-169146', 200], // свёкла варёная
      ['usda-170440', 200], // картофель варёный
      ['usda-170394', 100], // морковь варёная
      ['usda-168558', 100], // огурец солёный
      ['usda-169279', 100], // капуста квашеная
      ['usda-170104', 100], // горошек
      ['usda-171025', 30], // масло
    ],
    servings: 5,
  },
  {
    slug: 'vegetable-salad',
    name: 'Салат из огурцов и помидоров со сметаной',
    ingredients: [
      ['usda-168409', 200], // огурец
      ['usda-170457', 200], // помидор
      ['usda-170000', 30], // лук
      ['usda-171257', 60], // сметана 20%
      ['usda-172233', 10], // укроп
    ],
    servings: 3,
  },
  {
    slug: 'syrniki',
    name: 'Сырники',
    ingredients: [
      ['usda-172179', 500], // творог 4%
      ['usda-171287', 100], // яйцо (2 шт)
      ['usda-168894', 80], // мука
      ['usda-169655', 40], // сахар
      ['usda-171025', 30], // масло для жарки
    ],
    servings: 4,
  },
  {
    slug: 'omelet',
    name: 'Омлет',
    ingredients: [
      ['usda-171287', 150], // 3 яйца
      ['usda-171265', 60], // молоко 3,2%
      ['usda-173430', 10], // масло сливочное
    ],
    servings: 1,
  },
  {
    slug: 'oatmeal-milk',
    name: 'Овсянка на молоке',
    ingredients: [
      ['usda-173904', 50], // овсяные хлопья
      ['usda-171265', 250], // молоко 3,2%
      ['usda-169655', 10], // сахар
    ],
    servings: 1,
  },
  {
    slug: 'buckwheat-butter',
    name: 'Гречка с маслом',
    ingredients: [
      ['usda-170686', 200], // гречка варёная
      ['usda-173430', 10], // масло сливочное
    ],
    servings: 1,
  },
  {
    slug: 'navy-pasta',
    name: 'Макароны по-флотски',
    ingredients: [
      ['usda-169737', 600], // макароны варёные
      ['usda-171796', 300], // фарш говяжий 15%
      ['usda-170000', 100], // лук
      ['usda-171025', 15], // масло
    ],
    servings: 4,
  },
  {
    slug: 'cutlets',
    name: 'Котлеты домашние (свинина + говядина)',
    ingredients: [
      ['usda-167902', 250], // фарш свиной
      ['usda-171796', 250], // фарш говяжий 15%
      ['usda-170000', 100], // лук
      ['usda-171287', 50], // яйцо
      ['usda-174924', 60], // хлеб белый
      ['usda-171265', 60], // молоко
      ['usda-171025', 30], // масло для жарки
    ],
    servings: 8,
  },
];

/** Builds recipes from the base. A recipe with a missing ingredient is skipped, never guessed. */
export function buildBuiltinRecipes(foods: Map<string, Food>, now = Date.now()): Recipe[] {
  const recipes: Recipe[] = [];
  for (const def of BUILTIN_RECIPES) {
    const ingredients = def.ingredients.map(([id, grams]) => {
      const f = foods.get(id);
      return f ? { foodId: id, name: f.name, per100g: f.per100g, grams } : undefined;
    });
    if (ingredients.some((i) => i === undefined)) continue;
    const used = ingredients as NonNullable<(typeof ingredients)[number]>[];
    const raw = used.reduce((s, i) => s + i.grams, 0);
    const id = `builtin-${def.slug}`;
    recipes.push({
      id,
      name: def.name,
      ingredients: used,
      ...(def.waterG ? { cookedWeightG: raw + def.waterG } : {}),
      servingsCount: def.servings,
      foodId: recipeFoodId(id),
      builtIn: true,
      updatedAt: now,
    });
  }
  return recipes;
}

/** (Re)creates built-in recipes when their version changes; keeps favourite / recent marks. */
export async function ensureBuiltinRecipes(db: TrackerDB): Promise<number> {
  const stored = (await db.settings.get(BUILTIN_RECIPES_KEY))?.value;
  if (stored === BUILTIN_RECIPES_VERSION) return 0;
  return db.transaction('rw', db.foods, db.recipes, db.settings, async () => {
    const local = await db.foods.where('source').equals('local').toArray();
    if (local.length === 0) return 0; // base not imported yet: try next time
    const recipes = buildBuiltinRecipes(new Map(local.map((f) => [f.id, f])));
    const oldBuiltIn = (await db.recipes.toArray()).filter((r) => r.builtIn);
    const keep = new Set(recipes.map((r) => r.id));
    const gone = oldBuiltIn.filter((r) => !keep.has(r.id));
    await db.recipes.bulkDelete(gone.map((r) => r.id));
    await db.foods.bulkDelete(gone.map((r) => r.foodId));
    for (const recipe of recipes) {
      const food = recipeToFood(recipe, await db.foods.get(recipe.foodId));
      if (!food) continue;
      await db.recipes.put(recipe);
      await db.foods.put(food);
    }
    // Own recipes are recomputed too, so they pick up what a new version adds (v2: vitamins).
    // Only the recipe's food changes; diary entries keep their snapshots.
    for (const recipe of (await db.recipes.toArray()).filter((r) => !r.builtIn)) {
      const food = recipeToFood(recipe, await db.foods.get(recipe.foodId));
      if (food) await db.foods.put(food);
    }
    await db.settings.put({ key: BUILTIN_RECIPES_KEY, value: BUILTIN_RECIPES_VERSION });
    return recipes.length;
  });
}
