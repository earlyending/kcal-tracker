import { describe, expect, it } from 'vitest';
import { LIMIT_RI, MICRO_NRV } from './constants';
import { microReport, type MicroRow } from './micros';

const byKey = (rows: MicroRow[], key: string) => rows.find((r) => r.key === key);

describe('NUTRITION_MATH §9 vitamins and minerals', () => {
  it('reference values are EU NRV / RI (Regulation 1169/2011, Annex XIII)', () => {
    const nrv = Object.fromEntries(MICRO_NRV.map((m) => [m.key, m.nrv]));
    expect(nrv).toMatchObject({
      vitA_ug: 800,
      vitC_mg: 80,
      vitD_ug: 5,
      vitB12_ug: 2.5,
      calcium_mg: 800,
      iron_mg: 14,
      magnesium_mg: 375,
      potassium_mg: 2000,
      zinc_mg: 10,
    });
    expect(LIMIT_RI).toEqual({ sugar: 90, satFat: 20, salt: 6 });
  });

  it('an empty day has no data at all — never 0 %', () => {
    const r = microReport([], 30);
    expect(r.kcalCoverage).toBeUndefined();
    expect(r.goals.every((g) => g.share === undefined)).toBe(true);
    expect(r.limits.every((g) => g.share === undefined)).toBe(true);
  });

  it('sums by grams, marks partial data and counts the calorie coverage', () => {
    const r = microReport([
      // 200 g of a food with 2 mg iron and 10 mg vitamin C per 100 g, 100 kcal/100 g
      { per100g: { kcal: 100, fiber: 3, micro: { iron_mg: 2, vitC_mg: 10 } }, grams: 200 },
      // a quick entry: calories only
      { per100g: { kcal: 300 }, grams: 100 },
    ]);
    const iron = byKey(r.goals, 'iron_mg');
    expect(iron?.amount).toBeCloseTo(4);
    expect(iron?.share).toBeCloseTo(4 / 14);
    expect(iron?.partial).toBe(true); // the quick entry may have had iron too
    expect(byKey(r.goals, 'vitC_mg')?.share).toBeCloseTo(20 / 80);
    expect(byKey(r.goals, 'zinc_mg')?.share).toBeUndefined(); // nobody has zinc data
    expect(r.kcalCoverage).toBeCloseTo(200 / 500);
    expect(byKey(r.goals, 'fiber')).toBeUndefined(); // no fiber target given
  });

  it('fiber uses the profile norm; 0 g counts as known data', () => {
    const r = microReport(
      [{ per100g: { kcal: 50, fiber: 10, micro: { iron_mg: 1 } }, grams: 0 }],
      31,
    );
    const fiber = byKey(r.goals, 'fiber');
    expect(fiber).toMatchObject({ amount: 0, share: 0, partial: false, target: 31 });
    expect(byKey(r.goals, 'iron_mg')?.share).toBe(0);
    expect(r.kcalCoverage).toBeUndefined(); // 0 kcal eaten: no share to show
  });

  it('limits: sugar, saturated fat and salt against the daily maximum', () => {
    const r = microReport([{ per100g: { kcal: 400, sugar: 30, satFat: 5 }, grams: 150 }]);
    expect(byKey(r.limits, 'sugar')?.share).toBeCloseTo(45 / 90);
    expect(byKey(r.limits, 'satFat')?.share).toBeCloseTo(7.5 / 20);
    expect(byKey(r.limits, 'salt')?.share).toBeUndefined();
  });

  it('ignores broken values instead of adding them', () => {
    const r = microReport([
      { per100g: { kcal: 100, micro: { iron_mg: Number.NaN, calcium_mg: -5 } }, grams: 100 },
    ]);
    expect(byKey(r.goals, 'iron_mg')?.share).toBeUndefined();
    expect(byKey(r.goals, 'calcium_mg')?.share).toBeUndefined();
    expect(r.kcalCoverage).toBe(0);
  });
});
