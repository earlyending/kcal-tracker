import { describe, expect, it } from 'vitest';
import { CLAUDE_INSTRUCTION } from './claudePrompt';
import { normalizeCurrency, parseDateTime, parseLooseNumber, parsePackage } from './pkg';

const base = {
  app: 'tracker-finance',
  format: 1,
  accounts: [{ id: 'tb', name: 'T-Bank', kind: 'card', currency: 'RUB' }],
  transactions: [
    {
      id: 1,
      account: 'tb',
      date: '2026-11-07',
      amount: -1250.5,
      kind: 'expense',
      category: 'Продукты',
    },
  ],
};

function ok(json: unknown) {
  const r = parsePackage(typeof json === 'string' ? json : JSON.stringify(json));
  if (!r.ok) throw new Error(r.error);
  return r.pkg;
}

function error(json: unknown): string {
  const r = parsePackage(typeof json === 'string' ? json : JSON.stringify(json));
  if (r.ok) throw new Error('expected an error');
  return r.error;
}

describe('primitives', () => {
  it('reads numbers written by people and banks', () => {
    expect(parseLooseNumber('1 234,56')).toBe(1234.56);
    expect(parseLooseNumber('-1,234.56')).toBe(-1234.56);
    expect(parseLooseNumber('−500')).toBe(-500);
    expect(parseLooseNumber('1\u00a0000')).toBe(1000);
    expect(parseLooseNumber('0,00012')).toBe(0.00012);
    expect(parseLooseNumber('1e-8')).toBe(1e-8);
    expect(parseLooseNumber(0)).toBe(0);
    expect(parseLooseNumber('')).toBeUndefined();
    expect(parseLooseNumber('abc')).toBeUndefined();
    expect(parseLooseNumber('12 руб')).toBeUndefined();
    expect(parseLooseNumber(Number.NaN)).toBeUndefined();
    expect(parseLooseNumber(null)).toBeUndefined();
  });

  it('normalizes currencies', () => {
    expect(normalizeCurrency('rub')).toBe('RUB');
    expect(normalizeCurrency('₽')).toBe('RUB');
    expect(normalizeCurrency('RUR')).toBe('RUB');
    expect(normalizeCurrency(' usdt ')).toBe('USDT');
    expect(normalizeCurrency('฿')).toBe('THB');
    expect(normalizeCurrency('доллар')).toBeUndefined();
  });

  it('reads dates with and without time, rejects impossible ones', () => {
    expect(parseDateTime('2026-11-07')).toEqual({ date: '2026-11-07' });
    expect(parseDateTime('2026-11-07T09:05:00Z')).toEqual({ date: '2026-11-07', time: '09:05' });
    expect(parseDateTime('2026-11-07 9:05')).toEqual({ date: '2026-11-07', time: '09:05' });
    expect(parseDateTime('7.11.2026')).toEqual({ date: '2026-11-07' });
    expect(parseDateTime('2026-02-30')).toBeUndefined();
    expect(parseDateTime('вчера')).toBeUndefined();
  });
});

