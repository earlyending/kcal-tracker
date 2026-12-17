import { describe, expect, it } from 'vitest';
import { addDays, daysBetween } from '../date';
import { plannedPace, weightForecast, weightPace, weightTrend } from './weight';

const today = '2026-12-17';
/** daily weights: kg(i) for i days ago, i = n-1 … 0 */
const daily = (n: number, kg: (daysAgo: number) => number) =>
  Array.from({ length: n }, (_, k) => {
    const daysAgo = n - 1 - k;
    return { date: addDays(today, -daysAgo), kg: kg(daysAgo) };
  });

describe('daysBetween', () => {
  it('counts calendar days across month, year and DST changes', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2); // EU DST switch on 29 March
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(daysBetween('2026-12-17', '2026-12-10')).toBe(-7);
  });
});

describe('NUTRITION_MATH §8 trend', () => {
  it('mean of the entries in the last 7 calendar days, gaps skipped', () => {
    const t = weightTrend([
      { date: '2026-12-01', kg: 80 },
      { date: '2026-12-03', kg: 81 },
      { date: '2026-12-07', kg: 79 }, // window 01..07 → (80 + 81 + 79) / 3
      { date: '2026-12-08', kg: 78 }, // window 02..08 → (81 + 79 + 78) / 3
      { date: '2026-12-20', kg: 90 }, // alone in its window
    ]);
    expect(t.map((p) => p.trend)).toEqual([80, 80.5, 80, (81 + 79 + 78) / 3, 90]);
  });

  it('unsorted input, bad values ignored, empty → empty', () => {
    expect(weightTrend([])).toEqual([]);
    const t = weightTrend([
      { date: '2026-12-02', kg: 82 },
      { date: '2026-12-01', kg: 80 },
      { date: '2026-12-03', kg: 0 },
    ]);
    expect(t).toEqual([
      { date: '2026-12-01', kg: 80, trend: 80 },
      { date: '2026-12-02', kg: 82, trend: 81 },
    ]);
  });
});

describe('pace', () => {
  it('example from §8: −0,1 kg per day → −0,70 kg/week; forecast 28 days', () => {
    const t = weightTrend(daily(40, (d) => 80 + d * 0.1));
    const pace = weightPace(t, today);
    expect(pace.ok && pace.kgPerWeek).toBeCloseTo(-0.7, 10);
    const last = t[t.length - 1];
    expect(last?.trend).toBeCloseTo(80.3, 10); // mean of 80,6 … 80,0
    const f = weightForecast(80, 77.2, -0.7, today);
    expect(f).toEqual({ kind: 'date', date: addDays(today, 28), days: 28 });
  });

  it('stable weight → 0; weekly weigh-ins are enough', () => {
    const weekly = [21, 14, 7, 0].map((d) => ({ date: addDays(today, -d), kg: 75 }));
    const p = weightPace(weightTrend(weekly), today);
    expect(p.ok && p.kgPerWeek).toBeCloseTo(0, 10);
  });

  it('too little data: < 3 weigh-ins or < 14 days between them', () => {
    expect(weightPace(weightTrend([]), today)).toMatchObject({ ok: false, reason: 'few_points' });
    expect(weightPace(weightTrend(daily(2, () => 80)), today)).toMatchObject({
      ok: false,
      reason: 'few_points',
    });
    expect(weightPace(weightTrend(daily(10, () => 80)), today)).toMatchObject({
      ok: false,
      reason: 'short_span',
      spanDays: 9,
    });
    // old weigh-ins outside the 28-day window do not count
    const old = [60, 50, 40].map((d) => ({ date: addDays(today, -d), kg: 80 }));
    expect(weightPace(weightTrend(old), today)).toMatchObject({ ok: false, points: 0 });
  });

  it('planned pace by goal', () => {
    expect(plannedPace('lose', 0.5)).toBe(-0.5);
    expect(plannedPace('gain', 0.25)).toBe(0.25);
    expect(plannedPace('maintain', 0.5)).toBe(0);
  });
});

describe('forecast', () => {
  it('reached, wrong direction, too slow, too far', () => {
    expect(weightForecast(75.15, 75, -0.5, today)).toEqual({ kind: 'reached' });
    expect(weightForecast(80, 75, 0.3, today)).toEqual({ kind: 'wrong_direction' });
    expect(weightForecast(80, 75, -0.04, today)).toEqual({ kind: 'too_slow' });
    expect(weightForecast(80, 70, -0.06, today)).toMatchObject({ kind: 'too_far' });
    // gaining towards a higher target
    expect(weightForecast(60, 61, 0.5, today)).toEqual({
      kind: 'date',
      date: addDays(today, 14),
      days: 14,
    });
  });
});
