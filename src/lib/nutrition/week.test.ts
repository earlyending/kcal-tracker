import { describe, expect, it } from 'vitest';
import type { Food, LogEntry, WaterEntry } from '../db/types';
import { topFoods, usualFoods } from '../foods/usual';
import { diaryStreak, weekWater, weekWeight } from './week';
import { weekDates } from './stats';

let n = 0;
const entry = (date: string, foodId: string | undefined, grams: number, extra = {}): LogEntry => ({
  id: `e${n}`,
  date,
  meal: 'breakfast',
  ...(foodId ? { foodId } : {}),
  snapshot: { name: foodId ?? 'Кафе', per100g: { kcal: 100 } },
  grams,
  createdAt: n++,
  ...extra,
});
const food = (id: string): Food => ({
  id,
  source: 'custom',
  name: id,
  per100g: { kcal: 100 },
  servings: [],
  updatedAt: 0,
});

describe('usual foods (NUTRITION_MATH §14)', () => {
  const entries = [
    entry('2026-12-01', 'oats', 50),
    entry('2026-12-03', 'oats', 60, { amountLabel: '1 порция' }),
    entry('2026-12-02', 'oats', 40),
    entry('2026-12-01', 'milk', 200),
    entry('2026-12-02', 'milk', 250),
    entry('2026-12-02', 'egg', 60),
    entry('2026-12-02', 'egg', 60), // twice on one day is one day
    entry('2026-12-01', 'gone', 10),
    entry('2026-12-02', 'gone', 10),
    entry('2026-12-01', undefined, 100, { quick: true }),
  ];
  const foods = ['oats', 'milk', 'egg'].map(food);

  it('by the number of days, with the amount of the last time', () => {
    expect(usualFoods(entries, foods, new Set())).toMatchObject([
      { food: { id: 'oats' }, grams: 60, amountLabel: '1 порция', days: 3 },
      { food: { id: 'milk' }, grams: 250, days: 2 },
    ]);
    expect(usualFoods(entries, foods, new Set(['oats'])).map((u) => u.food.id)).toEqual(['milk']);
    expect(usualFoods([], foods, new Set())).toEqual([]);
  });

  it('top foods: shares of all calories, unknown calories count as nothing', () => {
    const rows = topFoods([
      entry('2026-12-01', 'a', 300),
      entry('2026-12-02', 'a', 300),
      entry('2026-12-01', undefined, 400),
      entry('2026-12-01', 'b', 500, { snapshot: { name: 'b', per100g: {} } }),
    ]);
    expect(rows).toEqual([
      { key: 'a', name: 'a', kcal: 600, times: 2, share: 0.6 },
      { key: 'name:кафе', name: 'Кафе', kcal: 400, times: 1, share: 0.4 },
    ]);
    expect(topFoods([])).toEqual([]);
  });
});

describe('the week (NUTRITION_MATH §14)', () => {
  const dates = weekDates('2026-12-23'); // 21…27

  it('water: only days with drinks', () => {
    const w = (date: string, ml: number): WaterEntry => ({
      id: `${date}${ml}`,
      date,
      ml,
      createdAt: 0,
    });
    expect(
      weekWater(
        [w('2026-12-21', 1500), w('2026-12-21', 1000), w('2026-12-22', 500), w('2026-12-20', 9)],
        dates,
        2000,
      ),
    ).toEqual({ avgMl: 1500, days: 2, goalDays: 1 });
    expect(weekWater([], dates, 2000)).toBeUndefined();
  });

  it('weight: trend at the last weigh-ins of both weeks', () => {
    const weights = [
      { date: '2026-12-14', kg: 81 },
      { date: '2026-12-22', kg: 80 },
    ];
    expect(weekWeight(weights, '2026-12-21', '2026-12-27')).toEqual({ trend: 80, change: -1 });
    expect(weekWeight(weights.slice(1), '2026-12-21', '2026-12-27')).toEqual({ trend: 80 });
    expect(weekWeight(weights, '2026-12-28', '2027-01-03')).toBeUndefined();
  });

  it('streak: today may be empty yet, a gap ends it', () => {
    const days = ['2026-12-19', '2026-12-21', '2026-12-22'];
    expect(diaryStreak(days, '2026-12-23')).toBe(2);
    expect(diaryStreak([...days, '2026-12-23'], '2026-12-23')).toBe(3);
    expect(diaryStreak(days, '2026-12-25')).toBe(0);
  });
});
