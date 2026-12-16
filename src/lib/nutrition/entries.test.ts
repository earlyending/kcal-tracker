import { describe, expect, it } from 'vitest';
import {
  balance,
  gramsFromMl,
  gramsFromServings,
  qualityFlag,
  scaleNutrients,
  sumEntries,
} from './entries';

// Buckwheat values from USDA SR Legacy fdcId 170685 (per 100 g)
const buckwheat = { kcal: 346, protein: 11.73, fat: 2.71, carbs: 74.95, fiber: 10.3 };

describe('§5 entry values', () => {
  it('value = per 100 g × grams / 100', () => {
    const s = scaleNutrients(buckwheat, 150);
    expect(s.kcal).toBeCloseTo(519, 10);
    expect(s.protein).toBeCloseTo(17.595, 10);
    expect(s.carbs).toBeCloseTo(112.425, 10);
  });

  it('0 g → zeros for known values', () => {
    expect(scaleNutrients(buckwheat, 0)).toMatchObject({ kcal: 0, protein: 0 });
  });

  it('missing values stay missing, never 0', () => {
    const s = scaleNutrients({ kcal: 100 }, 200);
    expect(s.kcal).toBe(200);
    expect(s.protein).toBeUndefined();
    expect('sugar' in s).toBe(false);
  });

  it('negative or NaN values and grams are ignored', () => {
    const s = scaleNutrients({ kcal: -5, protein: Number.NaN, fat: 10 }, Number.NaN);
    expect(s).toEqual({ fat: 0 });
  });

  it('scales micronutrients', () => {
    expect(scaleNutrients({ micro: { iron_mg: 2 } }, 50).micro).toEqual({ iron_mg: 1 });
  });

  it('portions → grams: 2 × 50 g egg = 100 g', () => {
    expect(gramsFromServings(2, 50)).toBe(100);
    expect(gramsFromServings(0.5, 50)).toBe(25);
    expect(gramsFromServings(-1, 50)).toBe(0);
  });

  it('ml → grams with density, default 1 g/ml', () => {
    expect(gramsFromMl(250)).toBe(250);
    expect(gramsFromMl(250, 1.03)).toBeCloseTo(257.5, 10);
    expect(gramsFromMl(10, 0)).toBe(10); // invalid density → default
    expect(gramsFromMl(Number.NaN, 1)).toBe(0);
  });
});

describe('sumEntries', () => {
  it('sums exact values and rounds only for display', () => {
    const t = sumEntries([
      { per100g: buckwheat, grams: 150 },
      { per100g: { kcal: 143, protein: 12.56, fat: 9.51, carbs: 0.72 }, grams: 50 },
    ]);
    expect(t.values.kcal).toBeCloseTo(519 + 71.5, 10);
    expect(t.values.protein).toBeCloseTo(17.595 + 6.28, 10);
    expect(t.count).toBe(2);
  });

  it('counts entries without data instead of treating them as 0', () => {
    const t = sumEntries([
      { per100g: { kcal: 600 }, grams: 100 }, // quick entry: calories only
      { per100g: buckwheat, grams: 100 },
    ]);
    expect(t.values.kcal).toBe(946);
    expect(t.values.protein).toBeCloseTo(11.73, 10);
    expect(t.missing.protein).toBe(1);
    expect(t.missing.kcal).toBe(0);
    expect(t.missing.sugar).toBe(2);
  });

  it('empty day → zeros', () => {
    const t = sumEntries([]);
    expect(t.values.kcal).toBe(0);
    expect(t.count).toBe(0);
  });
});

describe('balance', () => {
  it('left / over / exact', () => {
    expect(balance(2190, 1500)).toEqual({ kind: 'left', amount: 690 });
    expect(balance(2190, 2400)).toEqual({ kind: 'over', amount: 210 });
    expect(balance(2190, 2190.4)).toEqual({ kind: 'exact', amount: 0 });
  });
});

describe('§7 quality flag', () => {
  it('consistent data is ok', () => {
    expect(qualityFlag(buckwheat)).toBe('ok'); // calc 4·11.73 + 9·2.71 + 4·74.95 = 371 (7% off)
  });
  it('kcal far from 4P + 9F + 4C is suspicious', () => {
    expect(qualityFlag({ kcal: 100, protein: 20, fat: 10, carbs: 10 })).toBe('suspicious'); // 210
  });
  it('alcohol is counted (beer is not flagged)', () => {
    const beer = { kcal: 43, protein: 0.46, fat: 0, carbs: 3.55, alcohol: 3.9 }; // USDA 168746
    expect(qualityFlag(beer)).toBe('ok');
    expect(qualityFlag({ ...beer, alcohol: undefined })).toBe('suspicious');
  });
  it('small kcal values (≤ 20) are not flagged', () => {
    expect(qualityFlag({ kcal: 15, protein: 0, fat: 0, carbs: 0 })).toBe('ok');
  });
  it('P + F + C > 100 g per 100 g is suspicious', () => {
    expect(qualityFlag({ protein: 50, fat: 30, carbs: 30 })).toBe('suspicious');
  });
  it('no kcal or no macros → cannot check, ok', () => {
    expect(qualityFlag({ protein: 10 })).toBe('ok');
    expect(qualityFlag({ kcal: 300 })).toBe('ok');
  });
});
