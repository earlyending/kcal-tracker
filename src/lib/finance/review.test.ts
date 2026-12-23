import { describe, expect, it } from 'vitest';
import { LIFE_MONTHS, each, lateCard, life, lifeBook, lifeInput, op } from '../../test/moneyLife';
import { topSpending } from './months';
import {
  exchangeCost,
  paymentsAhead,
  returnedIds,
  reviewMonth,
  splitChange,
  usualOf,
  verdict,
  type Cell,
  type Review,
  type ReviewInput,
} from './review';
import { sinceStart } from './start';
import type { FinTx } from './types';

const run = (txs: FinTx[], more: Partial<ReviewInput> = {}) => reviewMonth(lifeInput(txs, more));
function must(review: Review | undefined): Review {
  if (!review) throw new Error('nothing to review');
  return review;
}
const rowOf = (r: Review, category: string) => r.rows.find((x) => x.category === category);
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

describe('the main example (FINANCE_MATH §13)', () => {
  const r = must(run(life()));

  it('compares the same days of three full months', () => {
    expect(r.scope).toMatchObject({
      base: ['2026-09', '2026-10', '2026-11'],
      day: 22,
      full: false,
      skipped: [],
      missing: [],
    });
  });

  it('puts every rouble in one bucket', () => {
    expect(r.spent).toBe(87188);
    expect(r.parts).toEqual({
      fixed: 33488,
      ordinary: 40350,
      big: 17900,
      fees: 150,
      returned: -4700,
    });
    expect(r.usualOrdinary).toBe(32930);
    expect(r.bigs.map((b) => b.value)).toEqual([12900, 5000]);
  });

  it('judges the categories', () => {
    expect(
      r.rows.map((x) => [x.category, x.sum, x.count, x.usual, x.kind, x.wide ?? false]),
    ).toEqual([
      ['Продукты', 14900, 10, 14900, 'normal', false],
      ['Доставка еды', 11400, 12, 3600, 'many', false],
      ['Кафе и рестораны', 4600, 11, 6780, 'normal', true],
      ['Подарки', 3900, 1, 0, 'new', false],
      ['Такси', 2850, 6, 2850, 'normal', false],
      ['Переводы людям', 2000, 1, 0, 'new', false],
      ['Прочие покупки', 700, 1, 0, 'normal', false],
      ['Спорт', 0, 0, 4800, 'few', false],
    ]);
    expect(rowOf(r, 'Доставка еды')?.split).toEqual({
      byCount: 7400,
      byPrice: 400,
      mostly: 'count',
    });
    expect(rowOf(r, 'Кафе и рестораны')?.split?.mostly).toBe('both');
  });

  it('counts what could be left unspent from the dearest own month', () => {
    expect(r.saving).toEqual({
      ok: true,
      total: 7800,
      from: [{ category: 'Доставка еды', sum: 7800 }],
    });
  });

  it('finds small frequent purchases', () => {
    expect(r.small.map((s) => [s.kind, s.sample.counterparty, s.count, s.sum, s.usual])).toEqual([
      ['recipient', 'Яндекс Такси', 6, 2850, { sum: 2850, count: 6 }],
      ['recipient', 'Кофейня «Угол»', 10, 2600, { sum: 780, count: 3 }],
    ]);
  });

  it('knows the regular payments, the fees and the exchange', () => {
    expect(r.regular).toMatchObject({
      homePerMonth: 32690,
      otherPerMonth: 3298,
      unconverted: 0,
      ask: [],
    });
    expect(r.regular.dearer).toHaveLength(1);
    expect(r.regular.dearer[0]).toMatchObject({ name: 'Кино Плюс', to: 499 });
    expect(r.regular.dearer[0]?.from).toBeCloseTo(399);
    expect(r.regular.dearer[0]?.perYear).toBeCloseTo(1200);
    expect(r.exchange).toEqual({
      turnover: 80000,
      loss: 1100,
      pairs: 1,
      alone: 0,
      worthSaying: true,
    });
  });

  it('tells what is free per day after the payments ahead', () => {
    expect(r.free).toMatchObject({ left: 22812, ahead: 2500, daysLeft: 9, short: 0 });
    expect(r.free?.perDay).toBeCloseTo((110000 - 87188 - 2500) / 9);
    const tight = must(run(life(), { budgets: { currency: 'RUB', limits: { '*': 89000 } } }));
    expect(tight.free).toMatchObject({ perDay: 0, short: 688 });
    expect(
      must(run(life(), { budgets: { currency: 'RUB', limits: { Такси: 5000 } } })).free,
    ).toBeUndefined();
  });

  it('says the same in dollars', () => {
    const usd = must(run(life(), { view: 'USD' }));
    expect(usd.rows.map((x) => [x.category, x.kind])).toEqual(
      r.rows.map((x) => [x.category, x.kind]),
    );
    expect(usd.saving).toMatchObject({ ok: true, total: 97 });
  });

  it('leaves out a regular payment that the owner hid', () => {
    const school = r.regular.list.find((x) => x.name === 'Школа языков');
    const hidden = must(run(life(), { hiddenRecurring: [school?.key ?? ''] }));
    expect(hidden.regular.list).toHaveLength(r.regular.list.length - 1);
    expect(hidden.free?.ahead).toBe(0);
  });
});

