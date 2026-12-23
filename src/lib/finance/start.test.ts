import { describe, expect, it } from 'vitest';
import { DEFAULT_START, readStart, sinceStart } from './start';
import type { FinAccount, FinBalance, FinTx } from './types';

const acc = (id: string): FinAccount => ({
  id,
  name: id,
  kind: 'bank',
  currency: 'RUB',
  updatedAt: 1,
});
let n = 0;
const tx = (account: string, date: string): FinTx => ({
  id: `t${n++}`,
  account,
  date,
  amount: -1,
  currency: 'RUB',
  kind: 'expense',
  importId: 'i',
});
const bal = (account: string, date: string): FinBalance => ({
  id: `${account}|${date}`,
  account,
  asset: 'RUB',
  amount: 5,
  date,
  importId: 'i',
});

describe('start of the money history (FINANCE_MATH §12)', () => {
  const accounts = ['card', 'abroad', 'debt', 'still', 'new'].map(acc);
  const txs = [
    tx('card', '2026-10-31'),
    tx('card', '2026-11-02'),
    tx('card', '2026-11-03'),
    tx('abroad', '2026-10-05'),
    tx('still', '2026-09-01'),
    tx('still', '2026-11-20'),
  ];
  const balances = [
    bal('card', '2026-12-12'),
    bal('abroad', '2026-10-09'),
    bal('debt', '2026-12-12'),
    bal('still', '2026-10-01'),
  ];

  it('older operations and accounts are hidden, the first day itself counts', () => {
    const v = sinceStart(accounts, txs, balances, { from: '2026-11-03', hidden: [] });
    expect(v.txs.map((t) => t.date)).toEqual(['2026-11-03', '2026-11-20']);
    expect(v.hiddenTxs).toBe(4);
    // a debt without operations stays; so does an account without any data yet
    expect(v.accounts.map((a) => a.id)).toEqual(['card', 'debt', 'still', 'new']);
    expect([...v.outdated]).toEqual(['abroad']);
    // the only known balance of a living account is not lost, even if it is old
    expect(v.balances.map((b) => b.account)).toEqual(['card', 'debt', 'still']);
  });

  it('an account can be switched off by hand; no date: everything is shown', () => {
    const v = sinceStart(accounts, txs, balances, { from: null, hidden: ['card'] });
    expect(v.txs).toHaveLength(3);
    expect(v.hiddenTxs).toBe(3);
    expect(v.accounts.map((a) => a.id)).not.toContain('card');
    expect(v.balances.map((b) => b.account)).toEqual(['abroad', 'debt', 'still']);
    const all = sinceStart(accounts, txs, balances, { from: null, hidden: [] });
    expect([all.txs.length, all.accounts.length, all.balances.length]).toEqual([6, 5, 4]);
    expect([all.hiddenTxs, all.outdated.size]).toEqual([0, 0]);
  });

  it('the stored choice: nothing or junk is the default date, null is «everything»', () => {
    const standard = { from: DEFAULT_START, hidden: [] };
    for (const junk of [undefined, null, 5, {}, { from: '0002-01-01' }, { from: 'x', hidden: 1 }])
      expect(readStart(junk)).toEqual(standard);
    expect(readStart({ from: null, hidden: ['a', 5] })).toEqual({ from: null, hidden: ['a'] });
    expect(readStart({ from: '2026-12-01' })).toEqual({ from: '2026-12-01', hidden: [] });
  });
});
