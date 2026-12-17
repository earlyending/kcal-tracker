import { describe, expect, it } from 'vitest';
import type { Recipe } from '../db/types';
import { computeRecipe, recipeToFood } from './recipes';

// USDA SR Legacy per 100 g: buckwheat cooked (170686) and butter (173430)
const buckwheat = { kcal: 92, protein: 3.38, fat: 0.62, carbs: 19.94 };
const butter = { kcal: 717, protein: 0.85, fat: 81.11, carbs: 0.06 };

describe('NUTRITION_MATH §6 recipes', () => {
  it('totals, per 100 g by raw weight, per serving', () => {
    const r = computeRecipe(
      [
        { per100g: buckwheat, grams: 200 },
        { per100g: butter, grams: 10 },
      ],
      undefined,
      2,
    );
    if (!r.ok) throw new Error(r.error);
    // total kcal = 92 × 2 + 717 × 0,1 = 184 + 71,7 = 255,7
    expect(r.totals.values.kcal).toBeCloseTo(255.7, 10);
    expect(r.rawWeightG).toBe(210);
    expect(r.finalWeightG).toBe(210);
    expect(r.per100g.kcal).toBeCloseTo((255.7 * 100) / 210, 10); // 121,76
    expect(r.perServing?.kcal).toBeCloseTo(127.85, 10);
    expect(r.servingG).toBe(105);
  });

  it('cooked weight changes per 100 g, not the total', () => {
    // 100 g dry buckwheat (346 kcal) cooked to 300 g → 115,3 kcal / 100 g
    const r = computeRecipe([{ per100g: { kcal: 346, protein: 13.25 }, grams: 100 }], 300);
    expect(r.ok && r.totals.values.kcal).toBe(346);
    expect(r.ok && r.per100g.kcal).toBeCloseTo(115.33, 2);
    // evaporated (less than raw) works too
    const fried = computeRecipe([{ per100g: { kcal: 100 }, grams: 500 }], 400);
    expect(fried.ok && fried.per100g.kcal).toBe(125);
  });

  it('a nutrient unknown for any ingredient is «нет данных», not a partial sum', () => {
    const r = computeRecipe([
      { per100g: { kcal: 100, protein: 5 }, grams: 100 },
      { per100g: { kcal: 50 }, grams: 100 },
    ]);
    expect(r.ok && r.per100g).toEqual({ kcal: 75 });
  });

  it('edge cases: no ingredients, 0 g only, no kcal, bad cooked weight / servings', () => {
    expect(computeRecipe([]).ok).toBe(false);
    expect(computeRecipe([{ per100g: buckwheat, grams: 0 }]).ok).toBe(false);
    expect(computeRecipe([{ per100g: { protein: 5 }, grams: 100 }])).toEqual({
      ok: false,
      error: 'У одного из продуктов нет калорий — его нельзя посчитать',
    });
    const r = computeRecipe([{ per100g: { kcal: 100 }, grams: 100 }], 0, 0);
    expect(r.ok && r.finalWeightG).toBe(100); // 0 cooked weight ignored
    expect(r.ok && r.perServing).toBeUndefined(); // 0 servings ignored
  });

  it('recipe → Food with «1 порция» and «всё блюдо», keeps marks', () => {
    const recipe: Recipe = {
      id: 'r1',
      name: 'Гречка с маслом',
      ingredients: [
        { foodId: 'a', name: 'Гречка', per100g: buckwheat, grams: 200 },
        { foodId: 'b', name: 'Масло', per100g: butter, grams: 10 },
      ],
      servingsCount: 2,
      foodId: 'recipe-r1',
      updatedAt: 5,
    };
    const food = recipeToFood(recipe, {
      id: 'recipe-r1',
      source: 'recipe',
      name: 'old',
      per100g: {},
      servings: [],
      favorite: true,
      lastUsedAt: 3,
      updatedAt: 1,
    });
    expect(food).toMatchObject({
      id: 'recipe-r1',
      source: 'recipe',
      sourceId: 'r1',
      name: 'Гречка с маслом',
      servings: [
        { label: '1 порция', grams: 105 },
        { label: 'всё блюдо', grams: 210 },
      ],
      favorite: true,
      lastUsedAt: 3,
      updatedAt: 5,
    });
  });
});

describe('§6 recipes: vitamins and minerals', () => {
  it('keeps only those known for every ingredient', () => {
    const r = computeRecipe(
      [
        { per100g: { kcal: 100, micro: { iron_mg: 2, vitC_mg: 10 } }, grams: 100 },
        { per100g: { kcal: 50, micro: { iron_mg: 1 } }, grams: 100 },
      ],
      100,
      2,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.per100g.micro?.iron_mg).toBeCloseTo(3); // (2 + 1) mg in 100 g cooked
    expect(r.per100g.micro?.vitC_mg).toBeUndefined(); // the 2nd ingredient has no data
    expect(r.perServing?.micro?.iron_mg).toBeCloseTo(1.5);
  });

  it('no micro object when nobody has data', () => {
    const r = computeRecipe([{ per100g: { kcal: 100 }, grams: 100 }]);
    expect(r.ok && r.per100g.micro).toBeFalsy();
  });
});
