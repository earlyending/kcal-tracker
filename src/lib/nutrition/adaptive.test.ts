import { describe, expect, it } from 'vitest';
import { addDays } from '../date';
import type { Totals } from './entries';
import { adaptiveTdee } from './adaptive';

const today = '2026-12-18';
const yesterday = '2026-12-17';
const totals = (kcalByDaysAgo: (daysAgo: number) => number | undefined, n = 40) => {
  const m = new Map<string, Totals>();
  for (let d = 1; d <= n; d++) {
    const kcal = kcalByDaysAgo(d);
    if (kcal === undefined) continue;
    m.set(addDays(today, -d), {
      values: {
        kcal,
        protein: 0,
        fat: 0,
        carbs: 0,
        fiber: 0,
        sugar: 0,
        satFat: 0,
        salt: 0,
        alcohol: 0,
      },
      missing: {
        kcal: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
        fiber: 0,
        sugar: 0,
        satFat: 0,
        salt: 0,
        alcohol: 0,
      },
      count: 1,
    } as Totals);
  }
  return m;
};
/** daily weights that fall by exactly 1 kg per 28 days, for 45 days up to yesterday */
const falling = Array.from({ length: 45 }, (_, i) => ({
  date: addDays(yesterday, -i),
  kg: 80 + i / 28,
}));

describe('NUTRITION_MATH §10 actual expenditure', () => {
  it('example: 28 filled days of 2200 kcal, trend −1,0 kg → 2475 → 2480', () => {
    const r = adaptiveTdee(
      totals(() => 2200),
      falling,
      '2026-10-01',
      today,
    );
    expect(r).toMatchObject({ ok: true, days: 28, filledDays: 28, to: yesterday, tdee: 2480 });
    if (r.ok) expect(r.weightChangeKg).toBeCloseTo(-1, 10);
  });

  it('stable weight → expenditure = average eaten', () => {
    const flat = falling.map((w) => ({ ...w, kg: 75 }));
    const r = adaptiveTdee(
      totals((d) => (d % 2 ? 2000 : 2400)),
      flat,
      undefined,
      today,
    );
    expect(r.ok && r.tdee).toBe(2200);
  });

  it('today does not count (the day is not over)', () => {
    const m = totals(() => 2200);
    m.set(today, m.get(yesterday) as Totals);
    const r = adaptiveTdee(m, falling, undefined, today);
    expect(r.ok && r.to).toBe(yesterday);
  });

  it('fewer than 80 % filled days → no estimate', () => {
    // 22 of 28 filled = 78,6 %
    const r = adaptiveTdee(
      totals((d) => (d <= 22 ? 2200 : undefined)),
      falling,
      undefined,
      today,
    );
    expect(r).toMatchObject({ ok: false, reason: 'few_filled', filledDays: 22, needFilled: 23 });
    // 23 of 28 is enough
    expect(
      adaptiveTdee(
        totals((d) => (d <= 23 ? 2200 : undefined)),
        falling,
        undefined,
        today,
      ).ok,
    ).toBe(true);
  });

  it('new user: window starts at the first data day, min 14 days', () => {
    const first = addDays(today, -10);
    const r = adaptiveTdee(
      totals(() => 2200, 10),
      falling,
      first,
      today,
    );
    expect(r).toMatchObject({ ok: false, reason: 'short_window', days: 10 });
    const first16 = addDays(today, -16);
    const ok = adaptiveTdee(
      totals(() => 2200, 16),
      falling,
      first16,
      today,
    );
    expect(ok).toMatchObject({ ok: true, days: 16, from: first16 });
  });

  it('weigh-ins in only one week → no estimate', () => {
    const oneWeek = [
      { date: '2026-12-14', kg: 80 },
      { date: '2026-12-16', kg: 79.8 },
    ];
    const r = adaptiveTdee(
      totals(() => 2200),
      oneWeek,
      undefined,
      today,
    );
    expect(r).toMatchObject({ ok: false, reason: 'few_weights', weightWeeks: 1 });
    expect(
      adaptiveTdee(
        totals(() => 2200),
        [],
        undefined,
        today,
      ),
    ).toMatchObject({
      ok: false,
      reason: 'few_weights',
      weightWeeks: 0,
    });
  });
});

describe('suggested norm from the actual expenditure (§3)', () => {
  it('lose 0,5 kg/week: 2480 − 550 = 1930; maintain = expenditure; warnings kept', async () => {
    const { suggestedKcal } = await import('./adaptive');
    expect(suggestedKcal(2480, 'lose', 0.5, 80, 1750, 'male')).toEqual({
      kcal: 1930,
      warnings: [],
    });
    expect(suggestedKcal(2480, 'maintain', 0.5, 80, 1750, 'male').kcal).toBe(2480);
    expect(suggestedKcal(2480, 'gain', 0.25, 80, 1750, 'male').kcal).toBe(2760); // +275
    // unsafe rate is capped exactly like the profile: 1 % of 50 kg = 0,5
    expect(suggestedKcal(1700, 'lose', 1, 50, 1300, 'female')).toEqual({
      kcal: 1150,
      warnings: ['below_bmr', 'below_safe_minimum'],
    });
  });
});
