// Builds public/data/foods.ru.json from USDA SR Legacy + curated.ru.json.
// Nutrient values and portion weights come ONLY from USDA files; curated.ru.json holds names/aliases.
// Run: npm run build:foods   (needs raw data, see scripts/build-foods/README.md)
import { readFileSync, writeFileSync } from 'node:fs';
import { assertRawData, loadDescriptions, loadFoods, type UsdaFood } from './usda.ts';

export const CURATED_PATH = 'scripts/build-foods/curated.ru.json';
export const OUTPUT_PATH = 'public/data/foods.ru.json';
/** Bump when the output format or the curated list changes, so phones re-import the base. */
export const LOCAL_DB_VERSION = 1;

export type CuratedEntry = {
  usda: string;
  name: string;
  aliases?: string[];
  /** [USDA portion modifier prefix, Russian label] */
  portions?: [string, string][];
  liquid?: boolean;
};

export type LocalFood = {
  id: string;
  fdcId: number;
  name: string;
  aliases: string[];
  per100g: Record<string, number | Record<string, number>>;
  servings: { label: string; grams: number }[];
  densityGPerMl?: number;
};

export const NUTRIENT_IDS = {
  kcal: 1008,
  kcalAtwaterSpecific: 2048,
  kcalAtwaterGeneral: 2047,
  kj: 1062,
  protein: 1003,
  fat: 1004,
  carbs: 1005,
  fiber: 1079,
  sugar: 2000,
  sugarNlea: 1063,
  satFat: 1258,
  sodiumMg: 1093,
  alcohol: 1018,
} as const;

export const MICRO_IDS: Record<string, number> = {
  potassium_mg: 1092,
  calcium_mg: 1087,
  iron_mg: 1089,
  magnesium_mg: 1090,
  phosphorus_mg: 1091,
  zinc_mg: 1095,
  sodium_mg: 1093,
  vitA_ug: 1106,
  vitC_mg: 1162,
  vitD_ug: 1114,
  vitE_mg: 1109,
  vitK_ug: 1185,
  vitB6_mg: 1175,
  vitB12_ug: 1178,
  folate_ug: 1190,
  cholesterol_mg: 1253,
};

const US_CUP_ML = 236.588;
const US_FL_OZ_ML = 29.5735;
const KJ_PER_KCAL = 4.184;

const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

function first(food: UsdaFood, ...ids: number[]): number | undefined {
  for (const id of ids) {
    const v = food.nutrients.get(id);
    if (v !== undefined && Number.isFinite(v) && v >= 0) return v;
  }
  return undefined;
}

/** Maps USDA nutrients to our per-100 g model. Missing values are left out (= "no data"). */
export function toPer100g(food: UsdaFood): LocalFood['per100g'] {
  const n = NUTRIENT_IDS;
  let kcal = first(food, n.kcal, n.kcalAtwaterSpecific, n.kcalAtwaterGeneral);
  if (kcal === undefined) {
    const kj = first(food, n.kj);
    if (kj !== undefined) kcal = kj / KJ_PER_KCAL;
  }
  const sodium = first(food, n.sodiumMg);
  const values: Record<string, number | undefined> = {
    kcal,
    protein: first(food, n.protein),
    fat: first(food, n.fat),
    carbs: first(food, n.carbs),
    fiber: first(food, n.fiber),
    sugar: first(food, n.sugar, n.sugarNlea),
    satFat: first(food, n.satFat),
    // NUTRITION_MATH §7: salt = sodium × 2.5
    salt: sodium === undefined ? undefined : (sodium / 1000) * 2.5,
    alcohol: first(food, n.alcohol),
  };
  const out: LocalFood['per100g'] = {};
  for (const [k, v] of Object.entries(values)) if (v !== undefined) out[k] = round(v, 3);
  const micro: Record<string, number> = {};
  for (const [key, id] of Object.entries(MICRO_IDS)) {
    const v = first(food, id);
    if (v !== undefined) micro[key] = round(v, 3);
  }
  if (Object.keys(micro).length > 0) out['micro'] = micro;
  return out;
}

