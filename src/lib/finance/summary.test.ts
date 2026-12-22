import { describe, expect, it } from 'vitest';
import { makeRateBook, valueIn } from './convert';
import { formatAmount, formatMoney, formatSignedAmount } from './money';
import {
  coversStart,
  inPeriod,
  parsePeriodParam,
  periodInWords,
  periodOf,
  periodParam,
  periodRange,
  periodTitle,
  previousRange,
  shiftPeriod,
} from './period';
import { categoryBreakdown, changePercent, periodTotals } from './summary';
import type { FinKind, FinTx } from './types';

// 1 ₽ = 0,0125 $ (80 ₽ за доллар) in November, 0,0100 $ (100 ₽) from December; 1 ฿ = 0,03 $
const book = makeRateBook([
  { currency: 'RUB', date: '2026-11-01', usd: 0.0125 },
  { currency: 'RUB', date: '2026-12-01', usd: 0.01 },
  { currency: 'THB', date: '2026-11-01', usd: 0.03 },
  { currency: 'BTC', date: '2026-11-15', usd: 50000 },
]);

let n = 0;
function tx(
  kind: FinKind,
  amount: number,
  currency = 'RUB',
  date = '2026-11-10',
  extra: Partial<FinTx> = {},
): FinTx {
  return { id: `t${n++}`, account: 'a', date, amount, currency, kind, importId: 'i', ...extra };
}

describe('rate book', () => {
  it('uses the latest rate on or before the date, else the earliest one', () => {
    expect(book.usdPer('RUB', '2026-11-20')).toBe(0.0125);
    expect(book.usdPer('RUB', '2026-12-01')).toBe(0.01);
    expect(book.usdPer('RUB', '2027-03-01')).toBe(0.01);
    expect(book.usdPer('RUB', '2026-01-01')).toBe(0.0125); // before all known: earliest
    expect(book.usdPer('USDT', '2020-01-01')).toBe(1);
    expect(book.usdPer('EUR', '2026-11-20')).toBeUndefined();
    expect(book.latest('RUB')).toEqual({ usd: 0.01, date: '2026-12-01' });
    expect(book.latest('USDC')).toBeUndefined();
  });

  it('ignores zero and negative rates', () => {
    const b = makeRateBook([{ currency: 'THB', date: '2026-11-01', usd: 0 }]);
    expect(b.usdPer('THB', '2026-11-02')).toBeUndefined();
  });
});

describe('valueIn', () => {
  it('prefers the value from the package, then the amount itself, then the rate', () => {
    expect(valueIn(tx('expense', -800, 'RUB', '2026-11-10', { usd: -9.9 }), 'USD', book)).toBe(
      -9.9,
    );
    expect(valueIn(tx('expense', -800), 'USD', book)).toBe(-10);
    expect(valueIn(tx('expense', -800), 'RUB', book)).toBe(-800);
    expect(valueIn(tx('expense', -100, 'THB'), 'USD', book)).toBeCloseTo(-3);
    expect(valueIn(tx('expense', -100, 'THB'), 'RUB', book)).toBeCloseTo(-240); // 3 $ × 80 ₽
    expect(valueIn(tx('expense', -100, 'THB', '2026-12-05'), 'RUB', book)).toBeCloseTo(-300);
    expect(valueIn(tx('income', 25, 'USDT'), 'USD', book)).toBe(25);
    expect(valueIn(tx('income', 25, 'USDT'), 'RUB', book)).toBe(2000);
    expect(valueIn(tx('income', 0.001, 'BTC', '2026-11-20'), 'USD', book)).toBeCloseTo(50);
    expect(valueIn(tx('income', 1, 'THB', '2026-11-10', { rub: 2.5 }), 'RUB', book)).toBe(2.5);
    // rub given, no usd: through the rouble rate
    expect(valueIn(tx('income', 1, 'THB', '2026-11-10', { rub: 80 }), 'USD', book)).toBe(1);
  });

  it('says «unknown» instead of guessing when there is no rate', () => {
    expect(valueIn(tx('expense', -5, 'EUR'), 'USD', book)).toBeUndefined();
    expect(valueIn(tx('expense', -5, 'USD'), 'RUB', makeRateBook([]))).toBeUndefined();
    expect(valueIn(tx('expense', 0), 'USD', book)).toBe(0);
  });
});

