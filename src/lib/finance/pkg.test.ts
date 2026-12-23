import { describe, expect, it } from 'vitest';
import { claudeInstruction, cleanMyRules } from './claudePrompt';
import {
  localMoment,
  normalizeCurrency,
  parseDateTime,
  parseLooseNumber,
  parsePackage,
} from './pkg';
import type { FinAccount } from './types';

const base = {
  app: 'tracker-finance',
  format: 1,
  accounts: [{ id: 'tb', name: 'Карта', kind: 'card', currency: 'RUB' }],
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
    expect(parseDateTime('2026-11-07T09:05:00Z')).toEqual({
      date: '2026-11-07',
      time: '09:05',
      utc: true,
    });
    // a bank writes its own local time: the offset is not applied
    expect(parseDateTime('2026-11-07T23:30:00.123+07:00')).toEqual({
      date: '2026-11-07',
      time: '23:30',
    });
    expect(parseDateTime('30.11.2026, 22:30')).toEqual({ date: '2026-11-30', time: '22:30' });
    expect(parseDateTime('2026-11-30T25:99')).toBeUndefined();
    expect(parseDateTime('2026-11-30garbage')).toBeUndefined();
    expect(parseDateTime('2026-11-07 9:05')).toEqual({ date: '2026-11-07', time: '09:05' });
    expect(parseDateTime('7.11.2026')).toEqual({ date: '2026-11-07' });
    expect(parseDateTime('2026-02-30')).toBeUndefined();
    expect(parseDateTime('вчера')).toBeUndefined();
  });
});

