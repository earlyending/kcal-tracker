import { describe, expect, it } from 'vitest';
import { makeRateBook, valueIn } from './convert';
import { formatAmount, formatMoney, formatSignedAmount } from './money';
import { monthRange, periodTotals } from './summary';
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

  it('month range handles month lengths and leap years', () => {
    expect(monthRange('2026-11-17')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(monthRange('2028-02-03')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthRange('2026-12-31')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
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
    expect(nb(formatSignedAmount(-3, 'THB'))).toBe('-3 ฿');
  });
});
