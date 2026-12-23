import { describe, expect, it } from 'vitest';
import {
  mealPortion,
  portionOf,
  proteinStatus,
  proteinText,
  readPortion,
  shareStatus,
  shareText,
  type EatenInMeal,
  type MealPortion,
} from './portion';
import type { Profile } from './types';

type Day = [protein: number, fat: number, carbs: number];
type Input = {
  day?: Day;
  weightKg?: number;
  heightCm?: number;
  ageYears?: number;
  portion?: unknown;
};

/** NUTRITION_MATH §4: a man of 30, 180 cm, 80 kg, losing weight → 144 / 64 / 265 */
function portion(input: Input = {}): MealPortion {
  const { day = [144, 64, 265], weightKg = 80, heightCm = 180, ageYears = 30 } = input;
  const [protein, fat, carbs] = day;
  return portionOf(
    { values: { protein, fat, carbs }, weightKg, ageYears },
    heightCm,
    input.portion,
  );
}
const show = (g: MealPortion['main'] | undefined) =>
  g ? [g.protein, g.fat, g.carbs].map((v) => v ?? '—').join(' / ') : '—';
const range = (p: MealPortion) => (p.range ? `${p.range.from}–${p.range.to}` : '—');

describe('portion for one meal (NUTRITION_MATH §15)', () => {
  it.each<[string, Input, string, string, string]>([
    ['1. as it is', {}, '40 / 20 / 75', '20–45', '20 / 10 / 40'],
    ['2. no snacks', { portion: { snack: false } }, '50 / 20 / 90', '20–50', '—'],
    ['3. two meals', { portion: { meals: 2, snack: false } }, '70 / 30 / 135', '20–70', '—'],
    ['4. one meal', { portion: { meals: 1, snack: false } }, '145 / 65 / 265', '20–145', '—'],
    ['5. 64 years', { ageYears: 64 }, '40 / 20 / 75', '20–45', '20 / 10 / 40'],
    ['6. 65 years', { ageYears: 65 }, '40 / 20 / 75', '30–50', '20 / 10 / 40'],
    ['7. 70 years', { ageYears: 70, day: [96, 64, 250] }, '30 / 20 / 70', '30–50', '15 / 10 / 35'],
    ['8. 17 years', { ageYears: 17 }, '40 / 20 / 75', '—', '20 / 10 / 40'],
    ['9. BMI 37', { weightKg: 120, day: [216, 96, 200] }, '60 / 25 / 55', '25–60', '30 / 15 / 30'],
    [
      '10. 50 kg, 160 cm',
      { weightKg: 50, heightCm: 160, day: [80, 40, 180] },
      '25 / 10 / 50',
      '15–30',
      '10 / 5 / 25',
    ],
    ['11. carbs of the day 0', { day: [144, 48, 0] }, '40 / 15 / —', '20–45', '20 / 5 / —'],
    ['12. protein norm 15', { day: [15, 64, 265] }, '15 / 20 / 75', '—', '5 / 10 / 40'],
    ['13. own protein 50', { portion: { protein: 50 } }, '50 / 20 / 75', '—', '25 / 10 / 40'],
    [
      '14. broken settings',
      { portion: { protein: 0, meals: 7 } },
      '40 / 20 / 75',
      '20–45',
      '20 / 10 / 40',
    ],
    ['all norms 0', { day: [0, 0, 0] }, '— / — / —', '—', '— / — / —'],
    [
      'own 45: the half is not rounded to 5',
      { portion: { protein: 45 } },
      '45 / 20 / 75',
      '—',
      '23 / 10 / 40',
    ],
  ])('%s', (_, input, main, protein, snack) => {
    const p = portion(input);
    expect([show(p.main), range(p), show(p.snack)]).toEqual([main, protein, snack]);
  });

  it('takes the norms of the profile, without the watch', () => {
    const profile: Profile = {
      sex: 'male',
      birthDate: '1996-01-15',
      heightCm: 180,
      activity: 'moderate',
      goal: 'lose',
      rateKgPerWeek: 0.5,
    };
    const calculated = mealPortion(profile, 80, '2026-12-23');
    expect(calculated).toEqual(portion());
    expect(
      mealPortion({ ...profile, watch: { enabled: true, trustPercent: 50 } }, 80, '2026-12-23'),
    ).toEqual(calculated);
    expect(
      mealPortion({ ...profile, portion: { protein: 50 } }, 80, '2026-12-23')?.main.protein,
    ).toBe(50);
    // norms set by hand are the ones that are divided
    expect(
      mealPortion({ ...profile, overrides: { protein: 70 } }, 80, '2026-12-23')?.main.protein,
    ).toBe(20);
  });

  it('says nothing for an incomplete profile (15)', () => {
    const empty: Profile = {
      sex: 'female',
      birthDate: '',
      heightCm: 0,
      activity: 'light',
      goal: 'maintain',
      rateKgPerWeek: 0,
    };
    expect(mealPortion(empty, undefined, '2026-12-23')).toBeUndefined();
    expect(
      mealPortion({ ...empty, birthDate: '1990-01-01', heightCm: 165 }, undefined, '2026-12-23'),
    ).toBeUndefined();
    expect(proteinStatus(undefined, { grams: 40, count: 1, meal: 'lunch' })).toBeUndefined();
    expect(shareStatus(undefined, 'fat', { grams: 400, meal: 'lunch' })).toBeUndefined();
  });

  it.each([
    null,
    undefined,
    'x',
    7,
    [],
    {},
    { meals: '2', snack: 'yes', fat: -5, carbs: Number.NaN, protein: 0.4 },
  ])('reads a missing or broken field as the default: %j', (value) =>
    expect(readPortion(value)).toEqual({ meals: 3, snack: true }),
  );

  it('stays inside the norm of the day and inside the range for any person', () => {
    for (let i = 0; i < 4000; i++) {
      const at = (n: number, from: number, to: number) =>
        from + ((i * n) % 997) * ((to - from) / 996);
      const protein = at(7, 20, 260);
      const p = portion({
        day: [protein, at(13, 30, 150), at(29, 0, 450)],
        weightKg: at(31, 40, 180),
        heightCm: at(43, 145, 205),
        ageYears: Math.floor(at(59, 14, 95)),
        portion: { meals: 1 + (i % 3), snack: i % 2 === 0 },
      });
      const grams = [...Object.values(p.main), ...Object.values(p.snack ?? {})];
      expect(grams.every((g) => g >= 5 && g % 5 === 0)).toBe(true);
      expect(p.main.protein).toBeLessThanOrEqual(protein + 2.5);
      if (!p.range) continue;
      expect(p.range.from).toBeLessThan(p.range.to);
      expect(p.main.protein).toBeGreaterThanOrEqual(p.range.from);
      expect(p.main.protein).toBeLessThanOrEqual(p.range.to);
    }
  });
});