describe('parsePackage', () => {
  it('reads a normal package and fills defaults', () => {
    const pkg = ok(base);
    expect(pkg.accounts).toEqual([{ id: 'tb', name: 'Карта', kind: 'card', currency: 'RUB' }]);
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
        { account: 'bank-b', date: '2026-10-01', amount: -100, currency: 'thb', kind: 'expense' },
      ],
    });
    expect(pkg.accounts).toEqual([
      { id: 'bank-b', name: 'bank-b', kind: 'other', currency: 'THB' },
    ]);
    expect(pkg.warnings[0]).toContain('bank-b');
  });

  it('UTC moments move to the calendar of the phone, midnight UTC is a date without time', () => {
    const at = new Date('2026-11-30T22:30:00Z');
    const pad = (n: number) => String(n).padStart(2, '0');
    expect(localMoment({ date: '2026-11-30', time: '22:30', utc: true })).toEqual({
      date: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
      time: `${pad(at.getHours())}:${pad(at.getMinutes())}`,
    });
    expect(localMoment({ date: '2026-11-30', time: '00:00', utc: true })).toEqual({
      date: '2026-11-30',
    });
    expect(localMoment({ date: '2026-11-30', time: '22:30' })).toEqual({
      date: '2026-11-30',
      time: '22:30',
    });
  });

  it('operations outside a given period do not stretch it; the order is checked', () => {
    const pkg = ok({
      ...base,
      periods: [{ account: 'tb', from: '2026-11-10', to: '2026-12-12' }],
    });
    expect(pkg.periods).toEqual([{ account: 'tb', from: '2026-11-10', to: '2026-12-12' }]);
    expect(pkg.warnings[0]).toContain('вне указанного периода (7 ноя)');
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

  it('two statements with a gap stay two periods; touching ones become one', () => {
    const period = (from: string, to: string) => ({ account: 'tb', from, to });
    expect(
      ok({
        ...base,
        periods: [
          period('2026-11-01', '2026-11-30'),
          period('2026-01-01', '2026-01-31'),
          period('2026-02-01', '2026-02-28'),
        ],
      }).periods,
    ).toEqual([period('2026-01-01', '2026-02-28'), period('2026-11-01', '2026-11-30')]);
  });

  describe('accounts already on the phone', () => {
    const known: FinAccount[] = [
      { id: 'th', name: 'Тайский счёт', kind: 'bank', currency: 'THB', updatedAt: 1 },
      { id: 'd', name: 'Долг друга', kind: 'debt', currency: 'RUB', updatedAt: 1 },
    ];
    const op = { account: 'th', date: '2026-11-01', amount: -500, kind: 'expense' };
    const parse = (json: object) => {
      const r = parsePackage(JSON.stringify({ app: 'tracker-finance', ...json }), { known });
      if (!r.ok) throw new Error(r.error);
      return r.pkg;
    };

    it('an account only mentioned keeps its name, type and currency', () => {
      const pkg = parse({
        transactions: [op],
        balances: [{ account: 'd', amount: 90000, date: '2026-11-01' }],
      });
      expect(pkg.accounts).toEqual(known.map(({ updatedAt: _u, ...a }) => a));
      expect(pkg.transactions[0]?.currency).toBe('THB');
      expect(pkg.warnings).toHaveLength(1);
      expect(pkg.warnings[0]).toContain('Тайский счёт');
    });

    it('a half-described account keeps the rest; a real change is named', () => {
      expect(parse({ accounts: [{ id: 'th' }], transactions: [op] })).toMatchObject({
        accounts: [{ name: 'Тайский счёт', kind: 'bank', currency: 'THB' }],
        warnings: [],
      });
      const changed = parse({
        accounts: [{ id: 'th', name: 'Новое имя', kind: 'card', currency: 'RUB' }],
        transactions: [op],
      });
      expect(changed.accounts[0]).toMatchObject({ name: 'Новое имя', kind: 'card' });
      expect(changed.warnings.join(' ')).toContain('THB → RUB');
      expect(changed.warnings.join(' ')).toContain('Счёт → Карта');
    });
  });

  it('an operation without any currency is refused, not counted as roubles', () => {
    const op = { account: 'x', date: '2026-11-01', amount: -500, kind: 'expense' };
    expect(error({ transactions: [op] })).toContain('операция № 1 — не указана валюта');
  });

  it('the sign follows the type, every fixed operation is named', () => {
    const op = (amount: number, kind: string, usd?: number) => ({
      account: 'tb',
      date: '2026-11-01',
      amount,
      kind,
      ...(usd === undefined ? {} : { usd }),
    });
    const pkg = ok({
      ...base,
      transactions: [
        op(500, 'expense', 6),
        op(-200, 'refund'),
        op(-1000, 'income'),
        op(50, 'fee'),
        op(700, 'transfer'),
        op(-300, 'expense'),
      ],
    });
    expect(pkg.transactions.map((t) => t.amount)).toEqual([-500, 200, 1000, -50, 700, -300]);
    expect(pkg.transactions[0]?.usd).toBe(-6);
    expect(pkg.warnings).toHaveLength(1);
    expect(pkg.warnings[0]).toContain('№ 1 (трата 1 ноя, 500 → -500 RUB)');
    expect(pkg.warnings[0]).not.toContain('№ 6');
  });

  it('unclear numbers, wrong years and impossible values are not guessed', () => {
    const op = { account: 'tb', date: '2026-11-01', amount: -1, kind: 'expense' };
    const withOp = (patch: object) => ({ ...base, transactions: [{ ...op, ...patch }] });
    expect(error(withOp({ amount: '-1,250' }))).toContain('двумя способами');
    expect(ok(withOp({ amount: '-1.234,56' })).transactions[0]?.amount).toBe(-1234.56);
    expect(error(withOp({ date: '2062-11-01' }))).toContain('проверьте год');
    expect(error(withOp({ date: '0206-11-01' }))).toContain('проверьте год');
    // 0 $ for a real sum is «not known»: the rate is used instead
    expect(ok(withOp({ amount: -1000, usd: 0, rub: 0 })).transactions[0]).not.toHaveProperty('usd');
    expect(ok(withOp({ amount: -1000, usd: -12000, rub: -1000 })).warnings[0]).toContain(
      'не сходится по курсу: операции № 1',
    );
    const twice = ok({ ...base, transactions: [base.transactions[0], base.transactions[0]] });
    expect(twice.warnings[0]).toContain('Один id');
  });

  it('one coin written twice in a wallet is added up; roubles per euro are skipped', () => {
    const balance = (amount: number, asset: string) => ({
      account: 'tb',
      asset,
      amount,
      date: '2026-12-01',
    });
    const pkg = ok({
      ...base,
      balances: [balance(1000, 'USDT'), balance(250, 'USDT'), balance(5, 'ETH'), balance(5, 'ETH')],
      rates: [{ currency: 'EUR', date: '2026-12-01', usd: 95 }],
    });
    expect(pkg.balances.map((b) => [b.asset, b.amount])).toEqual([
      ['USDT', 1250],
      ['ETH', 5],
    ]);
    expect(pkg.rates).toEqual([]);
    expect(pkg.warnings).toHaveLength(2);
  });

  it('the instruction lists the accounts of the phone, the example in it is a valid package', () => {
    const text = claudeInstruction([
      { id: 'my-card', name: 'Моя карта', kind: 'card', currency: 'THB' },
    ]);
    expect(text).toContain('- my-card — Моя карта, kind card (Карта), THB');
    expect(claudeInstruction()).not.toContain('МОИ СЧЕТА В ТРЕКЕРЕ');
    expect(text).not.toContain('МОИ ПРАВИЛА');
    const start = text.indexOf('{');
    const end = text.indexOf('\n}\n') + 2;
    const pkg = ok(text.slice(start, end));
    expect(pkg.accounts).toHaveLength(2);
    expect(pkg.transactions).toHaveLength(1);
    expect(pkg.balances).toHaveLength(2);
    expect(pkg.rates).toHaveLength(3);
    expect(pkg.warnings).toEqual([]);
  });

  it('the instruction ends with the own rules of the phone, tidied up', () => {
    const accounts = [
      { id: 'my-card', name: 'Моя карта', kind: 'card', currency: 'RUB' },
    ] satisfies Parameters<typeof claudeInstruction>[0];
    const rules = '```\r\nТелефон …1234 — брат  \r\n\r\n\r\n\r\nТакси — $& не трата\n```\n';
    const text = claudeInstruction(accounts, rules);
    expect(text.endsWith('\nТелефон …1234 — брат\n\nТакси — $& не трата')).toBe(true);
    expect(text.indexOf('МОИ СЧЕТА В ТРЕКЕРЕ')).toBeLessThan(text.indexOf('МОИ ПРАВИЛА'));
    expect(claudeInstruction(accounts, ' \n ')).toBe(claudeInstruction(accounts));
    expect(claudeInstruction(accounts, '', null)).not.toContain('НАЧАЛО УЧЁТА');
    expect(claudeInstruction(accounts, '', '2026-12-01')).toContain('Считаю деньги с 2026-12-01');
    expect([undefined, 5, null, {}].map(cleanMyRules)).toEqual(['', '', '', '']);
    // tidying twice changes nothing: «is it saved» compares tidied texts
    expect(cleanMyRules(cleanMyRules(rules))).toBe(cleanMyRules(rules));
  });

  it('the public text covers the traps of real statements and names nobody', () => {
    const text = claudeInstruction();
    for (const word of ['-raw', 'UTC', 'прибавь 3 часа', 'курса ЦБ', 'банкомат', 'мост', 'пыль']) {
      expect(text.toLowerCase()).toContain(word.toLowerCase());
    }
    // no phones, contracts, cards or wallet addresses: only invented endings like …1234
    expect(text).not.toMatch(/\d{7,}(?!-)/);
    expect(text.match(/…\d{4}/g)).toEqual(['…1234', '…1234', '…5678', '…9012']);
  });
});
