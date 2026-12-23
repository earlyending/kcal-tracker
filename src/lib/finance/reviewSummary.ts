// The text that the owner takes to Claude (docs/FINANCE_MATH.md §14). Money only.
// Not used by the screens yet: waits for the owner's «ок» on the new design (docs/PLAN.md, phase 11).
//
// The main rule: not a single letter of an operation leaves the phone. A name is told only when it is
// in the list of brands below, a word of trade only when it is in the second list. Everybody else is
// «получатель N». So a name, a phone, a card or a wallet cannot leak, however the statement wrote it.
import { parseLocalDate } from '../date';
import { MANUAL_ACCOUNT } from '../db/manualRepo';
import { TOTAL, budgetMonth } from './budget';
import { EXPENSE_CATEGORIES } from './claudePrompt';
import { valueIn } from './convert';
import { lastFullMonths, monthlyTotals } from './months';
import { recipientKey } from './recurring';
import {
  FIXED_CATEGORIES,
  REVIEW,
  longestGap,
  reviewMonth,
  type ReviewInput,
  type Verdict,
} from './review';
import { NO_CATEGORY, SPENDING_KINDS, categoryOf } from './summary';
import type { FinTx } from './types';

/** The only names of categories that may leave the phone: an own one may hold a name */
const CATEGORIES = new Set([...EXPENSE_CATEGORIES, NO_CATEGORY]);
/** Here nothing at all is told about a recipient: a landlord, a clinic, a tax office, a person */
const NEVER = new Set([
  'Жильё',
  'Здоровье и оптика',
  'Налоги и госплатежи',
  'Наличные',
  'Комиссии',
  'Переводы людям',
  NO_CATEGORY,
]);

/** Known chains, told exactly as written here. A longer name wins: «Яндекс Такси» before «Яндекс». */
const BRANDS =
  `Пятёрочка,Магнит,Перекрёсток,Лента,Дикси,Ашан,ВкусВилл,Окей,Азбука вкуса,Светофор,Чижик,
Красное и белое,Яндекс Такси,Яндекс Плюс,Яндекс Еда,Яндекс Лавка,Яндекс Маркет,Яндекс Go,
Яндекс Музыка,Яндекс,Кинопоиск,Самокат,Купер,Додо Пицца,Вкусно и точка,Бургер Кинг,Ozon,Озон,
Wildberries,Вайлдберриз,М.Видео,МВидео,DNS,ДНС,Эльдорадо,Ситилинк,Спортмастер,Детский мир,
Золотое яблоко,Лэтуаль,Леруа Мерлен,Лемана Про,IKEA,Hoff,Мегафон,МТС,Билайн,Теле2,Ростелеком,
Аэрофлот,РЖД,Steam,Spotify,Netflix,Apple,Google,YouTube,Telegram Premium,Grab,Foodpanda,Bolt,Uber,
Starbucks,McDonald’s,KFC,Burger King,7-Eleven,Big C,Lotus’s,Lazada,Shopee,Airbnb,Booking,Agoda`
    .split(',')
    .map((name) => name.trim())
    .map((name) => ({ key: recipientKey(name), name }))
    .sort((a, b) => b.key.length - a.key.length);
/** The only words that may be told about the others */
const TRADE = new Set(
  `магазин супермаркет гипермаркет маркет market mart shop store кафе cafe кофе coffee кофейня
ресторан restaurant бар bar столовая пекарня bakery булочная пиццерия pizza суши sushi аптека цветы
зоомагазин ветклиника такси taxi азс заправка парковка parking кинотеатр кино cinema театр музей
бассейн спортзал фитнес fitness gym салон барбершоп прачечная химчистка ателье ремонт книжный одежда
обувь мебель хозтовары отель hotel хостел hostel билеты школа курсы доставка delivery`.split(/\s+/),
);
/** A bank, a wallet, a card or an account: nothing is told, even when a brand stands next to it */
const BANK =
  /банк|bank|кошел|wallet|(?:^| )(?:карт\p{L}*|card|сч[её]т\p{L}*|account|pay|кредит\p{L}*)(?: |$)/u;

/** What may be told about a recipient: every letter comes from the lists above. */
export function openName(
  counterparty: string | undefined,
  category: string,
): { brand?: string; trade?: string } {
  if (!counterparty || NEVER.has(category) || !CATEGORIES.has(category)) return {};
  const key = recipientKey(counterparty);
  if (BANK.test(key)) return {};
  const brand = BRANDS.find((b) => key === b.key || key.startsWith(`${b.key} `));
  if (brand) return { brand: brand.name };
  const trade = key.split(' ').find((word) => TRADE.has(word));
  return trade ? { trade } : {};
}

