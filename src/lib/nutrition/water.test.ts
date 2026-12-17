import { describe, expect, it } from 'vitest';
import { isValidDrinkMl, sumWaterMl, waterGoalMl } from './water';

describe('NUTRITION_MATH §11 water', () => {
  it('default goal: 2000 ml for men, 1600 ml for women', () => {
    expect(waterGoalMl({ sex: 'male' })).toBe(2000);
    expect(waterGoalMl({ sex: 'female' })).toBe(1600);
  });

  it('own goal wins when it is sane, otherwise the default stays', () => {
    expect(waterGoalMl({ sex: 'male', waterGoalMl: 2500 })).toBe(2500);
    expect(waterGoalMl({ sex: 'male', waterGoalMl: 100 })).toBe(2000); // too small
    expect(waterGoalMl({ sex: 'female', waterGoalMl: Number.NaN })).toBe(1600);
  });

  it('sums drinks and skips broken values', () => {
    expect(sumWaterMl([])).toBe(0);
    expect(sumWaterMl([{ ml: 250 }, { ml: 330 }, { ml: Number.NaN }, { ml: -5 }])).toBe(580);
  });

  it('one drink: 1…3000 ml', () => {
    expect(isValidDrinkMl(0)).toBe(false);
    expect(isValidDrinkMl(1)).toBe(true);
    expect(isValidDrinkMl(3000)).toBe(true);
    expect(isValidDrinkMl(3001)).toBe(false);
  });
});