describe('few, broken and strange data', () => {
  /** «база; по число; потрачено; много; мало; разовые; можно было» as in the table of §13 */
  const say = (r: Review | undefined) =>
    r
      ? [
          r.scope.base.map((m) => m.slice(5)).join(',') || 'нет',
          r.scope.day,
          Math.round(r.spent),
          r.rows
            .filter((x) => x.kind === 'many')
            .map((x) => x.category)
            .join(',') || '—',
          r.rows
            .filter((x) => x.kind === 'few')
            .map((x) => x.category)
            .join(',') || '—',
          r.bigs.map((b) => b.value).join(',') || '—',
          r.saving.ok ? r.saving.total : r.saving.why,
        ].join('; ')
      : 'пусто';
  const without = (from: string, to: string) => life().filter((t) => t.date < from || t.date > to);
  const D = 'Доставка еды';

  it.each<[string, FinTx[], string, Partial<ReviewInput>?]>([
    ['no operations', [], 'пусто'],
    ['a month without operations', life(), 'пусто', { month: '2027-01' }],
    ['no earlier months', life(['2026-12']), 'нет; 22; 87188; —; —; 12900,5000; months'],
    [
      'two full months',
      life(LIFE_MONTHS.slice(1)),
      `10,11; 22; 87188; ${D}; Спорт; 12900,5000; 7800`,
    ],
    [
      'before the 10th',
      life(LIFE_MONTHS, 8).filter((t) => t.date <= '2026-12-08'),
      '09,10,11; 8; 51870; —; —; 12900; early',
    ],
    [
      'a gap in October',
      without('2026-10-08', '2026-10-24'),
      `09,11; 22; 87188; ${D}; Спорт; 12900,5000; 7800`,
    ],
    [
      'a gap in December',
      without('2026-12-05', '2026-12-16'),
      '09,10,11; 22; 48850; —; —; —; little',
    ],
    ['the main card is behind', lateCard(), `09,10,11; 12; 65189; ${D}; Спорт; 12900,5000; 4800`],
    [
      'a huge one-off purchase',
      [...life(), op('2026-12-15', -900000, 'Прочие покупки', 'Автосалон')],
      `09,10,11; 22; 987188; ${D}; Спорт; 900000,12900,5000; 7800`,
    ],
    [
      'a refund larger than the purchases',
      [...life(), op('2026-12-09', 30000, D, 'Старый заказ', { kind: 'refund' })],
      '09,10,11; 22; 57188; —; Спорт; 12900,5000; little',
    ],
    [
      'another currency without a rate',
      [...life(), op('2026-12-09', -500, D, 'Grab', { currency: 'THB' })],
      '09,10,11; 22; 87188; —; Спорт; 12900,5000; rate',
    ],
    [
      'the same in an earlier month',
      [...life(), op('2026-10-09', -500, D, 'Grab', { currency: 'THB' })],
      '09,10,11; 22; 87188; —; Спорт; 12900,5000; rate',
    ],
    [
      'half of it is unknown',
      [...life(), ...each('2026-12', [2, 5, 9, 12, 16, 20], [4000], 'Прочие покупки', 'Лавка')],
      `09,10,11; 22; 111188; ${D}; Спорт; 12900,5000; unknown`,
    ],
    [
      'a finished month',
      life().filter((t) => t.date <= '2026-12-02'),
      '09,10; 30; 81728; —; —; —; little',
      { month: '2026-11' },
    ],
  ])('%s', (_, txs, expected, more) => {
    const r = run(txs, more);
    expect(say(r)).toBe(expected);
    if (r) expect(sum(Object.values(r.parts))).toBeCloseTo(r.spent);
  });

  it('starts with one full month when the accounting starts on 3 November', () => {
    const { txs } = sinceStart([], life(), [], { from: '2026-11-03', hidden: [] });
    const r = run(txs);
    expect(say(r)).toBe('11; 22; 87188; —; —; 12900,5000; months');
    // one month: «в ноябре за те же дни …», no judgement
    expect(rowOf(must(r), D)).toMatchObject({ kind: 'nodata', why: 'months', usual: 3600 });
  });

  it('explains the data', () => {
    expect(must(run(without('2026-10-08', '2026-10-24'))).scope.skipped).toEqual([
      { month: '2026-10', from: 7, to: 24 },
    ]);
    expect(must(run(without('2026-12-05', '2026-12-16'))).scope.gap).toEqual({
      days: 12,
      from: 5,
      to: 16,
    });
    expect(must(run(lateCard())).scope).toMatchObject({ asOf: '2026-12-12', late: '2026-12-22' });
    const noCard = life().filter((t) => t.account !== 'card' || t.date < '2026-12-01');
    const r = must(run(noCard));
    expect(r.scope.missing).toEqual(['card']);
    // no statement is not «мало»
    expect(rowOf(r, 'Спорт')).toMatchObject({ kind: 'nodata', why: 'incomplete' });
  });

  it('counts another currency at the rate of the package', () => {
    const baht = op('2026-12-09', -500, D, 'Grab', { currency: 'THB', rub: -1250 });
    expect(rowOf(must(run([...life(), baht])), D)?.sum).toBe(12650);
  });

  it('does not count a regular payment without a rate, but says so', () => {
    const paid = LIFE_MONTHS.map((m) =>
      op(`${m}-06`, -10, 'Подписки', 'Музей онлайн', { currency: 'EUR' }),
    );
    const r = must(run([...life(), ...paid]));
    expect(r.regular).toMatchObject({ unconverted: 1, otherPerMonth: 3298 });
  });

  it('a line of a category does not hold the recipients that have their own', () => {
    const cafes = LIFE_MONTHS.flatMap((m) =>
      each(m, [2, 4, 6, 7, 8, 9, 12, 13, 15, 17], [400], 'Кафе и рестораны', '').map((t, i) => ({
        ...t,
        counterparty: `Место ${'абвгдежзик'[i]} ${m}`, // new places every month: not a subscription
      })),
    );
    const r = must(run([...life(), ...cafes]));
    expect(r.small.find((s) => s.kind === 'category')).toMatchObject({
      category: 'Кафе и рестораны',
      count: 10,
      sum: 4000,
      usual: { count: 10, sum: 4000 },
    });
  });

  it('the parts always add up', () => {
    let seed = 5;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)] as T;
    for (let i = 0; i < 40; i++) {
      const txs = Array.from({ length: 160 }, () => {
        const month = pick(LIFE_MONTHS);
        const day = 1 + Math.floor(random() * (month === '2026-12' ? 22 : 30));
        const refund = random() > 0.93;
        const amount = refund ? 900 * random() + 1 : -(20 + 9000 * random() ** 4);
        const category = pick(['Продукты', 'Такси', 'Одежда', 'Жильё', undefined]);
        const date = `${month}-${String(day).padStart(2, '0')}`;
        return op(
          date,
          amount,
          category,
          `Место ${pick(['а', 'б', 'в'])}`,
          refund ? { kind: 'refund' } : {},
        );
      });
      const r = must(run(txs));
      expect(sum(Object.values(r.parts))).toBeCloseTo(r.spent);
      expect(sum(r.rows.map((x) => x.sum))).toBeCloseTo(r.parts.ordinary);
      if (r.saving.ok) expect(r.saving.total).toBeLessThanOrEqual(r.parts.ordinary);
      for (const x of r.rows) {
        if (x.split) expect(x.split.byCount + x.split.byPrice).toBeCloseTo(x.diff ?? Number.NaN);
      }
    }
  });
});

