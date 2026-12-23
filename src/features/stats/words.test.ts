import { describe, expect, it } from 'vitest';
import type { DayStat } from '../../lib/nutrition/stats';
import { dayLabel, dayWord, monthTitle, spanTitle, weekday } from './words';

const today = '2026-12-23';
const day = (date: string, status: DayStat['status'], kcal?: number): DayStat => ({
  date,
  status,
  future: date > today,
  ...(kcal === undefined ? {} : { kcal }),
});

describe('words of the statistics', () => {
  it('names a week, also over the border of a month and a year', () => {
    expect(spanTitle('2026-12-14', '2026-12-20', today)).toBe('14–20 дек');
    expect(spanTitle('2026-11-30', '2026-12-06', today)).toBe('30 ноя – 6 дек');
    expect(spanTitle('2025-12-29', '2026-01-04', today)).toBe('29 дек 2025 – 4 янв');
  });

  it('names a month, the year only if it is another one', () => {
    expect(monthTitle('2026-12-01', today)).toBe('декабрь');
    expect(monthTitle('2025-12-01', today)).toBe('декабрь 2025');
  });

  it('a word only for a day that is not as usual; an unfinished today is no shortage', () => {
    expect(dayWord(day('2026-12-22', 'ok', 2000), today)).toBe('');
    expect(dayWord(day('2026-12-22', 'under', 900), today)).toBe('недобор');
    expect(dayWord(day('2026-12-22', 'over', 2900), today)).toBe('перебор');
    expect(dayWord(day(today, 'under', 900), today)).toBe('ещё идёт');
    expect(dayWord(day(today, 'over', 2900), today)).toBe('перебор');
    expect(dayWord(day('2026-12-22', 'none'), today)).toBe('');
  });

  it('says a day in full for screen readers', () => {
    expect(weekday(today)).toBe('Ср');
    expect(dayLabel(day('2026-12-22', 'ok', 2080), today, '2 080')).toBe(
      'Вт, 22 декабря: 2 080 ккал, в норме',
    );
    expect(dayLabel(day('2026-12-21', 'none'), today, '')).toBe('Пн, 21 декабря: нет записей');
    expect(dayLabel(day('2026-12-24', 'none'), today, '')).toBe('Чт, 24 декабря: ещё не наступил');
  });
});
