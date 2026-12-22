import { describe, expect, it } from 'vitest';
import { currentBalances } from './balances';
import type { FinBalance } from './types';

const b = (importId: string, asset: string, amount: number, date: string, account = 'w') =>
  ({ id: `${account}|${asset}|${date}`, account, asset, amount, date, importId }) as FinBalance;
const amounts = (list: FinBalance[], importedAt?: Map<string, number>) =>
  currentBalances(list, importedAt)
    .get('w')
    ?.map((x) => [x.asset, x.amount]);

describe('currentBalances (FINANCE_MATH §5)', () => {
  it('a sold coin is gone although it was never written as 0', () => {
    expect(
      amounts([
        b('1', 'ETH', 2, '2026-12-01'),
        b('1', 'USDT', 1000, '2026-12-01'),
        b('2', 'USDT', 1250, '2027-01-01'),
      ]),
    ).toEqual([['USDT', 1250]]);
  });

  it('an older package loaded later does not win; zeros are not shown', () => {
    const list = [
      b('new', 'BTC', 0.5, '2026-12-10'),
      b('new', 'ETH', 0, '2026-12-10'),
      b('old', 'BTC', 0.1, '2026-06-10'),
    ];
    expect(
      amounts(
        list,
        new Map([
          ['new', 1],
          ['old', 2],
        ]),
      ),
    ).toEqual([['BTC', 0.5]]);
  });

  it('assets of one package may have different dates; the same day → the later import', () => {
    expect(amounts([b('1', 'RUB', 5, '2026-12-01'), b('1', 'USD', 7, '2026-12-12')])).toEqual([
      ['RUB', 5],
      ['USD', 7],
    ]);
    const tie = [b('1', 'RUB', 5, '2026-12-01'), b('2', 'USD', 7, '2026-12-01')];
    expect(
      amounts(
        tie,
        new Map([
          ['1', 10],
          ['2', 20],
        ]),
      ),
    ).toEqual([['USD', 7]]);
  });

  it('accounts are independent; nothing saved → empty', () => {
    const r = currentBalances([
      b('1', 'RUB', 5, '2026-12-01'),
      b('2', 'THB', 9, '2027-01-01', 'other'),
    ]);
    expect([...r.keys()].sort()).toEqual(['other', 'w']);
    expect(currentBalances([]).size).toBe(0);
  });
});
