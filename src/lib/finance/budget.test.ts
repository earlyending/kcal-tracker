import { describe, expect, it } from 'vitest';
import {
  TOTAL,
  budgetMonth,
  forecastBasis,
  readBudgets,
  roundLimit,
  suggestLimits,
} from './budget';
import { makeRateBook } from './convert';
import type { FinTx } from './types';

const book = makeRateBook([{ currency: 'RUB', date: '2026-01-01', usd: 0.01 }]);
let n = 0;
const tx = (date: string, amount: number, category: string): FinTx => ({
  id: `t${n++}`,
  account: 'a',
  date,
  amount,
  currency: 'RUB',
  kind: amount > 0 ? 'refund' : 'expense',
  category,
  importId: 'i',
});
// rent on the 2nd, food on the 5th and the 25th
const month = (m: string) => [
  tx(`${m}-02`, -40000, 'Жильё'),
  tx(`${m}-05`, -5000, 'Продукты'),
  tx(`${m}-25`, -7000, 'Продукты'),
];
const history = ['2026-09', '2026-10', '2026-11'].flatMap(month);
const now = [
  tx('2026-12-02', -40000, 'Жильё'),
  tx('2026-12-06', -6000, 'Продукты'),
  tx('2026-12-10', 1000, 'Продукты'),
];
const coverage = { oldest: '2026-09-01', newest: '2026-12-10' };
const budget = (
  limits: Record<string, number>,
  txs = [...history, ...now],
  view: 'RUB' | 'USD' = 'RUB',
) =>
  budgetMonth(
    txs,
    '2026-12',
    { currency: 'RUB', limits },
    view,
    book,
    book,
    coverage,
    '2026-12-10',
    '2026-12-23',
  );

describe('budget (FINANCE_MATH §11)', () => {
  it('forecast adds what usually comes in the remaining days, rent is not multiplied', () => {
    const { rows, daysLeft, asOf } = budget({ Жильё: 41000, Продукты: 13000, [TOTAL]: 50000 });
    expect([daysLeft, asOf]).toEqual([21, '2026-12-10']);
    expect(rows[0]).toMatchObject({
      category: TOTAL,
      spent: 45000,
      forecast: 52000,
      status: 'risk',
    });
    const by = Object.fromEntries(rows.map((r) => [r.category, r]));
    expect(by['Жильё']).toMatchObject({ spent: 40000, forecast: 40000, status: 'ok', left: 1000 });
    expect(by['Продукты']).toMatchObject({
      spent: 5000,
      forecast: 12000,
      status: 'ok',
      left: 8000,
    });
    expect(by['Продукты']?.perDay).toBeCloseTo(8000 / 21);
  });

  it('over the limit; a category without spending', () => {
    const { rows } = budget({ Жильё: 30000, Подарки: 1000 });
    expect(rows).toMatchObject([
      { category: 'Жильё', status: 'over', left: -10000 },
      { category: 'Подарки', status: 'ok', spent: 0, forecast: 0 },
    ]);
  });

  it('a finished month has no forecast; another currency is converted', () => {
    const r = budgetMonth(
      history,
      '2026-10',
      { currency: 'RUB', limits: { [TOTAL]: 60000 } },
      'USD',
      book,
      book,
      coverage,
      '2026-12-10',
      '2026-12-23',
    );
    expect(r).toEqual({
      rows: [{ category: TOTAL, limit: 600, spent: 520, left: 80, status: 'ok' }],
      factor: 0.01,
      daysLeft: 0,
      typicalMonths: 1,
      asOf: '2026-10-31',
    });
    const empty = makeRateBook([]);
    const noRate = budgetMonth(
      history,
      '2026-10',
      { currency: 'RUB', limits: { [TOTAL]: 60000 } },
      'USD',
      empty,
      empty,
      coverage,
      '2026-12-10',
      '2026-12-23',
    );
    expect([noRate.rows, noRate.factor]).toEqual([[], undefined]);
  });

  it('no earlier full months: the same pace to the end; no data yet: nothing is expected', () => {
    const only = { oldest: '2026-12-02', newest: '2026-12-10' };
    const r = budgetMonth(
      now,
      '2026-12',
      { currency: 'RUB', limits: { Продукты: 9000 } },
      'RUB',
      book,
      book,
      only,
      '2026-12-10',
      '2026-12-23',
    );
    expect(r.rows[0]).toMatchObject({ forecast: 5000 + 500 * 21, status: 'risk' });
    expect(r.typicalMonths).toBe(0);
    expect([0, 1, 2, 3].map(forecastBasis)).toEqual([
      'в том же темпе до конца месяца (полных месяцев с данными ещё нет)',
      'плюс то, что ушло в эти же дни за последний полный месяц',
      'плюс то, что обычно уходит в оставшиеся дни (по последним двум полным месяцам)',
      'плюс то, что обычно уходит в оставшиеся дни (по последним трём полным месяцам)',
    ]);
    const later = budgetMonth(
      [],
      '2027-01',
      { currency: 'RUB', limits: { Продукты: 9000 } },
      'RUB',
      book,
      book,
      {},
      undefined,
      '2027-01-02',
    );
    expect(later).toMatchObject({ daysLeft: 31, rows: [{ spent: 0, forecast: 0, status: 'ok' }] });
  });

  it('suggested limits: the average of full months, rounded up', () => {
    expect(suggestLimits([...history, ...now], 'RUB', book, coverage)).toEqual({
      [TOTAL]: 55000,
      Жильё: 40000,
      Продукты: 12000,
    });
    expect(suggestLimits(now, 'RUB', book, { oldest: '2026-12-02', newest: '2026-12-10' })).toEqual(
      {},
    );
    expect([12340, 1730, 43, 40000, 7, 0].map(roundLimit)).toEqual([13000, 1800, 45, 40000, 7, 0]);
  });

  it('reads only sane stored values', () => {
    expect(readBudgets(undefined)).toEqual({ currency: 'RUB', limits: {} });
    expect(readBudgets({ currency: 'USD', limits: { a: 5, b: -1, c: 'x' } })).toEqual({
      currency: 'USD',
      limits: { a: 5 },
    });
  });
});