describe('periodTotals', () => {
  const txs = [
    tx('expense', -1000),
    tx('fee', -50),
    tx('refund', 200),
    tx('income', 8000),
    tx('transfer', -5000),
    tx('transfer', 5000),
    tx('exchange', 3000),
    tx('ignore', 1),
    tx('expense', -10, 'EUR'), // no rate
    tx('expense', -999, 'RUB', '2026-12-02'), // outside November
  ];

  it('spending = purchases + fees − refunds; transfers, exchanges and spam do not count', () => {
    const t = periodTotals(txs, 'RUB', book, '2026-11-01', '2026-11-30');
    expect(t.spent).toBe(850);
    expect(t.earned).toBe(8000);
    expect(t.net).toBe(7150);
    expect(t.unconverted).toBe(1);
    expect(t.counted).toBe(5);
  });

  it('in dollars by the rate of each day; no limits = all time', () => {
    const t = periodTotals(txs, 'USD', book);
    expect(t.spent).toBeCloseTo(850 * 0.0125 + 999 * 0.01);
    expect(t.earned).toBeCloseTo(100);
  });

  it('no operations: zeros, never NaN', () => {
    expect(periodTotals([], 'RUB', book, '2026-11-01', '2026-11-30')).toEqual({
      spent: 0,
      earned: 0,
      net: 0,
      unconverted: 0,
      counted: 0,
    });
  });

  it('changePercent: nothing to compare with → undefined', () => {
    expect(changePercent(150, 100)).toBe(50);
    expect(changePercent(50, 100)).toBe(-50);
    expect(changePercent(10, 0)).toBeUndefined();
    expect(changePercent(10, -5)).toBeUndefined();
  });
});

describe('money formatting', () => {
  it('groups thousands, keeps cents only where they matter', () => {
    const nb = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');
    expect(nb(formatMoney(12345.6, 'RUB'))).toBe('12 346 ₽');
    expect(nb(formatMoney(1234.5, 'USD'))).toBe('1 235 $');
    expect(nb(formatMoney(12.345, 'USD'))).toBe('12,35 $');
    expect(nb(formatMoney(-0.001, 'RUB'))).toBe('0 ₽');
    expect(nb(formatAmount(-1500.5, 'RUB'))).toBe('-1 500,5 ₽');
    expect(nb(formatAmount(0.00012345, 'BTC'))).toBe('0,00012345 BTC');
    expect(nb(formatSignedAmount(250, 'USDT'))).toBe('+250 USDT');
    expect(nb(formatAmount(1234.567891234, 'USDT'))).toBe('1 234,57 USDT');
    expect(nb(formatAmount(0.000012, 'USDT'))).toBe('0,000012 USDT');
    expect(nb(formatAmount(6.12345678, 'SOL'))).toBe('6,1235 SOL');
    expect(nb(formatSignedAmount(-3, 'THB'))).toBe('-3 ฿');
  });
});

describe('periods', () => {
  it('ranges handle month lengths and leap years; all time has no limits', () => {
    expect(periodRange(periodOf('month', '2026-11-17'))).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(periodRange(periodOf('month', '2028-02-03'))).toEqual({
      from: '2028-02-01',
      to: '2028-02-29',
    });
    expect(periodRange(periodOf('year', '2026-05-05'))).toEqual({
      from: '2026-01-01',
      to: '2026-12-31',
    });
    expect(periodRange({ kind: 'all' })).toEqual({});
  });

  it('shift crosses year borders; all time does not move', () => {
    expect(shiftPeriod({ kind: 'month', year: 2026, month: 1 }, -1)).toEqual({
      kind: 'month',
      year: 2025,
      month: 12,
    });
    expect(shiftPeriod({ kind: 'month', year: 2026, month: 12 }, 1)).toEqual({
      kind: 'month',
      year: 2027,
      month: 1,
    });
    expect(shiftPeriod({ kind: 'year', year: 2026 }, -1)).toEqual({ kind: 'year', year: 2025 });
    expect(shiftPeriod({ kind: 'all' }, 1)).toEqual({ kind: 'all' });
  });

  it('titles and words', () => {
    expect(periodTitle({ kind: 'month', year: 2026, month: 12 })).toBe('Декабрь 2026');
    expect(periodTitle({ kind: 'year', year: 2026 })).toBe('2026 год');
    expect(periodTitle({ kind: 'all' })).toBe('Всё время');
    const dec = { kind: 'month', year: 2026, month: 12 } as const;
    expect(periodInWords({ kind: 'month', year: 2026, month: 11 }, dec)).toBe('в ноябре');
    expect(
      periodInWords(
        { kind: 'month', year: 2025, month: 12 },
        { kind: 'month', year: 2026, month: 1 },
      ),
    ).toBe('в декабре 2025');
    expect(periodInWords({ kind: 'year', year: 2025 })).toBe('в 2025 году');
  });

  it('address form round-trips; junk is ignored', () => {
    for (const p of [
      { kind: 'month', year: 2026, month: 3 },
      { kind: 'year', year: 2026 },
      { kind: 'all' },
    ] as const) {
      expect(parsePeriodParam(periodParam(p))).toEqual(p);
    }
    expect(periodParam({ kind: 'month', year: 2026, month: 3 })).toBe('2026-03');
    expect(parsePeriodParam('2026-13')).toBeUndefined();
    expect(parsePeriodParam('вчера')).toBeUndefined();
    expect(parsePeriodParam(null)).toBeUndefined();
  });

  it('a period with early-ending data is compared with the same days (FINANCE_MATH §4)', () => {
    const range = (kind: 'month' | 'year', newest?: string, date = newest ?? '2026-12-31') =>
      previousRange(periodOf(kind, date), newest);
    expect(range('month', '2026-12-12')).toEqual({
      from: '2026-11-01',
      to: '2026-11-12',
      sameDays: true,
    });
    expect(range('month', '2026-01-05')).toMatchObject({ from: '2025-12-01', to: '2025-12-05' });
    // a finished month, or one before the newest data: whole against whole
    const november = { from: '2026-11-01', to: '2026-11-30', sameDays: false };
    expect(range('month', '2026-12-31')).toEqual(november);
    expect(range('month', '2027-02-10', '2026-12-15')).toEqual(november);
    expect(range('month', undefined)).toEqual(november);
    // the previous month is shorter
    expect(range('month', '2026-03-30')).toEqual({
      from: '2026-02-01',
      to: '2026-02-28',
      sameDays: false,
    });
    expect(range('year', '2026-12-12')).toEqual({
      from: '2025-01-01',
      to: '2025-12-12',
      sameDays: true,
    });
    expect(range('year', '2028-02-29')).toMatchObject({ to: '2027-02-28' });
    expect(previousRange({ kind: 'all' }, '2026-12-12')).toBeUndefined();
  });

  it('nothing to compare with when the data starts inside the previous period', () => {
    expect(coversStart('2026-11-01', '2026-11-04')).toBe(true);
    expect(coversStart('2026-11-01', '2026-11-05')).toBe(false);
    expect(coversStart('2026-11-01', '2024-01-01')).toBe(true);
    expect(coversStart('2026-11-01', undefined)).toBe(false);
  });

  it('inPeriod', () => {
    expect(inPeriod({ kind: 'month', year: 2026, month: 11 }, '2026-11-30')).toBe(true);
    expect(inPeriod({ kind: 'month', year: 2026, month: 11 }, '2026-12-01')).toBe(false);
    expect(inPeriod({ kind: 'all' }, '1999-01-01')).toBe(true);
  });
});

