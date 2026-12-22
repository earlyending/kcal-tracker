// «Свой продукт»: the form (per 100 g or per portion), validation and conversion to Food.
import type { Food, Nutrients, Serving } from '../db/types';
import { formatNum, parseDecimal } from '../format';
import { qualityFlag } from '../nutrition/entries';
import { hasValidCheckDigit } from './barcode';
import type { LabelParse } from './labelParse';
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

/** Labels of the servings the form manages itself */
export const PORTION_LABEL = '1 порция';
export const PACKAGE_LABEL = '1 упаковка';

export type CustomFoodDraft = {
  name: string;
  brand: string;
  barcode: string;
  /** What the typed numbers are for */
  basis: '100g' | 'portion';
  portionGrams: string;
  packageGrams: string;
  values: Record<CustomNutrientField, string>;
};

type ErrorKey = 'name' | 'barcode' | 'portionGrams' | 'packageGrams' | CustomNutrientField;
export type CustomFoodErrors = Partial<Record<ErrorKey, string>>;

const emptyValues = (): CustomFoodDraft['values'] => ({
  kcal: '',
  protein: '',
  fat: '',
  carbs: '',
  fiber: '',
  sugar: '',
  salt: '',
});

export const emptyCustomDraft = (barcode = ''): CustomFoodDraft => ({
  name: '',
  brand: '',
  barcode,
  basis: '100g',
  portionGrams: '',
  packageGrams: '',
  values: emptyValues(),
});

const show = (v: number) => formatNum(v, 2);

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
    if (v !== undefined) values[f] = show(v);
  }
  return { ...base, name: name ?? base.name, brand: brand ?? base.brand, values };
}

/** For editing an own product or making an own copy of any product. */
export function draftFromFood(food: Food, copy = false): CustomFoodDraft {
  const portion = food.servings.find((s) => s.label === PORTION_LABEL);
  const pack = food.servings.find((s) => s.label === PACKAGE_LABEL);
  return draftFromNutrients(
    {
      ...emptyCustomDraft(food.barcode ?? ''),
      portionGrams: portion ? show(portion.grams) : '',
      packageGrams: pack ? show(pack.grams) : '',
    },
    food.per100g,
    copy ? `${food.name} (моё)` : food.name,
    food.brand ?? '',
  );
}

/** Fills the fields found in a recognised label; fields not found keep what the user typed. */
export function applyLabel(draft: CustomFoodDraft, label: LabelParse): CustomFoodDraft {
  const values = { ...draft.values };
  for (const f of CUSTOM_NUTRIENT_FIELDS) {
    const v = label.values[f];
    if (v !== undefined) values[f] = show(v);
  }
  return {
    ...draft,
    values,
    basis: label.basis ?? draft.basis,
    portionGrams: label.portionGrams !== undefined ? show(label.portionGrams) : draft.portionGrams,
  };
}

export type CustomFoodResult =
  | {
      ok: true;
      per100g: Nutrients;
      servings: Serving[];
      name: string;
      brand?: string;
      barcode?: string;
    }
  | { ok: false; errors: CustomFoodErrors };

const MAX_PORTION_G = 5000;

function grams(text: string, required: boolean): { value?: number; error?: string } {
  if (text.trim() === '') return required ? { error: 'Укажите вес порции' } : {};
  const v = parseDecimal(text);
  if (v === undefined || v <= 0) return { error: 'Введите вес больше 0' };
  if (v > MAX_PORTION_G) return { error: `Не больше ${MAX_PORTION_G} г` };
  return { value: v };
}