describe('parsePackage', () => {
  it('reads a normal package and fills defaults', () => {
    const pkg = ok(base);
    expect(pkg.accounts).toEqual([{ id: 'tb', name: 'T-Bank', kind: 'card', currency: 'RUB' }]);
    expect(pkg.transactions).toEqual([
      {
        account: 'tb',
        date: '2026-11-07',
        amount: -1250.5,
        currency: 'RUB', // from the account
        kind: 'expense',
        category: 'Продукты',
        ref: '1',
      },
    ]);
    // no period given: the span of the account's operations
    expect(pkg.periods).toEqual([{ account: 'tb', from: '2026-11-07', to: '2026-11-07' }]);
    expect(pkg.warnings).toEqual([]);
  });

  it('accepts text around the JSON, ```json fences, nulls and numbers as text', () => {
    const text = `Вот файл:\n\`\`\`json\n${JSON.stringify({
      ...base,
      transactions: [
        {
          account: 'tb',
          date: '2026-11-07',
          amount: '-1 250,50',
          kind: 'Трата',
          category: null,
          usd: '15,2',
          note: '',
        },
      ],
    })}\n\`\`\``;
    const tx = ok(text).transactions[0];
    expect(tx?.amount).toBe(-1250.5);
    expect(tx?.kind).toBe('expense');
    expect(tx?.category).toBeUndefined();
    expect(tx?.note).toBeUndefined();
    expect(tx?.usd).toBe(-15.2); // sign follows the amount
  });

  it('maps kind synonyms and rejects unknown kinds with the operation number', () => {
    const kinds = ['gas', 'spam', 'swap', 'приход', 'own_transfer', 'refund'];
    const pkg = ok({
      ...base,
      transactions: kinds.map((kind) => ({ account: 'tb', date: '2026-11-07', amount: 1, kind })),
    });
    expect(pkg.transactions.map((t) => t.kind)).toEqual([
      'fee',
      'ignore',
      'exchange',
      'income',
      'transfer',
      'refund',
    ]);
    const msg = error({
      ...base,
      transactions: [
        base.transactions[0],
        { account: 'tb', date: '2026-11-07', amount: 1, kind: 'покупка' },
      ],
    });
    expect(msg).toContain('операция № 2');
    expect(msg).toContain('покупка');
  });

  it('explains broken fields', () => {
    expect(
      error({
        ...base,
        transactions: [{ account: 'tb', date: '2026-13-01', amount: 1, kind: 'income' }],
      }),
    ).toContain('поле «date»');
    expect(
      error({
        ...base,
        transactions: [{ account: 'tb', date: '2026-11-01', amount: 'много', kind: 'income' }],
      }),
    ).toContain('«много» — не число');
    expect(error({ ...base, rates: [{ currency: 'THB', date: '2026-11-01', usd: 0 }] })).toContain(
      'курс',
    );
  });

  it('refuses things that are not a package', () => {
    expect(error('')).toContain('Пусто');
    expect(error('привет')).toContain('не JSON');
    expect(error('[1,2]')).toContain('не JSON');
    expect(error({ app: 'kcal-tracker', format: 5 })).toContain('резервная копия');
    expect(error({ app: 'other' })).toContain('не пакет');
    expect(error({ ...base, format: 2 })).toContain('новой версии');
    expect(error({ app: 'tracker-finance', accounts: [] })).toContain('нет ни операций');
  });

  it('creates accounts that are only mentioned, with a warning', () => {
    const pkg = ok({
      transactions: [
        { account: 'scb', date: '2026-10-01', amount: -100, currency: 'thb', kind: 'expense' },
      ],
    });
    expect(pkg.accounts).toEqual([{ id: 'scb', name: 'scb', kind: 'other', currency: 'THB' }]);
    expect(pkg.warnings[0]).toContain('scb');
  });

  it('widens a given period to its operations and checks its order', () => {
    const pkg = ok({
      ...base,
      periods: [{ account: 'tb', from: '2026-11-10', to: '2026-12-12' }],
    });
    expect(pkg.periods).toEqual([{ account: 'tb', from: '2026-11-07', to: '2026-12-12' }]);
    expect(pkg.warnings.some((w) => w.includes('период расширен'))).toBe(true);
    expect(
      error({ ...base, periods: [{ account: 'tb', from: '2026-12-12', to: '2026-11-01' }] }),
    ).toContain('начинается позже');
  });

  it('turns around rates written as «roubles per dollar», skips USD itself', () => {
    const pkg = ok({
      ...base,
      rates: [
        { currency: 'RUB', date: '2026-12-12', usd: 80 },
        { currency: 'THB', date: '2026-12-12', usd: 0.03 },
        { currency: 'BTC', date: '2026-12-12', usd: 45933 },
        { currency: 'USD', date: '2026-12-12', usd: 1 },
      ],
    });
    expect(pkg.rates).toEqual([
      { currency: 'RUB', date: '2026-12-12', usd: 1 / 80 },
      { currency: 'THB', date: '2026-12-12', usd: 0.03 },
      { currency: 'BTC', date: '2026-12-12', usd: 45933 },
    ]);
    expect(pkg.warnings[0]).toContain('наоборот');
  });

  it('reads balances, asset defaults to the account currency', () => {
    const pkg = ok({
      ...base,
      balances: [
        { account: 'tb', amount: '15 300', date: '2026-12-12' },
        { account: 'tb', asset: 'USDT', amount: 0, date: '2026-12-12' },
      ],
    });
    expect(pkg.balances).toEqual([
      { account: 'tb', asset: 'RUB', amount: 15300, date: '2026-12-12' },
      { account: 'tb', asset: 'USDT', amount: 0, date: '2026-12-12' },
    ]);
  });

  it('the example in the Claude instruction is itself a valid package', () => {
    const start = CLAUDE_INSTRUCTION.indexOf('{');
    const end = CLAUDE_INSTRUCTION.indexOf('\n}\n') + 2;
    const pkg = ok(CLAUDE_INSTRUCTION.slice(start, end));
    expect(pkg.accounts).toHaveLength(2);
    expect(pkg.transactions).toHaveLength(1);
    expect(pkg.balances).toHaveLength(2);
    expect(pkg.rates).toHaveLength(3);
    expect(pkg.warnings).toEqual([]);
  });
});
