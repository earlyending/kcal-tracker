import { describe, expect, it } from 'vitest';
import { makeRateBook } from './convert';
import { chartMonths, monthlyAverage, monthlyTotals, savingsRate, topSpending } from './months';
import type { FinKind, FinTx } from './types';

const book = makeRateBook([{ currency: 'RUB', date: '2026-01-01', usd: 0.01 }]);
let n = 0;
const tx = (kind: FinKind, amount: number, date: string, extra: Partial<FinTx> = {}): FinTx => ({
  id: `t${n++}`,
  account: 'a',
  date,
  amount,
  currency: 'RUB',
  kind,
  importId: 'i',
  ...extra,
});

describe('chart months (FINANCE_MATH §7)', () => {
  const span = (list: string[]) => [list[0], list.at(-1), list.length];
  it('last 12 months, the earlier dozen, a year, short history', () => {
    const [oldest, newest] = ['2024-03-10', '2026-12-12'];
    expect(span(chartMonths({ kind: 'all' }, oldest, newest))).toEqual(['2026-01', '2026-12', 12]);
    expect(span(chartMonths({ kind: 'month', year: 2026, month: 2 }, oldest, newest))).toEqual([
      '2026-01',
      '2026-12',
      12,
    ]);
    expect(span(chartMonths({ kind: 'month', year: 2025, month: 12 }, oldest, newest))).toEqual([
      '2025-01',
      '2025-12',
      12,
    ]);
    expect(span(chartMonths({ kind: 'year', year: 2024 }, oldest, newest))).toEqual([
      '2024-03',
      '2024-12',
      10,
    ]);
    expect(chartMonths({ kind: 'year', year: 2020 }, oldest, newest)).toEqual([]);
    expect(chartMonths({ kind: 'all' }, '2026-11-20', newest)).toEqual(['2026-11', '2026-12']);
    // a month after the newest data still shows the last dozen
    expect(chartMonths({ kind: 'month', year: 2027, month: 2 }, '2026-11-20', newest)).toEqual([
      '2026-11',
      '2026-12',
    ]);
  });

  it('sums a month like the main card: refunds lower it, transfers do not count', () => {
    const rows = monthlyTotals(
      [
        tx('expense', -1000, '2026-11-02'),
        tx('fee', -50, '2026-11-30'),
        tx('refund', 200, '2026-11-15'),
        tx('income', 5000, '2026-12-01'),
        tx('transfer', -9000, '2026-11-03'),
        tx('expense', -1, '2025-11-02'),
      ],
      ['2026-10', '2026-11', '2026-12'],
      'USD',
      book,
    );
    expect(rows).toEqual([
      { month: '2026-10', spent: 0, earned: 0 },
      { month: '2026-11', spent: 8.5, earned: 0 },
      { month: '2026-12', spent: 0, earned: 50 },
    ]);
  });

  it('the average leaves out months that are covered in part', () => {
    const rows = [100, 200, 400, 10].map((spent, i) => ({
      month: `2026-${String(i + 9).padStart(2, '0')}`,
      spent,
      earned: 0,
    }));
    expect(monthlyAverage(rows, '2026-09-02', '2026-12-12')).toEqual({
      spent: 700 / 3,
      earned: 0,
      months: 3,
    });
    expect(monthlyAverage(rows, '2026-09-20', '2026-12-29')?.months).toBe(3);
    expect(monthlyAverage(rows.slice(2), '2026-11-01', '2026-12-12')).toBeUndefined();
  });

  it('savings rate', () => {
    expect(savingsRate(60, 100)).toBe(40);
    expect(savingsRate(150, 100)).toBe(-50);
    expect(savingsRate(10, 0)).toBeUndefined();
  });

  it('biggest purchases: by value, without fully refunded ones', () => {
    const shoes = { counterparty: 'Обувь' };
    const list = [
      tx('expense', -9000, '2026-11-05', shoes),
      tx('expense', -9000, '2026-11-06', shoes),
      tx('refund', 9000, '2026-12-01', shoes),
      tx('expense', -200, '2026-11-07', { currency: 'USD' }),
      tx('expense', -5, '2026-11-07', { currency: 'XYZ' }),
      tx('fee', -99999, '2026-11-07'),
      tx('expense', -99999, '2026-10-07'),
    ];
    expect(
      topSpending(list, 'RUB', book, '2026-11-01', '2026-11-30').map((t) => [t.amount, t.currency]),
    ).toEqual([
      [-200, 'USD'],
      [-9000, 'RUB'],
    ]);
  });
});
