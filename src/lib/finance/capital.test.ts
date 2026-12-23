import { describe, expect, it } from 'vitest';
import {
  assetGroup,
  byAsset,
  capitalHistory,
  capitalOf,
  holdingsOn,
  monthChange,
  convertPlan,
  monthsOfLife,
  readSpendPlan,
} from './capital';
import { makeRateBook } from './convert';
import { formatLifetime } from './money';
import type { FinAccount, FinBalance } from './types';

const acc = (id: string, kind: FinAccount['kind'], currency = 'RUB'): FinAccount => ({
  id,
  name: id,
  kind,
  currency,
  updatedAt: 1,
});
const accounts = [
  acc('card', 'card'),
  acc('w', 'wallet', 'BTC'),
  acc('debt', 'debt'),
  acc('cc', 'credit'),
];
const bal = (
  account: string,
  asset: string,
  amount: number,
  date: string,
  extra = {},
): FinBalance => ({
  id: `${account}|${asset}|${date}`,
  account,
  asset,
  amount,
  date,
  importId: 'i1',
  ...extra,
});
const imports = new Map([
  ['i1', 1],
  ['i2', 2],
]);
const rates = [
  { currency: 'RUB', date: '2026-12-01', usd: 0.0125 },
  { currency: 'BTC', date: '2026-12-01', usd: 40000 },
  { currency: 'BTC', date: '2026-12-20', usd: 50000, source: 'online' as const },
];
const book = makeRateBook(rates, 'online');
const balances = [
  bal('card', 'RUB', 200000, '2026-12-01'),
  bal('cc', 'RUB', -40000, '2026-12-01'),
  bal('w', 'BTC', 0.1, '2026-12-01'),
  bal('w', 'USDT', 1000, '2026-12-01'),
  bal('debt', 'RUB', 80000, '2026-12-01'),
];
const on = (date: string, list = balances, view: 'RUB' | 'USD' = 'RUB', b = book) =>
  holdingsOn(date, accounts, list, imports, b, view);

describe('capital (FINANCE_MATH §9)', () => {
  it('banks minus the credit card, coins at the price of the day, debts only when switched on', () => {
    // 200 000 − 40 000 + 0,1 × 50 000 × 80 + 1 000 × 80
    expect(capitalOf(on('2026-12-23'), false)).toEqual({
      total: 640000,
      calm: 240000,
      crypto: 400000,
      debts: 80000,
      unknown: [],
    });
    expect(capitalOf(on('2026-12-23'), true).total).toBe(720000);
    expect(capitalOf(on('2026-12-23', balances, 'USD'), false).total).toBe(8000);
    expect(capitalOf(on('2026-12-05'), false).total).toBe(560000);
  });

  it('no rate: the value from the package is used; nothing at all → named, not counted as 0', () => {
    const list = [bal('w', 'ABC', 10, '2026-12-01', { usd: 50 }), bal('w', 'XYZ', 5, '2026-12-01')];
    const h = on('2026-12-23', list);
    expect(h.find((x) => x.asset === 'ABC')?.value).toBe(4000);
    expect(capitalOf(h, false)).toMatchObject({ total: 4000, unknown: ['XYZ'] });
    // the package's value is newer than the saved rate
    const newer = [bal('w', 'BTC', 1, '2026-12-22', { usd: 60000 })];
    expect(on('2026-12-23', newer, 'USD')[0]?.value).toBe(60000);
  });

  it('the internet price wins today, the package price wins for operations of that day', () => {
    const same = [
      { currency: 'BTC', date: '2026-12-20', usd: 1, source: 'package' as const },
      { currency: 'BTC', date: '2026-12-20', usd: 2, source: 'online' as const },
    ];
    for (const list of [same, [...same].reverse()]) {
      expect(makeRateBook(list).usdPer('BTC', '2026-12-20')).toBe(1);
      expect(makeRateBook(list, 'online').usdPer('BTC', '2026-12-21')).toBe(2);
    }
  });

  it('assets of all accounts together', () => {
    const rows = byAsset(on('2026-12-23'), false);
    expect(rows.map((r) => [r.asset, r.amount, r.value])).toEqual([
      ['BTC', 0.1, 400000],
      ['RUB', 160000, 160000],
      ['USDT', 1000, 80000],
    ]);
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1);
  });

  it('history: every day with news, only while all accounts are known', () => {
    const list = [
      bal('card', 'RUB', 100000, '2026-11-20'),
      ...balances,
      bal('card', 'RUB', 300000, '2026-12-22', { importId: 'i2' }),
    ];
    const points = capitalHistory(
      '2026-12-23',
      accounts,
      list,
      imports,
      book,
      ['2026-12-20'],
      'RUB',
      false,
    );
    expect(points).toEqual([
      { date: '2026-12-01', value: 560000 },
      { date: '2026-12-20', value: 640000 },
      { date: '2026-12-22', value: 740000 },
      { date: '2026-12-23', value: 740000 },
    ]);
    expect(monthChange(points)).toEqual({ from: points[0], delta: 180000 });
    expect(monthChange(points.slice(1))).toBeUndefined();
    expect(capitalHistory('2026-12-23', accounts, [], imports, book, [], 'RUB', false)).toEqual([]);
  });

  it('the planned month: junk is not a plan, another currency needs a rate', () => {
    const plan = { amount: 100000, currency: 'RUB' } as const;
    expect(readSpendPlan({ ...plan, extra: 1 })).toEqual(plan);
    for (const junk of [null, undefined, 5, {}, { ...plan, amount: 0 }, { ...plan, amount: '5' }])
      expect(readSpendPlan(junk)).toBeNull();
    expect(readSpendPlan({ amount: NaN, currency: 'RUB' })).toBeNull();
    expect(readSpendPlan({ amount: 5, currency: 'BTC' })).toBeNull();
    expect(convertPlan(plan, 'RUB', undefined)).toBe(100000);
    expect(convertPlan(plan, 'USD', 0.0125)).toBe(1250);
    expect(convertPlan({ amount: 1250, currency: 'USD' }, 'RUB', 0.0125)).toBe(100000);
    expect(convertPlan(plan, 'USD', undefined)).toBeUndefined();
    expect(convertPlan(plan, 'USD', 0)).toBeUndefined();
  });

  it('how long it lasts', () => {
    expect(monthsOfLife(100, 40)).toBe(2.5);
    expect(monthsOfLife(-5, 40)).toBe(0);
    expect(monthsOfLife(100, 0)).toBeUndefined();
    expect(formatLifetime(7.99999999)).toBe('8 месяцев');
    expect([0, 0.5, 1, 5.9, 12, 28, 60, 700].map(formatLifetime)).toEqual([
      'нисколько',
      'меньше месяца',
      '1 месяц',
      '5,9 месяца',
      '1 год',
      '2 года 4 мес',
      '5 лет',
      'больше 50 лет',
    ]);
  });

  it('groups', () => {
    expect(['RUB', 'USD', 'EUR', 'USDT', 'BTC'].map(assetGroup)).toEqual([
      'fiat',
      'fiat',
      'fiat',
      'stable',
      'crypto',
    ]);
  });
});
