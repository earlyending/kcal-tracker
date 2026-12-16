// Checks the curated list and the generated base. The USDA comparison runs only when the raw
// SR Legacy files are present locally (they are not committed; CI skips that part).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OUTPUT_PATH, readCurated, toPer100g, type LocalFood } from './build.ts';
import { SR_DIR, loadDescriptions, loadFoods, parseCsvLine } from './usda.ts';

const output = JSON.parse(readFileSync(OUTPUT_PATH, 'utf8')) as {
  version: number;
  count: number;
  foods: LocalFood[];
};
const curated = readCurated();
const byName = (name: string) => output.foods.find((f) => f.name === name);

describe('parseCsvLine', () => {
  it('handles quotes, commas and "" escapes', () => {
    expect(parseCsvLine('"1","a, b","trimmed to 0"" fat",""')).toEqual([
      '1',
      'a, b',
      'trimmed to 0" fat',
      '',
    ]);
  });
});

describe('curated.ru.json', () => {
  it('has no duplicates and no empty names', () => {
    expect(new Set(curated.map((c) => c.usda)).size).toBe(curated.length);
    expect(new Set(curated.map((c) => c.name)).size).toBe(curated.length);
    for (const c of curated) expect(c.name.trim()).not.toBe('');
  });

  it('holds names only — no nutrient numbers', () => {
    const allowed = ['usda', 'name', 'aliases', 'portions', 'liquid'];
    for (const c of curated) {
      expect(
        Object.keys(c).filter((k) => !allowed.includes(k)),
        c.name,
      ).toEqual([]);
    }
  });
});

describe('public/data/foods.ru.json', () => {
  it('contains every curated food once, with energy', () => {
    expect(output.count).toBe(curated.length);
    expect(output.foods).toHaveLength(curated.length);
    expect(new Set(output.foods.map((f) => f.id)).size).toBe(output.foods.length);
    for (const f of output.foods) expect(typeof f.per100g['kcal']).toBe('number');
  });

  it('servings have positive grams, liquids have a density', () => {
    for (const f of output.foods) for (const s of f.servings) expect(s.grams).toBeGreaterThan(0);
    const milk = byName('Молоко 3,2%');
    expect(milk?.densityGPerMl).toBeGreaterThan(1);
    expect(milk?.densityGPerMl).toBeLessThan(1.1);
    expect(byName('Масло подсолнечное')?.densityGPerMl).toBeLessThan(1);
  });

  // Values below were read from USDA SR Legacy (food_nutrient.csv / food_portion.csv) for these fdcIds.
  it.each([
    ['Гречка (крупа, сухая)', 170685, 346, 11.73],
    ['Яйцо куриное', 171287, 143, 12.56],
    ['Куриная грудка сырая (филе)', 171077, 120, 22.5],
    ['Молоко 3,2%', 171265, 61, 3.15],
  ])('%s matches USDA fdcId %i', (name, fdcId, kcal, protein) => {
    const f = byName(name);
    expect(f?.fdcId).toBe(fdcId);
    expect(f?.per100g['kcal']).toBe(kcal);
    expect(f?.per100g['protein']).toBe(protein);
  });

  it('egg portions come from USDA (large = 50 g)', () => {
    expect(byName('Яйцо куриное')?.servings).toContainEqual({
      label: '1 шт (крупное, С0)',
      grams: 50,
    });
  });
});

describe.skipIf(!existsSync(join(SR_DIR, 'food.csv')))('compared with raw USDA files', () => {
  it('every food equals a fresh conversion of its USDA record', async () => {
    const descriptions = loadDescriptions();
    const ids = new Set(curated.map((c) => descriptions.get(c.usda) as number));
    const usda = await loadFoods(ids);
    for (const f of output.foods) {
      const raw = usda.get(f.fdcId);
      expect(raw, f.name).toBeDefined();
      if (raw) expect(f.per100g, f.name).toEqual(toPer100g(raw));
    }
  }, 120_000);
});