/** What is written by hand may hold anything: nothing is told about it */
const openNameOf = (t: FinTx) =>
  t.account === MANUAL_ACCOUNT ? {} : openName(t.counterparty, categoryOf(t));

/** «Кто есть кто»: stays on the phone, or «получатель 6» in the answer could not be read */
export type HiddenName = { as: string; name: string };

/** One recipient has one number in the whole text: Claude sees that it is the same one again. */
export function makeNamer(txs: readonly FinTx[]) {
  const names: HiddenName[] = [];
  const recipients = new Map<string, string>();
  const categories = new Map<string, string>();
  const counts = { person: 0, other: 0 };
  // one label serves all operations of a recipient: the word of trade needs the consent of each
  const silent = new Set<string>();
  for (const t of txs) {
    if (t.counterparty && !openNameOf(t).trade) silent.add(recipientKey(t.counterparty));
  }
  return {
    names,
    category(name: string): string {
      if (CATEGORIES.has(name)) return name;
      let as = categories.get(name);
      if (!as) {
        as = `своя категория ${categories.size + 1}`;
        categories.set(name, as);
        names.push({ as, name });
      }
      return as;
    },
    recipient(t: FinTx): string {
      if (!t.counterparty) return 'без названия';
      const { brand, trade } = openNameOf(t);
      if (brand) return brand;
      const key = recipientKey(t.counterparty);
      const person = categoryOf(t) === 'Переводы людям';
      const id = `${person}|${key}`;
      let as = recipients.get(id);
      if (!as) {
        const word = trade && !silent.has(key) ? ` (${trade})` : '';
        as = person ? `перевод человеку ${++counts.person}` : `получатель ${++counts.other}${word}`;
        recipients.set(id, as);
        names.push({ as, name: t.counterparty });
      }
      return as;
    },
  };
}

const VERDICTS: Record<Verdict['kind'], string> = {
  many: 'много',
  few: 'мало',
  normal: 'нормально',
  new: 'раньше не было',
  nodata: 'не хватает данных',
};
/** Where the hour and the day of the week may explain something */
const HABITS = ['Такси', 'Доставка еды', 'Кафе и рестораны'];
const MONTHS = 6;
const EVENING = '21:00';

const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);
const whole = (v: number) => String(Math.round(v) || 0); // «|| 0»: never «-0»
const dayOf = (date: string) => Number(date.slice(8));
const row = (...cells: (string | number)[]) => cells.join(' | ');
/** 0 = Monday */
const weekday = (date: string) => {
  const p = parseLocalDate(date);
  return p ? (new Date(p.y, p.m - 1, p.d).getDay() + 6) % 7 : -1;
};

export type ClaudeSummary = { text: string; names: HiddenName[] };

/**
 * Always in roubles, whole numbers: up to 6 full months and the newest one.
 * undefined: there are no operations. `start`: the first day of the accounting (start.ts).
 */