describe('categoryBreakdown', () => {
  const txs = [
    tx('expense', -1000, 'RUB', '2026-11-10', { category: 'Продукты' }),
    tx('expense', -500, 'RUB', '2026-11-11', { category: 'Продукты' }),
    tx('expense', -153838, 'RUB', '2026-11-26', { category: 'Техника и электроника' }),
    tx('refund', 153838, 'RUB', '2026-11-26', { category: 'Техника и электроника' }),
    tx('expense', -100, 'THB', '2026-11-12', { category: 'Кафе и рестораны' }), // 240 ₽
    tx('fee', -30),
    tx('expense', -70),
    tx('transfer', -5000, 'RUB', '2026-11-12', { category: 'Продукты' }),
    tx('income', 8000, 'RUB', '2026-11-20', { category: 'Зарплата и работа' }),
    tx('expense', -999, 'RUB', '2026-12-02', { category: 'Продукты' }),
  ];

  it('spending: refunds net out in their own category, fees without one are «Комиссии»', () => {
    const { rows, total } = categoryBreakdown(
      txs,
      'spending',
      'RUB',
      book,
      '2026-11-01',
      '2026-11-30',
    );
    expect(rows.map((r) => [r.category, Math.round(r.total), r.count])).toEqual([
      ['Продукты', 1500, 2],
      ['Кафе и рестораны', 240, 1],
      ['Без категории', 70, 1],
      ['Комиссии', 30, 1],
      ['Техника и электроника', 0, 2], // fully refunded: last, share 0
    ]);
    expect(Math.round(total)).toBe(1840);
    expect(rows[0]?.share).toBeCloseTo(1500 / 1840);
    expect(rows[4]?.share).toBe(0);
  });

  it('income side and empty periods', () => {
    expect(categoryBreakdown(txs, 'income', 'RUB', book).rows).toEqual([
      { category: 'Зарплата и работа', total: 8000, count: 1, share: 1 },
    ]);
    expect(categoryBreakdown(txs, 'spending', 'RUB', book, '2020-01-01', '2020-01-31')).toEqual({
      rows: [],
      total: 0,
      unconverted: 0,
    });
  });

  it('operations without a rate are counted but not summed', () => {
    const r = categoryBreakdown(
      [tx('expense', -5, 'EUR', '2026-11-10', { category: 'X' })],
      'spending',
      'RUB',
      book,
    );
    expect(r.unconverted).toBe(1);
    expect(r.rows[0]).toMatchObject({ category: 'X', total: 0, count: 1 });
  });
});
