import { describe, expect, it } from 'vitest';
import { resolveAmount } from './FoodPage';

// Egg: USDA portion «1 large» = 50 g; milk density from USDA cup weight 244 g / 236.588 ml
const egg = { servings: [{ label: '1 шт (крупное, С0)', grams: 50 }] };
const milk = { servings: [], densityGPerMl: 244 / 236.588 };

describe('resolveAmount', () => {
  it('grams as typed, comma allowed', () => {
    expect(resolveAmount(egg, 'g', '150,5', 0)).toEqual({ grams: 150.5 });
  });
  it('portions → grams with a label', () => {
    expect(resolveAmount(egg, 'serving', '2', 0)).toEqual({
      grams: 100,
      label: '2 × 1 шт (крупное, С0)',
    });
    expect(resolveAmount(egg, 'serving', '0,5', 0).grams).toBe(25);
  });
  it('ml → grams via density', () => {
    const r = resolveAmount(milk, 'ml', '250', 0);
    expect(r.grams).toBeCloseTo(257.83, 2);
    expect(r.label).toBe('250 мл');
  });
  it('0, empty, negative, text or a missing portion → 0 g', () => {
    for (const text of ['0', '', '-5', 'abc'])
      expect(resolveAmount(egg, 'g', text, 0).grams).toBe(0);
    expect(resolveAmount(egg, 'serving', '1', 5).grams).toBe(0);
  });
});
