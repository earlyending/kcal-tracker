import { describe, expect, it } from 'vitest';
import type { LogEntry, Meal, Nutrients } from '../../lib/db/types';
import { sumEntries } from '../../lib/nutrition/entries';
import type { MealPortion } from '../../lib/nutrition/portion';
import { dayHead, eatenShare, macroWords, mealLine, wholeGrams, writtenAt } from './dayWords';
import { isMealOver, nextMeal } from './meals';

const plain = (s: string) => s.replaceAll('\u00a0', ' ');

describe('dayHead', () => {
  const today = '2026-12-23'; // Wednesday
  it.each([
    ['2026-12-23', 'Сегодня', '23 декабря', '23 декабря'],
    ['2026-12-22', 'Вчера', 'вт, 22 декабря', 'вт, 22 дек'],
    ['2026-12-24', 'Завтра', 'чт, 24 декабря', 'чт, 24 дек'],
    ['2026-12-14', '14 декабря', 'пн', 'пн'],
    ['2025-12-31', '31 дек 2025', 'ср', 'ср'],
  ])('%s', (date, title, wide, narrow) =>
    expect(dayHead(date, today)).toEqual({ title, date: wide, dateNarrow: narrow }),
  );
});

it('eatenShare: never 100 % while something is left or is already over, silent about 0', () => {
  const share = (eaten: number, target = 2150) => eatenShare(eaten, target)?.replace('\u00a0', ' ');
  expect(share(1188)).toBe('55 %');
  expect(share(2149)).toBe('99 %');
  expect(share(2150.3)).toBe('100 %');
  expect(share(2152)).toBe('101 %');
  expect(share(5)).toBe('1 %');
  expect(share(0)).toBeUndefined();
  expect(share(300, 0)).toBeUndefined();
});

describe('macroWords', () => {
  const say = (
    key: 'protein' | 'fat' | 'carbs',
    eaten: number,
    target: number,
    incomplete = false,
  ) => {
    const { text, state } = macroWords(key, { eaten, target, incomplete });
    return [plain(text), state];
  };
  it('left, met, over', () => {
    expect(say('protein', 98.3, 140)).toEqual(['ещё 42 г', 'left']);
    expect(say('protein', 0, 140)).toEqual(['ещё 140 г', 'left']);
    expect(say('protein', 140.2, 140)).toEqual(['норма есть', 'met']);
    expect(say('protein', 300, 140)).toEqual(['норма есть, +160 г', 'met']); // more is fine
    expect(say('fat', 73.5, 70)).toEqual(['на 4 г больше', 'over']); // 5 % of 70 is 3.5
    expect(say('carbs', 252, 240)).toEqual(['норма есть, +12 г', 'met']);
    expect(say('carbs', 253, 240)).toEqual(['на 13 г больше', 'over']);
  });
  it('entries without data: what is left may only be less', () => {
    expect(say('fat', 35, 70, true)).toEqual(['ещё до 35 г', 'left']);
    expect(say('fat', 89, 70, true)).toEqual(['на 19 г больше', 'over']);
  });
  it('a norm of 0 g (no room for carbs)', () => {
    expect(say('carbs', 0, 0)).toEqual(['норма 0 г', 'left']);
    expect(say('carbs', 5, 0)).toEqual(['на 5 г больше', 'over']);
  });
});

describe('wholeGrams', () => {
  it('whole numbers, one decimal below 1 g, a dash without data', () => {
    expect([0, 0.4, 0.97, 1.3, 25.8, undefined].map(wholeGrams)).toEqual([
      '0',
      '0,4',
      '1',
      '1',
      '26',
      '—',
    ]);
  });
});

describe('writtenAt', () => {
  it('names the day only when it is another one', () => {
    const at = new Date(2026, 11, 23, 8, 20).getTime();
    expect(writtenAt(at, '2026-12-23', '2026-12-23')).toBe('Записано в 08:20');
    expect(writtenAt(at, '2026-12-22', '2026-12-23')).toBe('Записано 23 дек в 08:20');
  });
});

