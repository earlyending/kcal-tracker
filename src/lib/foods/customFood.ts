// «Свой продукт»: validation of the form and conversion to Food (values per 100 g).
import type { Food, Nutrients } from '../db/types';
import { parseDecimal } from '../format';
import { qualityFlag } from '../nutrition/entries';
import { hasValidCheckDigit } from './barcode';
import { PLAUSIBLE_MAX_PER_100G } from './off';

export const CUSTOM_NUTRIENT_FIELDS = [
  'kcal',
  'protein',
  'fat',
  'carbs',
  'fiber',
  'sugar',
  'salt',
] as const;
export type CustomNutrientField = (typeof CUSTOM_NUTRIENT_FIELDS)[number];

export type CustomFoodDraft = {
  name: string;
  brand: string;
  barcode: string;
  values: Record<CustomNutrientField, string>;
};

export type CustomFoodErrors = Partial<Record<'name' | 'barcode' | CustomNutrientField, string>>;

export const emptyCustomDraft = (barcode = ''): CustomFoodDraft => ({
  name: '',
  brand: '',
  barcode,
  values: { kcal: '', protein: '', fat: '', carbs: '', fiber: '', sugar: '', salt: '' },
});

/** Prefill from partial data (e.g. an OFF product without energy). Only real values, never invented. */
export function draftFromNutrients(
  base: CustomFoodDraft,
  n: Nutrients,
  name?: string,
  brand?: string,
): CustomFoodDraft {
  const values = { ...base.values };
  for (const f of CUSTOM_NUTRIENT_FIELDS) {
    const v = n[f];
    if (v !== undefined) values[f] = String(Math.round(v * 100) / 100).replace('.', ',');
  }
  return { ...base, name: name ?? base.name, brand: brand ?? base.brand, values };
}

export type CustomFoodResult =
  | { ok: true; per100g: Nutrients; name: string; brand?: string; barcode?: string }
  | { ok: false; errors: CustomFoodErrors };

export function validateCustomFood(d: CustomFoodDraft): CustomFoodResult {
  const errors: CustomFoodErrors = {};
  const name = d.name.trim();
  if (!name) errors.name = 'Укажите название';
  const barcode = d.barcode.replace(/\D/g, '');
  if (d.barcode.trim() && !hasValidCheckDigit(barcode)) errors.barcode = 'Неверный штрихкод';

  const per100g: Nutrients = {};
  for (const f of CUSTOM_NUTRIENT_FIELDS) {
    const raw = d.values[f].trim();
    if (raw === '') {
      if (f === 'kcal') errors.kcal = 'Укажите калории';
      continue; // empty = «нет данных», not 0
    }
    const v = parseDecimal(raw);
    if (v === undefined || v < 0) errors[f] = 'Введите число не меньше 0';
    else if (v > PLAUSIBLE_MAX_PER_100G[f])
      errors[f] = `Не больше ${PLAUSIBLE_MAX_PER_100G[f]} на 100 г`;
    else per100g[f] = v;
  }
  const macros = (per100g.protein ?? 0) + (per100g.fat ?? 0) + (per100g.carbs ?? 0);
  if (macros > 100) errors.carbs = 'Б + Ж + У не может быть больше 100 г на 100 г';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    per100g,
    name,
    ...(d.brand.trim() ? { brand: d.brand.trim() } : {}),
    ...(barcode ? { barcode } : {}),
  };
}

export function customFoodFrom(
  valid: Extract<CustomFoodResult, { ok: true }>,
  id: string,
  now = Date.now(),
): Food {
  const food: Food = {
    id,
    source: 'custom',
    name: valid.name,
    aliases: valid.brand ? [valid.brand] : [],
    per100g: valid.per100g,
    servings: [],
    qualityFlag: qualityFlag(valid.per100g),
    updatedAt: now,
  };
  if (valid.brand) food.brand = valid.brand;
  if (valid.barcode) food.barcode = valid.barcode;
  return food;
}