const AUTO_PORTIONS: [RegExp, string][] = [
  [/^(tbsp|tablespoon)$/, '1 ст. л.'],
  [/^(tsp|teaspoon)$/, '1 ч. л.'],
];

/** Picks USDA portions: curated ones (by modifier prefix) plus tablespoon/teaspoon. Grams per 1 unit. */
export function toServings(
  food: UsdaFood,
  curated: CuratedEntry,
  warn: (msg: string) => void = () => undefined,
): LocalFood['servings'] {
  const out: LocalFood['servings'] = [];
  const seen = new Set<string>();
  const add = (label: string, grams: number) => {
    if (seen.has(label)) return;
    seen.add(label);
    out.push({ label, grams: round(grams, 1) });
  };
  for (const [match, label] of curated.portions ?? []) {
    const p = food.portions.find((x) => x.modifier.toLowerCase().startsWith(match.toLowerCase()));
    if (p) add(label, p.gramWeight / p.amount);
    else warn(`portion "${match}" not found for ${curated.usda}`);
  }
  for (const p of food.portions) {
    const auto = AUTO_PORTIONS.find(([re]) => re.test(p.modifier.trim().toLowerCase()));
    if (auto) add(auto[1], p.gramWeight / p.amount);
  }
  return out;
}

/** Density from USDA volume portions (cup / fl oz); 1.0 g/ml if none (NUTRITION_MATH §5). */
export function densityFor(food: UsdaFood): number {
  const cup = food.portions.find(
    (p) => /^cup\b/.test(p.modifier.toLowerCase()) || p.unit === 'cup',
  );
  if (cup) return round(cup.gramWeight / cup.amount / US_CUP_ML, 3);
  const floz = food.portions.find(
    (p) => /^fl oz/.test(p.modifier.toLowerCase()) || p.unit === 'fl oz',
  );
  if (floz) return round(floz.gramWeight / floz.amount / US_FL_OZ_ML, 3);
  return 1;
}

export function readCurated(path = CURATED_PATH): CuratedEntry[] {
  return JSON.parse(readFileSync(path, 'utf8')) as CuratedEntry[];
}

export async function buildFoods(curated: CuratedEntry[], warn: (m: string) => void) {
  assertRawData();
  const descriptions = loadDescriptions();
  const ids = new Map<CuratedEntry, number>();
  for (const c of curated) {
    const id = descriptions.get(c.usda);
    if (id === undefined) throw new Error(`USDA description not found: ${c.usda}`);
    ids.set(c, id);
  }
  const usda = await loadFoods(new Set(ids.values()));
  const foods: LocalFood[] = curated.map((c) => {
    const fdcId = ids.get(c) as number;
    const food = usda.get(fdcId);
    if (!food) throw new Error(`No data for fdcId ${fdcId}`);
    const per100g = toPer100g(food);
    if (per100g['kcal'] === undefined) warn(`no energy value for ${c.usda}`);
    const local: LocalFood = {
      id: `usda-${fdcId}`,
      fdcId,
      name: c.name,
      aliases: c.aliases ?? [],
      per100g,
      servings: toServings(food, c, warn),
    };
    if (c.liquid) local.densityGPerMl = densityFor(food);
    return local;
  });
  return foods;
}

async function main() {
  const curated = readCurated();
  const warnings: string[] = [];
  const foods = await buildFoods(curated, (m) => warnings.push(m));
  const output = {
    version: LOCAL_DB_VERSION,
    source: 'USDA FoodData Central, SR Legacy (April 2018), CC0 1.0',
    count: foods.length,
    foods,
  };
  writeFileSync(OUTPUT_PATH, JSON.stringify(output) + '\n', 'utf8');
  for (const w of warnings) console.warn('warning:', w);
  console.log(`Wrote ${foods.length} foods to ${OUTPUT_PATH} (version ${LOCAL_DB_VERSION})`);
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('scripts/build-foods/build.ts')) {
  await main();
}