describe('the formulas of the review', () => {
  const cell = (count: number, price: number): Cell => ({
    sum: count * price,
    count,
    squares: count * price * price,
  });
  const same = (count: number, price: number, months = 3) =>
    Array.from({ length: months }, () => cell(count, price));

  it.each<
    [string, Cell, Cell[], string, { day?: number; incomplete?: boolean; unknown?: number }?]
  >([
    ['delivery 12 × 950, was 4 × 900', cell(12, 950), same(4, 900), 'many'],
    ['the same with two months', cell(12, 950), same(4, 900, 2), 'many'],
    ['the same with one month', cell(12, 950), same(4, 900, 1), 'nodata months'],
    ['the same without months', cell(12, 950), [], 'nodata months'],
    ['the same on the 9th', cell(12, 950), same(4, 900), 'nodata early', { day: 9 }],
    ['the same on the 10th', cell(12, 950), same(4, 900), 'many', { day: 10 }],
    ['a trifle', cell(3, 100), same(1, 100), 'normal'],
    ['+999 ₽', cell(10, 299.9), same(10, 200), 'normal'],
    ['+20 %', cell(24, 1000), same(20, 1000), 'normal'],
    ['new category', cell(1, 4700), same(0, 0), 'new'],
    ['new category, a trifle', cell(1, 700), same(0, 0), 'normal'],
    ['one purchase, dearer', cell(1, 4900), same(1, 1000), 'normal wide'],
    [
      'one earlier month was higher',
      cell(12, 950),
      [...same(4, 900, 2), cell(13, 950)],
      'normal wide',
    ],
    ['no sport', cell(0, 0), same(4, 1200), 'few'],
    [
      'no sport, a gap in the statement',
      cell(0, 0),
      same(4, 1200),
      'nodata incomplete',
      { incomplete: true },
    ],
    [
      'more refunds than purchases',
      { sum: -1500, count: 1, squares: 9e6 },
      same(4, 900),
      'nodata refunds',
    ],
    ['an operation without a rate', cell(12, 950), same(4, 900), 'nodata rate', { unknown: 1 }],
    [
      'a huge sum that repeats',
      cell(1, 900000),
      [cell(1, 850000), cell(1, 900000), cell(1, 910000)],
      'normal',
    ],
  ])('%s', (_, now, cells, expected, more) => {
    const v = verdict(now, cells, { min: 1000, day: 22, ...more });
    expect([v.kind, v.why, v.wide && 'wide'].filter(Boolean).join(' ')).toBe(expected);
  });

  it.each([
    [6400, 8, 11200, 14, 4800, 0, 'count'],
    [16500, 11, 20900, 11, 0, 4400, 'price'],
    [6000, 4, 12000, 6, 3500, 2500, 'both'],
    [5000, 10, 5000, 5, -3750, 3750, 'both'],
  ])('%i in %i → %i in %i', (s0, n0, s1, n1, byCount, byPrice, mostly) => {
    const split = splitChange({ sum: s0, count: n0 }, { sum: s1, count: n1 });
    expect(split?.byCount).toBeCloseTo(byCount);
    expect(split?.byPrice).toBeCloseTo(byPrice);
    expect(split?.mostly).toBe(mostly);
  });

  it.each([
    [0, 0, 3000, 2],
    [4000, 2, -500, 1],
    [3000, 2, 0, 0],
  ])('does not split %i in %i → %i in %i', (s0, n0, s1, n1) => {
    expect(splitChange({ sum: s0, count: n0 }, { sum: s1, count: n1 })).toBeUndefined();
  });

  it('what is usual: the middle of three, the mean of two, the only one', () => {
    const [a, b, c] = [
      { sum: 5, count: 1 },
      { sum: 9, count: 3 },
      { sum: 7, count: 2 },
    ];
    expect(usualOf([a, b, c])).toEqual(c);
    expect(usualOf([a, b])).toEqual({ sum: 7, count: 2 });
    expect(usualOf([b])).toEqual(b);
    expect(usualOf([])).toBeUndefined();
  });

  it.each<[string, string, number, string[]]>([
    ['on the 27th', '2026-11-27', 1, ['2026-12-27']],
    ['due on the 15th, a week late', '2026-11-15', 1, ['2026-12-15']],
    ['due on the 5th, never came', '2026-11-05', 1, []],
    ['already paid', '2026-12-05', 1, []],
    ['30 November → 30 December', '2026-11-30', 1, ['2026-12-30']],
    ['once a year', '2025-12-25', 12, ['2026-12-25']],
    ['every 3 months, next in February', '2026-11-20', 3, []],
  ])('payment ahead: %s', (_, date, months, due) => {
    const ahead = paymentsAhead([{ last: { date }, months }], '2026-12-22', '2026-12');
    expect(ahead.map((a) => a.due)).toEqual(due);
  });

  it('pairs exchanges and leaves out the lonely ones', () => {
    const { pairs, alone } = exchangeCost([
      { date: '2026-12-01', value: -1000 },
      { date: '2026-12-03', value: 980 },
      { date: '2026-12-10', value: -500 },
      { date: '2026-12-13', value: 500 }, // 3 days later
      { date: '2026-12-20', value: -100 },
      { date: '2026-12-20', value: 103 }, // a good exchange lowers the loss
    ]);
    expect(pairs.map((p) => p.loss)).toEqual([20, -3]);
    expect(alone).toEqual(['2026-12-10', '2026-12-13']);
    expect(exchangeCost([])).toEqual({ pairs: [], alone: [] });
  });

  it('cancels the same purchases as «Крупные траты» do', () => {
    const txs = [
      ...life(),
      op('2026-10-02', -4700, 'Одежда', 'Магазин «Нитка»'),
      op('2026-12-01', -4700, 'Одежда', 'Магазин «Нитка»'),
    ];
    const returned = returnedIds(txs, 'RUB', lifeBook);
    const kept = new Set(topSpending(txs, 'RUB', lifeBook).map((t) => t.id));
    const purchases = txs.filter((t) => t.kind === 'expense');
    expect(purchases.filter((t) => returned.has(t.id))).toEqual(
      purchases.filter((t) => !kept.has(t.id)),
    );
    expect(returned.size).toBe(2);
  });
});
