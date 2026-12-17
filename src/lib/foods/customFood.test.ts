import { describe, expect, it } from 'vitest';
import type { Food } from '../db/types';
import {
  applyLabel,
  customFoodFrom,
  draftFromFood,
  draftFromNutrients,
  emptyCustomDraft,
  validateCustomFood,
  type CustomFoodDraft,
} from './customFood';
import { parseLabelText } from './labelParse';

const draft = (
  values: Partial<CustomFoodDraft['values']>,
  extra: Partial<CustomFoodDraft> = {},
): CustomFoodDraft => ({
  ...emptyCustomDraft(),
  name: 'Сырок',
  ...extra,
  values: { ...emptyCustomDraft().values, ...values },
});

describe('custom food form', () => {
  it('valid: comma decimals, empty = no data, real 0 kept', () => {
    const r = validateCustomFood(draft({ kcal: '407', protein: '8,5', fat: '26', carbs: '0' }));
    expect(r).toEqual({
      ok: true,
      name: 'Сырок',
      servings: [],
      per100g: { kcal: 407, protein: 8.5, fat: 26, carbs: 0 },
    });
  });

  it('requires name and kcal, rejects junk, negatives and impossible values', () => {
    const r = validateCustomFood(draft({ protein: '-1', fat: 'abc', sugar: '120' }, { name: ' ' }));
    expect(r.ok === false && r.errors).toEqual({
      name: 'Укажите название',
      kcal: 'Укажите калории',
      protein: 'Введите число не меньше 0',
      fat: 'Введите число не меньше 0',
      sugar: 'Не больше 100 на 100 г',
    });
  });

  it('P + F + C over 100 g is rejected', () => {
    const r = validateCustomFood(draft({ kcal: '500', protein: '50', fat: '30', carbs: '30' }));
    expect(r.ok === false && r.errors.carbs).toMatch(/больше 100/);
  });

  it('per portion → per 100 g, portion kept as a serving', () => {
    // 310 kcal per 250 g portion → 124 kcal / 100 g; 18 g protein → 7,2 g
    const r = validateCustomFood(
      draft(
        { kcal: '310', protein: '18', fat: '12', carbs: '30' },
        { basis: 'portion', portionGrams: '250' },
      ),
    );
    expect(r).toMatchObject({
      ok: true,
      per100g: { kcal: 124, protein: 7.2, fat: 4.8, carbs: 12 },
      servings: [{ label: '1 порция', grams: 250 }],
    });
  });

  it('per portion needs a positive weight; impossible result is explained', () => {
    const noWeight = validateCustomFood(draft({ kcal: '300' }, { basis: 'portion' }));
    expect(noWeight.ok === false && noWeight.errors).toEqual({
      portionGrams: 'Укажите вес порции',
    });
    const zero = validateCustomFood(
      draft({ kcal: '300' }, { basis: 'portion', portionGrams: '0' }),
    );
    expect(zero.ok === false && zero.errors.portionGrams).toBe('Введите вес больше 0');
    const tiny = validateCustomFood(
      draft({ kcal: '300' }, { basis: 'portion', portionGrams: '10' }),
    );
    expect(tiny.ok === false && tiny.errors.kcal).toMatch(
      /На 100 г получается 3000.*Проверьте вес порции/,
    );
  });

  it('package weight becomes a serving', () => {
    const r = validateCustomFood(draft({ kcal: '120' }, { packageGrams: '300' }));
    expect(r.ok && r.servings).toEqual([{ label: '1 упаковка', grams: 300 }]);
    expect(validateCustomFood(draft({ kcal: '1' }, { packageGrams: 'abc' })).ok).toBe(false);
  });

  it('barcode must have a valid check digit', () => {
    expect(validateCustomFood(draft({ kcal: '1' }, { barcode: '3017624010702' })).ok).toBe(false);
    const ok = validateCustomFood(
      draft({ kcal: '1' }, { barcode: '3017624010701', brand: ' ВкусВилл ' }),
    );
    expect(ok.ok && customFoodFrom(ok, 'id', 3)).toMatchObject({
      id: 'id',
      source: 'custom',
      barcode: '3017624010701',
      brand: 'ВкусВилл',
      aliases: ['ВкусВилл'],
      updatedAt: 3,
    });
  });

  it('prefill uses only known values', () => {
    const d = draftFromNutrients(
      emptyCustomDraft('4601674085292'),
      { protein: 1.234, fat: 0 },
      'Кетчуп',
    );
    expect(d).toMatchObject({ name: 'Кетчуп', barcode: '4601674085292' });
    expect(d.values).toMatchObject({ kcal: '', protein: '1,23', fat: '0' });
  });

  it('recognised screenshot fills only found fields and the basis', () => {
    const typed = draft({ kcal: '1', fiber: '2' }, { name: 'Паста с курицей' });
    const d = applyLabel(
      typed,
      parseLabelText('На порцию (280 г)\n420 ккал\nБелки 25 г\nЖиры 14 г\nУглеводы 48 г'),
    );
    expect(d).toMatchObject({ name: 'Паста с курицей', basis: 'portion', portionGrams: '280' });
    expect(d.values).toMatchObject({
      kcal: '420',
      protein: '25',
      fat: '14',
      carbs: '48',
      fiber: '2',
    });
  });
});

describe('editing and copies', () => {
  const food: Food = {
    id: 'custom-1',
    source: 'custom',
    name: 'Сырники',
    brand: 'ВкусВилл',
    barcode: '3017624010701',
    per100g: { kcal: 220, protein: 14 },
    servings: [
      { label: '1 упаковка', grams: 300 },
      { label: '1 шт', grams: 60 },
    ],
    favorite: true,
    lastUsedAt: 9,
    updatedAt: 1,
  };

  it('round trip keeps values, marks and extra servings', () => {
    const d = draftFromFood(food);
    expect(d).toMatchObject({
      name: 'Сырники',
      brand: 'ВкусВилл',
      packageGrams: '300',
      basis: '100g',
    });
    const r = validateCustomFood({ ...d, values: { ...d.values, kcal: '230' } });
    expect(r.ok && customFoodFrom(r, food.id, 5, food)).toEqual({
      ...food,
      aliases: ['ВкусВилл'],
      per100g: { kcal: 230, protein: 14 },
      qualityFlag: 'suspicious',
      updatedAt: 5,
    });
  });

  it('copy gets «(моё)» in the name', () => {
    expect(draftFromFood({ ...food, source: 'off' }, true).name).toBe('Сырники (моё)');
  });
});
