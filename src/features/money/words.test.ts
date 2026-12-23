import { describe, expect, it } from 'vitest';
import {
  about,
  changeText,
  comparedWith,
  mondayOf,
  moneyText,
  periodName,
  reviewDays,
  weekText,
} from './words';

const plain = (s: string) => s.replace(/\u00a0/g, ' ').replace(/\u2060/g, '');
const today = '2026-12-23';

describe('words of the money screens', () => {
  it('sums never break and have a real minus', () => {
    expect(moneyText(86400, 'RUB')).toBe('86\u00a0400\u00a0₽');
    expect(moneyText(-1250.4, 'RUB')).toBe('−1\u00a0250\u00a0₽');
  });

  it('a running month is compared by days, a finished one as a whole', () => {
    const december = { kind: 'month', year: 2026, month: 12 } as const;
    const days = comparedWith(december, { to: '2026-11-22', sameDays: true }, today);
    expect(plain(changeText(-8.4, days))).toBe('на 8 % меньше, чем к 22 ноября');
    const whole = comparedWith(december, { to: '2026-11-30', sameDays: false }, today);
    expect(plain(changeText(12, whole))).toBe('на 12 % больше, чем в ноябре');
  });

  it('the year is named only when it is not this one', () => {
    expect(periodName({ kind: 'month', year: 2026, month: 12 }, today)).toBe('Декабрь');
    expect(periodName({ kind: 'month', year: 2025, month: 12 }, today)).toBe('Декабрь 2025');
  });

  it('days of the review: a part of a month, a whole month, its first day', () => {
    expect(plain(reviewDays('2026-12', 22, false, today))).toBe('1–22 декабря');
    expect(plain(reviewDays('2026-12', 31, true, '2027-01-02'))).toBe('за декабрь 2026');
    expect(plain(reviewDays('2026-12', 1, false, today))).toBe('1 декабря');
  });

  it('a week from Monday, also over the end of a year', () => {
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
    expect(mondayOf('2026-12-21')).toBe('2026-12-21');
    expect(plain(weekText('2026-12-21', '2026-12-27', today))).toBe('21–27 дек');
    expect(plain(weekText('2026-12-28', '2027-01-03', '2026-12-28'))).toMatch(/^28 дек – 3 янв/);
  });

  it('sums that are only roughly right are rounded', () => {
    expect([1137, 842, 84, 0].map(about)).toEqual([1100, 840, 84, 0]);
  });
});