export function validateCustomFood(d: CustomFoodDraft): CustomFoodResult {
  const errors: CustomFoodErrors = {};
  const name = d.name.trim();
  if (!name) errors.name = 'Укажите название';
  const barcode = d.barcode.replace(/\D/g, '');
  if (d.barcode.trim() && !hasValidCheckDigit(barcode)) errors.barcode = 'Неверный штрихкод';

  const portion = grams(d.portionGrams, d.basis === 'portion');
  if (portion.error) errors.portionGrams = portion.error;
  const pack = grams(d.packageGrams, false);
  if (pack.error) errors.packageGrams = pack.error;
  // NUTRITION_MATH §5 in reverse: per 100 g = value per portion × 100 / portion grams
  // (multiply first, then divide: 18 × 100 / 250 = 7.2 exactly, without float noise)
  const portionG = d.basis === 'portion' ? portion.value : 100;

  const per100g: Nutrients = {};
  for (const f of CUSTOM_NUTRIENT_FIELDS) {
    const raw = d.values[f].trim();
    if (raw === '') {
      if (f === 'kcal') errors.kcal = 'Укажите калории';
      continue; // empty = «нет данных», not 0
    }
    const v = parseDecimal(raw);
    if (v === undefined || v < 0) {
      errors[f] = 'Введите число не меньше 0';
      continue;
    }
    if (portionG === undefined) continue; // portion weight missing: reported above
    const value = (v * 100) / portionG;
    const max = PLAUSIBLE_MAX_PER_100G[f];
    if (value > max) {
      errors[f] =
        d.basis === 'portion'
          ? `На 100 г получается ${show(value)} — больше ${max}. Проверьте вес порции`
          : `Не больше ${max} на 100 г`;
    } else per100g[f] = value;
  }
  const macros = (per100g.protein ?? 0) + (per100g.fat ?? 0) + (per100g.carbs ?? 0);
  if (macros > 100.5) errors.carbs = 'Б + Ж + У не может быть больше 100 г на 100 г';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const servings: Serving[] = [];
  if (portion.value) servings.push({ label: PORTION_LABEL, grams: portion.value });
  if (pack.value) servings.push({ label: PACKAGE_LABEL, grams: pack.value });
  return {
    ok: true,
    per100g,
    servings,
    name,
    ...(d.brand.trim() ? { brand: d.brand.trim() } : {}),
    ...(barcode ? { barcode } : {}),
  };
}

/** Allowed change of kcal and macros after which the product is still the same one. */
const SAME_FOOD = { share: 0.1, kcal: 5, grams: 0.5 };

/** Values of a product that the form does not show: saturated fat, alcohol, vitamins, minerals. */
export const hasHiddenNutrients = (n: Nutrients) =>
  n.satFat !== undefined || n.alcohol !== undefined || Object.keys(n.micro ?? {}).length > 0;

/**
 * true when the edited kcal and macros are close to the original (a corrected label, ±10 %):
 * then vitamins and other values the form does not show still describe this product.
 */
export function isSameFood(original: Nutrients, edited: Nutrients): boolean {
  return (['kcal', 'protein', 'fat', 'carbs'] as const).every((f) => {
    const [a, b] = [original[f], edited[f]];
    if (a === undefined || b === undefined) return true; // filling a gap is not another product
    const free = f === 'kcal' ? SAME_FOOD.kcal : SAME_FOOD.grams;
    return Math.abs(a - b) <= Math.max(free, SAME_FOOD.share * Math.max(a, b));
  });
}

/**
 * New own product. `previous` — the product being edited (keeps favourite and recent marks),
 * `original` — the product it is copied from. Both pass on what the form does not show.
 */
export function customFoodFrom(
  valid: Extract<CustomFoodResult, { ok: true }>,
  id: string,
  now = Date.now(),
  previous?: Food,
  original: Food | undefined = previous,
): Food {
  const otherServings = (original?.servings ?? []).filter(
    (s) => s.label !== PORTION_LABEL && s.label !== PACKAGE_LABEL,
  );
  const per100g: Nutrients = { ...valid.per100g };
  if (original && isSameFood(original.per100g, per100g)) {
    const { satFat, alcohol, micro } = original.per100g;
    if (satFat !== undefined) per100g.satFat = satFat;
    if (alcohol !== undefined) per100g.alcohol = alcohol;
    if (micro) per100g.micro = { ...micro };
  }
  const aliases = new Set((original?.aliases ?? []).filter((a) => a !== original?.brand));
  if (valid.brand) aliases.add(valid.brand);
  const food: Food = {
    id,
    source: 'custom',
    name: valid.name,
    aliases: [...aliases],
    per100g,
    servings: [...valid.servings, ...otherServings],
    qualityFlag: qualityFlag(per100g),
    updatedAt: now,
  };
  if (original?.densityGPerMl !== undefined) food.densityGPerMl = original.densityGPerMl;
  if (valid.brand) food.brand = valid.brand;
  if (valid.barcode) food.barcode = valid.barcode;
  if (previous?.favorite) food.favorite = true;
  if (previous?.lastUsedAt !== undefined) food.lastUsedAt = previous.lastUsedAt;
  return food;
}
