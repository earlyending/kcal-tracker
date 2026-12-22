import { describe, expect, it } from 'vitest';
import { addMonths, findRecurring, recipientKey } from './recurring';
import type { FinTx } from './types';

let n = 0;
const pay = (
  counterparty: string,
  date: string,
  amount: number,
  category = 'Подписки',
  extra: Partial<FinTx> = {},
): FinTx => ({
  id: `t${n++}`,
  account: 'a',
  date,
  amount: -amount,
  currency: 'RUB',
  kind: 'expense',
  category,
  counterparty,
  importId: 'i',
  ...extra,
});
const monthly = (name: string, months: string[], amount: number, category?: string) =>
  months.map((m) => pay(name, `${m}-05`, amount, category));
const AUTUMN = ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const TODAY = '2026-12-23';
const names = (txs: FinTx[]) => findRecurring(txs, TODAY).map((r) => r.name);

describe('findRecurring (FINANCE_MATH §8)', () => {
  it('finds a monthly payment, its next date and a new price', () => {
    const txs = [
      ...monthly('Кино', AUTUMN.slice(0, 4), 299),
      pay('КИНО 12345', '2026-12-06', 399),
      pay('Кафе', '2026-12-20', 500, 'Кафе и рестораны'),
    ];
    const [r, ...rest] = findRecurring(txs, TODAY);
    expect(rest).toEqual([]);
    expect(r).toMatchObject({ months: 1, next: '2027-01-06', previousAmount: -299, active: true });
    expect(r?.payments).toHaveLength(5);
    const later = [1, 2, 3].map((m) => pay('Кино', `2027-0${m}-06`, 399));
    expect(findRecurring([...txs, ...later.slice(0, 2)], TODAY)[0]?.previousAmount).toBe(-299);
    expect(findRecurring([...txs, ...later], TODAY)[0]?.previousAmount).toBeUndefined();
  });

  it('two payments are enough for a subscription, not for an ordinary shop', () => {
    expect(names(monthly('Музыка', ['2026-11', '2026-12'], 199))).toEqual(['Музыка']);
    expect(names(monthly('Аптека', ['2026-11', '2026-12'], 199, 'Здоровье и оптика'))).toEqual([]);
    expect(names(monthly('Зал', AUTUMN, 2500, 'Спорт'))).toEqual(['Зал']);
  });

  it('a shop visited all the time is not regular, even with equal sums', () => {
    const txs = Array.from({ length: 120 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 7, 20 + i)).toISOString().slice(0, 10);
      return pay('Кофейня', d, 300, 'Кафе и рестораны');
    });
    expect(names(txs)).toEqual([]);
  });

  it('several subscriptions of one shop stay apart', () => {
    const txs = [
      ...monthly('Магазин приложений', AUTUMN, 99),
      ...monthly('Магазин приложений', AUTUMN, 599),
    ];
    const r = findRecurring(txs, TODAY);
    expect(r.map((x) => [x.last.amount, x.payments.length])).toEqual(
      expect.arrayContaining([
        [-99, 5],
        [-599, 5],
      ]),
    );
    expect(r).toHaveLength(2);
  });

  it('bills change every month; quarterly and yearly payments', () => {
    const bills = [4100, 5200, 6900, 7400].map((a, i) =>
      pay('ЖКХ', `2026-${String(i + 9).padStart(2, '0')}-12`, a, 'Жильё'),
    );
    expect(findRecurring(bills, TODAY)).toMatchObject([{ months: 1, active: true }]);
    expect(
      findRecurring([pay('Домен', '2025-12-01', 900), pay('Домен', '2026-12-02', 990)], TODAY),
    ).toMatchObject([{ months: 12, next: '2027-12-02', previousAmount: -900 }]);
    expect(
      findRecurring([pay('Облако', '2026-09-10', 600), pay('Облако', '2026-12-10', 600)], TODAY),
    ).toMatchObject([{ months: 3 }]);
  });

  it('a stopped payment is marked, then forgotten', () => {
    const old = monthly('Кино', ['2026-08', '2026-09', '2026-10'], 299);
    const other = pay('Кафе', '2026-12-20', 1, 'Кафе и рестораны');
    expect(findRecurring([...old, other], TODAY)).toMatchObject([{ active: false }]);
    // no newer operations on that card yet: nothing says that it stopped
    expect(
      findRecurring([...old, { ...other, account: 'b', date: '2026-11-20' }], TODAY),
    ).toMatchObject([{ active: true, next: '2027-01-05' }]);
    expect(
      findRecurring([...old, pay('Кафе', '2027-04-20', 1, 'Кафе и рестораны')], '2027-04-21'),
    ).toEqual([]);
  });

  it('income, transfers and operations without a recipient are left out', () => {
    const base = monthly('Х', AUTUMN, 100);
    expect(names(base.map((t) => ({ ...t, kind: 'transfer' })))).toEqual([]);
    expect(names(base.map((t) => ({ ...t, amount: 100, kind: 'income' })))).toEqual([]);
    expect(names(base.map(({ counterparty: _c, ...t }) => t))).toEqual([]);
    expect(findRecurring([], TODAY)).toEqual([]);
  });

  it('years of daily purchases at one place are checked quickly', () => {
    const txs = Array.from({ length: 3000 }, (_, i) => {
      const d = new Date(Date.UTC(2024, 0, 1 + Math.floor(i / 3))).toISOString().slice(0, 10);
      return pay('Супермаркет', d, 300 + (i % 40), 'Продукты');
    });
    const start = performance.now();
    expect(findRecurring(txs, TODAY)).toEqual([]);
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it('helpers', () => {
    expect(recipientKey('Яндекс*Плюс 1234')).toBe('яндекс плюс');
    expect(recipientKey('1234')).toBe('1234');
    expect(recipientKey('Магазин №1 1234')).toBe('магазин 1');
    // the number is the name: these are different people
    const people = [
      'Телефон …1234',
      'Телефон …5678',
      'Телефон ...9012',
      'Договор 555001',
      'Договор 555002',
      'Перевод 79000000001',
      'Перевод 79000000002',
      '+7 900 000-00-01',
      '+7 900 000-00-02',
    ];
    expect(new Set(people.map(recipientKey)).size).toBe(people.length);
    expect(recipientKey('ТЕЛЕФОН … 1234')).toBe(recipientKey('Телефон …1234'));
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
    expect(addMonths('2026-12-05', 1)).toBe('2027-01-05');
  });
});