export function claudeSummary({
  start,
  ...input
}: Omit<ReviewInput, 'month' | 'view'> & { start?: string | null }): ClaudeSummary | undefined {
  const { txs, book, nowBook, coverage, budgets, today } = input;
  const { oldest, newest } = coverage;
  if (!oldest || !newest) return undefined;
  const month = newest.slice(0, 7);
  const review = reviewMonth({ ...input, month, view: 'RUB' });
  if (!review) return undefined;
  const { scope } = review;
  const who = makeNamer(txs);

  const rub = (t: FinTx) => {
    const v = valueIn(t, 'RUB', book);
    return v === undefined ? undefined : -v;
  };
  const value = (t: FinTx) => rub(t) ?? 0;
  const total = (ops: readonly FinTx[]) => sum(ops.map(value));
  const purchases = (ops: readonly FinTx[]) =>
    ops.filter((t) => t.kind !== 'refund' && value(t) > 0);
  const ofCategory = (ops: readonly FinTx[], category: string) =>
    ops.filter((t) => categoryOf(t) === category);

  const spending = txs.filter((t) => SPENDING_KINDS.has(t.kind));
  const months = [...lastFullMonths(oldest, newest, month, MONTHS), month];
  const partial = !scope.full;
  const spentIn = (m: string, to = m === month && partial ? scope.day : 31) =>
    spending.filter((t) => t.date.startsWith(m) && dayOf(t.date) <= to);
  const bought = months.flatMap((m) => purchases(spentIn(m)));
  const title = (m: string) => (m === month && partial ? `${m} по ${scope.day} число` : m);
  const cell = (ops: readonly FinTx[]) =>
    ops.length > 0 ? `${whole(total(ops))} (${purchases(ops).length})` : '0';
  const orNone = (lines: string[]) => (lines.length > 0 ? lines : ['нет']);

  const out: string[] = [
    'СВОДКА ДЛЯ РАЗБОРА ТРАТ, версия 1',
    `Составлена ${today}. Данные с ${oldest} по ${newest}${start ? `, учёт начат ${start}` : ''}. Всё в рублях по курсу дня операции, до целых.`,
    'Потрачено = покупки + комиссии − возвраты. Переводы между своими счетами и обмены не входят. Исправления владельца уже учтены.',
    'Названы только известные сети. Остальные получатели — номера: один номер — один получатель. Число в скобках после суммы — сколько покупок.',
  ];
  const section = (...lines: string[]) => out.push('', ...lines);

  const earned = new Map(monthlyTotals(txs, months, 'RUB', book).map((m) => [m.month, m.earned]));
  section(
    'МЕСЯЦЫ',
    row('месяц', 'полный', 'потрачено', 'заработано', 'покупок'),
    ...months.map((m) =>
      row(
        title(m),
        m === month && partial ? 'нет' : 'да',
        whole(total(spentIn(m))),
        whole(earned.get(m) ?? 0),
        purchases(spentIn(m)).length,
      ),
    ),
  );

  const gaps = months
    .map((m) => ({ m, gap: longestGap(txs, m, coverage) }))
    .filter(({ gap }) => gap.days >= REVIEW.gapDays)
    .map(({ m, gap }) => `${m}: ${gap.from}–${gap.to} число`);
  section(
    'ДНИ БЕЗ ОПЕРАЦИЙ (10 и больше подряд, возможно, нет выписки)',
    gaps.length > 0 ? gaps.join('; ') : 'нет',
  );
  if (scope.late) out.push(`У счёта, с которого обычно много трат, данные только по ${scope.asOf}`);
  if (scope.missing.length > 0) {
    out.push('У счёта, с которого обычно много трат, в этом месяце данных нет');
  }

  const totals = new Map<string, number>();
  for (const t of spending) {
    totals.set(categoryOf(t), (totals.get(categoryOf(t)) ?? 0) + value(t));
  }
  const categories = [...new Set(months.flatMap((m) => spentIn(m).map(categoryOf)))].sort(
    (a, b) => (totals.get(b) ?? 0) - (totals.get(a) ?? 0) || a.localeCompare(b, 'ru'),
  );
  section(
    'КАТЕГОРИИ ПО МЕСЯЦАМ: сумма (покупок)',
    row('категория', ...months.map(title)),
    ...categories.map((c) =>
      row(who.category(c), ...months.map((m) => cell(ofCategory(spentIn(m), c)))),
    ),
  );
  if (partial && months.length > 1) {
    const last = months.slice(-1 - REVIEW.baseMonths);
    section(
      `ТЕ ЖЕ ДНИ, 1–${scope.day} число: сумма (покупок)`,
      row('категория', ...last),
      ...categories.map((c) =>
        row(who.category(c), ...last.map((m) => cell(ofCategory(spentIn(m, scope.day), c)))),
      ),
    );
  }
  if (review.rows.length > 0) {
    section(
      'ОЦЕНКА ТРЕКЕРА (без регулярных, разовых крупных и возвращённых)',
      row('категория', 'сейчас', 'обычно за те же дни', 'оценка'),
      ...review.rows.map((r) =>
        row(
          who.category(r.category),
          whole(r.sum),
          r.usual === undefined ? 'нет' : whole(r.usual),
          VERDICTS[r.kind],
        ),
      ),
    );
  }

  const regular = review.regular.list;
  section(
    'РЕГУЛЯРНЫЕ ПЛАТЕЖИ',
    'получатель | категория | раз в сколько месяцев | сумма | прежняя сумма | платежей | следующий',
    ...orNone(
      regular.map((r) => {
        const now = rub(r.last);
        const before =
          r.previousAmount !== undefined && now !== undefined
            ? whole((now * r.previousAmount) / r.last.amount)
            : '—';
        return row(
          who.recipient(r.last),
          who.category(categoryOf(r.last)),
          r.months,
          now === undefined ? 'нет курса' : whole(now),
          before,
          r.payments.length,
          r.next,
        );
      }),
    ),
  );

  const regularIds = new Set(regular.flatMap((r) => r.payments.map((p) => p.id)));
  const big = bought
    .filter(
      (t) =>
        value(t) >= review.limits.bigFrom &&
        !regularIds.has(t.id) &&
        !review.returned.has(t.id) &&
        !FIXED_CATEGORIES.has(categoryOf(t)),
    )
    .sort((a, b) => value(b) - value(a))
    .slice(0, 15);
  section(
    `КРУПНЫЕ ПОКУПКИ (от ${whole(review.limits.bigFrom)}, до 15)`,
    row('дата', 'категория', 'получатель', 'сумма'),
    ...orNone(
      big.map((t) => row(t.date, who.category(categoryOf(t)), who.recipient(t), whole(value(t)))),
    ),
  );

  section(
    `МЕЛКИЕ ЧАСТЫЕ (каждая до ${REVIEW.small}, этот месяц)`,
    row('что', 'категория', 'раз', 'сумма'),
    ...orNone(
      review.small.map((s) =>
        row(
          s.kind === 'recipient' ? who.recipient(s.sample) : 'разные получатели',
          who.category(s.category),
          s.count,
          whole(s.sum),
        ),
      ),
    ),
  );

  const byRecipient = new Map<string, FinTx[]>();
  for (const t of bought) {
    if (regularIds.has(t.id) || !t.counterparty) continue;
    const key = `${recipientKey(t.counterparty)}|${categoryOf(t)}`;
    const ops = byRecipient.get(key);
    if (ops) ops.push(t);
    else byRecipient.set(key, [t]);
  }
  const top = [...byRecipient.values()].sort((a, b) => total(b) - total(a)).slice(0, 20);
  section(
    'ПОЛУЧАТЕЛИ С САМОЙ БОЛЬШОЙ СУММОЙ (до 20, за все месяцы сводки)',
    row('получатель', 'категория', 'раз', 'сумма', 'последние даты'),
    ...orNone(
      top.map((ops) => {
        const first = ops[0] as FinTx;
        const dates = ops.map((t) => t.date).sort();
        return row(
          who.recipient(first),
          who.category(categoryOf(first)),
          ops.length,
          whole(total(ops)),
          dates
            .slice(-3)
            .map((d) => `${d.slice(8)}.${d.slice(5, 7)}`)
            .join(', '),
        );
      }),
    ),
  );

  const habits = HABITS.map((c) => ({ c, ops: ofCategory(bought, c) })).filter(
    ({ ops }) => ops.length > 0,
  );
  if (habits.length > 0) {
    section(
      'ДНИ НЕДЕЛИ И ВЕЧЕР: число покупок за все месяцы сводки',
      `категория | пн | вт | ср | чт | пт | сб | вс | после ${EVENING} | время неизвестно`,
      ...habits.map(({ c, ops }) =>
        row(
          c,
          ...[0, 1, 2, 3, 4, 5, 6].map((d) => ops.filter((t) => weekday(t.date) === d).length),
          ops.filter((t) => t.time !== undefined && t.time >= EVENING).length,
          ops.filter((t) => !t.time).length,
        ),
      ),
    );
  }

  const byDay = Array.from({ length: scope.day }, (_, i) => i + 1).map((d) => {
    const ops = spending.filter((t) => t.date.startsWith(month) && dayOf(t.date) === d);
    return `${d}: ${whole(total(ops))}`;
  });
  section(`ТРАТЫ ПО ДНЯМ, ${title(month)}`, byDay.join('; '));

  const { turnover, loss, pairs, alone } = review.exchange;
  section(
    'ОБМЕНЫ И КОМИССИИ, этот месяц',
    `комиссии ${whole(review.parts.fees)}; обменяно ${whole(turnover)}, потеря ${whole(loss)} (пар ${pairs}, без пары ${alone})`,
  );

  const limits = budgetMonth(
    txs,
    month,
    budgets,
    'RUB',
    book,
    nowBook,
    coverage,
    newest,
    today,
  ).rows.map(
    (r) => `${r.category === TOTAL ? 'все траты' : who.category(r.category)}: ${whole(r.limit)}`,
  );
  section('ЛИМИТЫ НА МЕСЯЦ', limits.length > 0 ? limits.join('; ') : 'не заданы');

  const withoutRate = spending.filter((t) => rub(t) === undefined).length;
  const byHand = spending.filter((t) => t.account === MANUAL_ACCOUNT).length;
  section(
    'ЧЕГО НЕТ В СУММАХ',
    `операций без курса: ${withoutRate}; записано вручную: ${byHand} (в суммах есть)`,
  );
  section('КОНЕЦ СВОДКИ');
  return { text: out.join('\n'), names: who.names };
}
