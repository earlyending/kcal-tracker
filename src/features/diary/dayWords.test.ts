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
  const next = (hour: number | undefined, ...filled: Meal[]) => nextMeal(new Set(filled), hour);
  it('the first empty main meal that is not over yet', () => {
    expect(next(7)).toBe('breakfast');
    expect(next(10, 'breakfast')).toBe('lunch');
    expect(next(11)).toBe('lunch'); // breakfast is over
    expect(next(16, 'breakfast')).toBe('dinner');
    expect(next(16, 'breakfast', 'lunch', 'snack')).toBe('dinner');
    expect(next(23)).toBe('dinner');
  });
  it('otherwise a snack; at night too', () => {
    expect(next(21, 'dinner')).toBe('snack');
    expect(next(21, 'dinner', 'snack')).toBe('snack');
    expect(next(3)).toBe('snack');
  });
  it('another day: its first empty main meal', () => {
    expect(next(undefined)).toBe('breakfast');
    expect(next(undefined, 'breakfast', 'dinner')).toBe('lunch');
    expect(next(undefined, 'breakfast', 'lunch', 'dinner')).toBe('snack');
  });
  it('«не записан» only when the time of a main meal is over', () => {
    expect(isMealOver('breakfast', 10)).toBe(false);
    expect(isMealOver('breakfast', 11)).toBe(true);
    expect(isMealOver('lunch', 15)).toBe(false);
    expect(isMealOver('dinner', 23)).toBe(false);
    expect(isMealOver('dinner', 24)).toBe(true); // a past day
    expect(isMealOver('snack', 24)).toBe(false);
  });
});