describe('what the diary says about a meal (NUTRITION_MATH §15)', () => {
  const own = { portion: { protein: 50 } };
  type Eaten = Partial<EatenInMeal> & { grams: number; count?: number; dayDone?: boolean };
  it.each<[string, Input, Eaten, string | undefined]>([
    [
      'lunch, more',
      {},
      { grams: 59.4 },
      'Белка 59 г, хорошая порция 20–45 г. Можно и больше, усвоится',
    ],
    ['lunch, 45.4 is seen as 45', {}, { grams: 45.4 }, 'Белка 45 г: хорошая порция'],
    [
      'lunch, 45.5 is seen as 46',
      {},
      { grams: 45.5 },
      'Белка 46 г, хорошая порция 20–45 г. Можно и больше, усвоится',
    ],
    ['19.5 is seen as 20', {}, { grams: 19.5, meal: 'breakfast' }, 'Белка 20 г: хорошая порция'],
    [
      'breakfast, less',
      {},
      { grams: 13.1, meal: 'breakfast' },
      'Белка 13 г, хорошая порция от 20 г',
    ],
    [
      'one entry without protein: no judgement',
      {},
      { grams: 13.1, missing: 1 },
      'Белка не меньше 13 г',
    ],
    [
      'one entry without protein, enough',
      {},
      { grams: 32, missing: 1 },
      'Белка не меньше 32 г: хорошая порция',
    ],
    ['the day is done already', {}, { grams: 12, dayDone: true, meal: 'dinner' }, 'Белка 12 г'],
    ['snack', {}, { grams: 25.8, meal: 'snack' }, 'Белка 26 г'],
    ['4.5 is seen as 5', {}, { grams: 4.5 }, 'Белка 5 г, хорошая порция от 20 г'],
    ['a coffee', {}, { grams: 2.8 }, undefined],
    ['0 g', {}, { grams: 0 }, undefined],
    ['empty meal', {}, { grams: 0, count: 0 }, undefined],
    ['70 years', { ageYears: 70 }, { grams: 27 }, 'Белка 27 г, хорошая порция от 30 г'],
    ['own portion, less', own, { grams: 36 }, 'Белка 36 г, ваша порция 50 г'],
    ['own portion, reached', own, { grams: 63 }, 'Белка 63 г: ваша порция'],
  ])('%s', (_, input, eaten, text) => {
    const status = proteinStatus(portion(input), { count: 3, meal: 'lunch', ...eaten });
    expect(status && proteinText(status)).toBe(text);
  });

  it('speaks about the food that is being added', () => {
    const status = proteinStatus(portion(), { grams: 46, count: 3, meal: 'lunch' });
    expect(status && proteinText(status, { adding: true })).toBe(
      'С этим белка будет 46 г, хорошая порция 20–45 г. Можно и больше, усвоится',
    );
  });

  it.each([
    ['fat', 'lunch', 30, false],
    ['fat', 'lunch', 31, true],
    ['carbs', 'lunch', 112, false],
    ['carbs', 'lunch', 113, true],
    ['fat', 'snack', 19, false],
    ['fat', 'snack', 20, true],
    ['carbs', 'snack', 71, true],
    ['carbs', 'dinner', 0, false],
  ] as const)('%s, %s, %i g → mentioned: %s', (key, meal, grams, said) => {
    expect(shareStatus(portion(), key, { grams, meal }) !== undefined).toBe(said);
  });

  it('never calls it too much', () => {
    const fat = shareStatus(portion(), 'fat', { grams: 48, meal: 'lunch' });
    expect(fat && shareText(fat)).toBe('Жиров 48 г, ровная доля дня — 20 г');
    const carbs = shareStatus(portion({ portion: { carbs: 60 } }), 'carbs', {
      grams: 120,
      missing: 1,
      meal: 'lunch',
    });
    expect(carbs && shareText(carbs)).toBe('Углеводов не меньше 120 г, ваша порция 60 г');
    // without a norm there is nothing to compare with
    expect(
      shareStatus(portion({ day: [144, 48, 0] }), 'carbs', { grams: 90, meal: 'lunch' }),
    ).toBeUndefined();
  });
});
