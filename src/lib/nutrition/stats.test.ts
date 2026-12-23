import { describe, expect, it } from 'vitest';
import type { LogEntry } from '../db/types';
import {
  dayStatus,
  monthDates,
  recentDates,
  periodStats,
  shiftMonth,
  totalsByDate,
  weekDates,
  weekStart,
} from './stats';

const entry = (
  date: string,
  kcal: number,
  grams = 100,
  extra: Partial<LogEntry> = {},
): LogEntry => ({
  id: `${date}-${kcal}-${grams}`,
  date,
  meal: 'lunch',
  snapshot: { name: 'x', per100g: { kcal, protein: 10, fat: 5, carbs: 20 } },
  grams,
  createdAt: 0,
  ...extra,
});

describe('NUTRITION_MATH §12 day status', () => {
  it('borders 90 % and 105 % (example from the doc)', () => {
    expect(dayStatus(1790, 2000)).toBe('under');
    expect(dayStatus(1800, 2000)).toBe('ok');
    expect(dayStatus(2100, 2000)).toBe('ok');
    expect(dayStatus(2101, 2000)).toBe('over');
    expect(dayStatus(undefined, 2000)).toBe('none');
    expect(dayStatus(0, 2000)).toBe('under'); // a filled day with 0 kcal (water only)
    expect(dayStatus(100, 0)).toBe('none'); // no target
  });

  it('period: averages over FILLED days only, balance, counts; future days ignored', () => {
    const dates = [
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
    ];
    const totals = totalsByDate([
      entry('2026-12-14', 1790),
      entry('2026-12-15', 1800),
      entry('2026-12-16', 1000, 100),
      entry('2026-12-16', 1100, 100), // two entries → 2100
      entry('2026-12-17', 2101),
      entry('2026-12-19', 5000), // in the future: must not count
    ]);
    const s = periodStats(dates, totals, 2000, '2026-12-18');
    expect(s.filledDays).toBe(4);
    expect(s.elapsedDays).toBe(5);
    expect(s.counts).toEqual({ none: 1, under: 1, ok: 2, over: 1 });
    expect(s.balanceKcal).toBe(-209);
    expect(s.balanceKg).toBeCloseTo(-209 / 7700, 10);
    expect(s.avg?.kcal).toBeCloseTo((1790 + 1800 + 2100 + 2101) / 4, 10);
    expect(s.avg?.protein).toBeCloseTo(12.5, 10); // 5 entries × 10 g over 4 days
    expect(s.days.map((d) => d.status)).toEqual(['under', 'ok', 'ok', 'over', 'none', 'none']);
    expect(s.days[5]?.future).toBe(true);
  });

  it('§13: a target per day (training day has a higher norm)', () => {
    const totals = totalsByDate([entry('2026-12-16', 2300), entry('2026-12-17', 2300)]);
    // 16th: training day, norm 2400 → ok; 17th: rest day, norm 1900 → over
    const target = (d: string) => (d === '2026-12-16' ? 2400 : 1900);
    const s = periodStats(['2026-12-16', '2026-12-17'], totals, target, '2026-12-17');
    expect(s.days.map((d) => d.status)).toEqual(['ok', 'over']);
    expect(s.balanceKcal).toBe(-100 + 400);
  });

  it('empty period: no averages, zero balance', () => {
    const s = periodStats(['2026-12-17'], new Map(), 2000, '2026-12-17');
    expect(s.avg).toBeUndefined();
    expect(s.balanceKcal).toBe(0);
    expect(s.counts.none).toBe(1);
  });

  it('a kJ-only entry converted earlier and an entry without kcal', () => {
    const t = totalsByDate([
      entry('2026-12-17', 400),
      { ...entry('2026-12-17', 0), id: 'n', snapshot: { name: 'n', per100g: { protein: 5 } } },
    ]);
    expect(t.get('2026-12-17')?.values.kcal).toBe(400);
    expect(t.get('2026-12-17')?.missing.kcal).toBe(1);
  });
});

describe('periods', () => {
  it('week from Monday to Sunday, across months and years', () => {
    expect(weekStart('2026-12-17')).toBe('2026-12-14'); // Thursday
    expect(weekStart('2026-12-14')).toBe('2026-12-14'); // Monday
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // Sunday
    expect(weekDates('2027-01-01')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('months: lengths, leap year, shifting with clamping', () => {
    expect(monthDates('2026-12-17')).toHaveLength(31);
    expect(monthDates('2028-02-10')).toHaveLength(29);
    expect(monthDates('2027-02-10').at(-1)).toBe('2027-02-28');
    expect(shiftMonth('2027-01-31', 1)).toBe('2027-02-28');
    expect(shiftMonth('2026-12-17', 1)).toBe('2027-01-17');
    expect(shiftMonth('2027-01-17', -1)).toBe('2026-12-17');
  });
});

describe('recentDates', () => {
  it('ends with today and has the given length', () => {
    const dates = recentDates('2026-01-01', '2026-12-23', 45);
    expect(dates).toHaveLength(45);
    expect([dates[0], dates.at(-1)]).toEqual(['2026-11-09', '2026-12-23']);
  });

  it('starts with the first record: the days before it are no gaps', () => {
    expect(recentDates('2026-12-21', '2026-12-23', 45)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
    ]);
    expect(recentDates('2026-12-23', '2026-12-23', 45)).toEqual(['2026-12-23']);
  });

  it('no records, or only planned ones: nothing', () => {
    expect(recentDates(undefined, '2026-12-23', 45)).toEqual([]);
    expect(recentDates('2026-12-24', '2026-12-23', 45)).toEqual([]);
  });
});