describe('mealLine (NUTRITION_MATH §15)', () => {
  const portion: MealPortion = {
    main: { protein: 40, fat: 20, carbs: 70 },
    snack: { protein: 20, fat: 10, carbs: 35 },
    range: { from: 20, to: 50 },
    own: [],
  };
  const createdAt = new Date(2026, 11, 23, 13, 10).getTime();
  const line = (meal: Meal, foods: Nutrients[], dayDone = false, known = true) => {
    const entries = foods.map((per100g, i): LogEntry => ({
      id: String(i),
      date: '2026-12-23',
      meal,
      snapshot: { name: 'x', per100g },
      grams: 100,
      createdAt: createdAt + i,
    }));
    const totals = sumEntries(entries.map((e) => ({ per100g: e.snapshot.per100g, grams: 100 })));
    return plain(
      mealLine(
        { meal, entries, totals, portion: known ? portion : undefined, dayDone },
        '2026-12-23',
        '2026-12-23',
      ),
    );
  };
  it('time, protein, and fat or carbs only when far above an even share', () => {
    expect(line('lunch', [{ protein: 59, fat: 16, carbs: 49 }])).toBe(
      'Записано в 13:10. Белка 59 г, хорошая порция 20–50 г. Можно и больше, усвоится',
    );
    expect(line('dinner', [{ protein: 30, fat: 45, carbs: 10 }])).toBe(
      'Записано в 13:10. Белка 30 г: хорошая порция. Жиров 45 г, ровная доля дня — 20 г',
    );
    expect(line('breakfast', [{ protein: 13, fat: 5, carbs: 30 }])).toBe(
      'Записано в 13:10. Белка 13 г, хорошая порция от 20 г',
    );
    expect(line('breakfast', [{ protein: 13, fat: 5, carbs: 30 }], true)).toBe(
      'Записано в 13:10. Белка 13 г',
    );
  });
  it('without a norm or without data only the time stands there', () => {
    expect(line('lunch', [{ protein: 59 }], false, false)).toBe('Записано в 13:10');
    expect(line('lunch', [{ kcal: 600 }])).toBe('Записано в 13:10');
  });
});

describe('nextMeal', () => {
  const HOUR = 60 * 60_000;
  const now = new Date(2026, 11, 23, 14, 0).getTime();
  /** Meals written 5, 4, 3… hours ago, the last one 3 hours ago */
  const written = (...meals: Meal[]) =>
    meals.map((meal, i) => ({ meal, createdAt: now - (meals.length - i + 2) * HOUR }));
  it('goes by the list, whatever the clock says', () => {
    expect(nextMeal([], now)).toBe('breakfast');
    expect(nextMeal([], new Date(2026, 11, 23, 23, 30).getTime())).toBe('breakfast');
    expect(nextMeal(written('breakfast'), now)).toBe('lunch');
    expect(nextMeal(written('breakfast', 'lunch'), now)).toBe('dinner');
    expect(nextMeal(written('breakfast', 'lunch', 'dinner'), now)).toBe('snack');
    expect(nextMeal(written('dinner', 'snack'), now)).toBe('snack');
  });
  it('a meal that was left out is not offered again; a snack changes nothing', () => {
    expect(nextMeal(written('lunch'), now)).toBe('dinner');
    expect(nextMeal(written('snack'), now)).toBe('breakfast');
    expect(nextMeal(written('breakfast', 'snack'), now)).toBe('lunch');
  });
  it('within an hour one more food goes to the same meal', () => {
    const at = (minutes: number) => [
      ...written('breakfast'),
      { meal: 'lunch' as const, createdAt: now - minutes * 60_000 },
    ];
    expect(nextMeal(at(0), now)).toBe('lunch');
    expect(nextMeal(at(59), now)).toBe('lunch');
    expect(nextMeal(at(60), now)).toBe('dinner');
  });
  it('a past day: its first empty main meal', () => {
    expect(nextMeal([], now, true)).toBe('breakfast');
    expect(nextMeal(written('breakfast', 'dinner'), now, true)).toBe('lunch');
    expect(nextMeal(written('breakfast', 'lunch', 'dinner'), now, true)).toBe('snack');
  });
  it('«не записан»: a later main meal is written or the day is over', () => {
    expect(isMealOver('breakfast', [], false)).toBe(false);
    expect(isMealOver('breakfast', ['snack'], false)).toBe(false);
    expect(isMealOver('breakfast', ['lunch'], false)).toBe(true);
    expect(isMealOver('dinner', ['breakfast', 'lunch'], false)).toBe(false);
    expect(isMealOver('dinner', [], true)).toBe(true);
    expect(isMealOver('snack', ['dinner'], true)).toBe(false);
  });
});
