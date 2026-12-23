// An invented life with a known answer for the tests of «Разбор трат» (FINANCE_MATH §13).
// In December: delivery 12 times instead of 4, no pool, one big purchase, a refund for November,
// a dearer subscription. All names and sums are invented.
import { coverage } from '../features/money/useMoney';
import { makeRateBook } from '../lib/finance/convert';
import type { ReviewInput } from '../lib/finance/review';
import type { FinTx } from '../lib/finance/types';

export const LIFE_MONTHS = ['2026-09', '2026-10', '2026-11', '2026-12'];
let id = 0;

export function op(
  date: string,
  amount: number,
  category?: string,
  counterparty?: string,
  more: Partial<FinTx> = {},
): FinTx {
  return {
    id: `t${++id}`,
    account: 'card',
    date,
    amount,
    currency: 'RUB',
    kind: amount > 0 ? 'income' : 'expense',
    ...(category ? { category } : {}),
    ...(counterparty ? { counterparty } : {}),
    importId: 'i',
    ...more,
  };
}

/** The same purchase on several days of a month; the sums take turns */
export const each = (
  month: string,
  days: number[],
  sums: number[],
  category: string,
  name: string,
  more?: Partial<FinTx>,
) =>
  days.map((d, i) =>
    op(
      `${month}-${String(d).padStart(2, '0')}`,
      -(sums[i % sums.length] as number),
      category,
      name,
      more,
    ),
  );

export function life(months = LIFE_MONTHS, lastDay = 22): FinTx[] {
  const out: FinTx[] = [];
  for (const m of months) {
    const december = m === '2026-12';
    const keep = (days: number[]) => days.filter((d) => d <= (december ? lastDay : 31));
    out.push(
      op(`${m}-01`, -32000, 'Жильё', 'Хозяин квартиры'),
      op(`${m}-05`, -690, 'Связь и интернет', 'Мегафон'),
      op(`${m}-11`, -299, 'Подписки', 'Яндекс Музыка'),
      op(`${m}-14`, december ? -499 : -399, 'Подписки', 'Кино Плюс'),
    );
    if (!december) out.push(op(`${m}-27`, -2500, 'Образование', 'Школа языков'));
    out.push(op(`${m}-10`, 120000, 'Зарплата и работа', 'Работа'));
    const food = keep([2, 4, 6, 9, 11, 13, 16, 18, 20, 22, 24, 26, 28, 30]);
    out.push(...each(m, food, [1400, 1600, 1500], 'Продукты', 'Пятёрочка 1234'));
    const taxi = keep([3, 8, 12, 15, 19, 21, 25, 29]);
    out.push(...each(m, taxi, [450, 500], 'Такси', 'Яндекс Такси', { time: '22:10' }));
    const delivery = december ? [2, 3, 5, 6, 8, 9, 11, 13, 15, 17, 19, 21] : [4, 11, 17, 21, 27];
    out.push(...each(m, delivery, [december ? 950 : 900], 'Доставка еды', 'Яндекс Еда'));
    const coffee = december ? [3, 4, 7, 9, 10, 14, 16, 18, 21, 22] : [5, 12, 19, 26];
    out.push(...each(m, coffee, [260], 'Кафе и рестораны', 'Кофейня «Угол»'));
    const dinners = december ? [12] : [8, 15, 22];
    out.push(...each(m, dinners, [2000], 'Кафе и рестораны', 'Ресторан «Сад»'));
    if (!december) out.push(...each(m, [3, 10, 17, 21], [1200], 'Спорт', 'Бассейн «Волна»'));
  }
  if (months.includes('2026-11')) out.push(op('2026-11-28', -4700, 'Одежда', 'Магазин «Нитка»'));
  if (months.includes('2026-12')) {
    const exchange = { kind: 'exchange' } as const;
    const wallet = { ...exchange, account: 'wallet', currency: 'USDT', rub: -80000 };
    out.push(
      op('2026-12-03', 4700, 'Одежда', 'Магазин «Нитка»', { kind: 'refund' }),
      op('2026-12-08', -12900, 'Техника и электроника', 'Магазин техники'),
      op('2026-12-19', -3900, 'Подарки', 'Книжный «Полка»'),
      op('2026-12-10', -1000, undefined, 'Обменник', wallet),
      op('2026-12-10', 78900, undefined, 'Обменник', exchange),
      op('2026-12-10', -150, 'Комиссии', 'Пример-Банк', { kind: 'fee' }),
      op('2026-12-12', -5000, 'Переводы людям', 'Мария П.'),
      op('2026-12-18', -2000, 'Переводы людям', 'Телефон …1234'),
      op('2026-12-22', -700, 'Прочие покупки', 'Саше за билеты', { account: 'tracker-manual' }),
    );
  }
  return out;
}

/** 80 ₽ for a dollar */
export const lifeBook = makeRateBook([{ currency: 'RUB', date: '2026-09-01', usd: 0.0125 }]);

export function lifeInput(txs: FinTx[], more: Partial<ReviewInput> = {}): ReviewInput {
  return {
    txs,
    month: '2026-12',
    view: 'RUB',
    book: lifeBook,
    nowBook: lifeBook,
    coverage: coverage(txs),
    budgets: { currency: 'RUB', limits: { '*': 110000 } },
    today: '2026-12-23',
    ...more,
  };
}

/** Only the wallet goes on until the 22nd: the card ends on the 12th */
export const lateCard = () => [
  ...life().filter((t) => t.account === 'wallet' || t.date <= '2026-12-12'),
  op('2026-12-22', -10, 'Комиссии', undefined, {
    account: 'wallet',
    currency: 'USDT',
    kind: 'fee',
    rub: -800,
  }),
];
