// «Разбор трат»: where more or less than usual was spent (docs/FINANCE_MATH.md §13). Money only.
// Not used by the screens yet: waits for the owner's «ок» on the new design (docs/PLAN.md, phase 11).
import { addDays, daysBetween } from '../date';
import { MANUAL_ACCOUNT } from '../db/manualRepo';
import { TOTAL, budgetMonth, type Budgets } from './budget';
import { valueIn, type RateBook, type ViewCurrency } from './convert';
import { lastFullMonths } from './months';
import { addMonths, findRecurring, recipientKey, type Recurring } from './recurring';
import { NO_CATEGORY, SPENDING_KINDS, categoryOf, periodTotals } from './summary';
import type { FinTx } from './types';

/** All thresholds are assumptions, chosen on invented data (FINANCE_MATH §13). Sums are in roubles. */
export const REVIEW = {
  /** Compared with this many earlier full months */
  baseMonths: 3,
  /** Before this day a month is not judged */
  fromDay: 10,
  /** So many days in a row without a single operation: the statement is probably missing */
  gapDays: 10,
  /** An account with this share of the spending is a main one; so many days behind = late */
  mainShare: 0.2,
  lagDays: 7,
  /** «Много» and «мало»: 25 % of the usual, and 1 000 ₽ or 1 % of a usual month */
  share: 0.25,
  min: 1000,
  minShare: 0.01,
  /** How many times the difference must exceed the chance spread of the purchases themselves */
  spreadMany: 1.3,
  spreadFew: 1.65,
  /** A big one-off purchase: 5 000 ₽ and 5 % of a usual month */
  bigMin: 5000,
  bigShare: 0.05,
  /** Small purchases: one recipient 6 times and 1 500 ₽, else a category 10 times and 3 000 ₽ */
  small: 700,
  smallTimes: 6,
  smallSum: 1500,
  smallCategoryTimes: 10,
  smallCategorySum: 3000,
  /** More unknown spending than this: no «можно было не тратить» */
  unknownMax: 0.3,
  savingMin: 1000,
  savingMinShare: 0.01,
  /** «Помните о них?»: so many payments in a row up to this sum */
  forgottenPayments: 6,
  forgottenSum: 500,
  /** An exchange is mentioned from this loss: the rate of a day moves by itself */
  exchangeLossMin: 300,
  exchangeLossShare: 0.005,
  /** A payment that is due but not in the statement is still expected for so many days */
  lateDays: 10,
} as const;
/** Only scales the thresholds in dollars when no rate of the rouble is known at all */
const FALLBACK_RUB_USD = 0.0125;

/** Always regular, even without a found rhythm */
export const FIXED_CATEGORIES: ReadonlySet<string> = new Set([
  'Жильё',
  'Связь и интернет',
  'Налоги и госплатежи',
]);
/** The app does not know what is behind these */
export const UNKNOWN_CATEGORIES: ReadonlySet<string> = new Set([
  'Переводы людям',
  'Наличные',
  'Прочие покупки',
  NO_CATEGORY,
]);
/** Judged like the others, but never a part of «можно было не тратить» */
const PROTECTED = new Set([
  ...FIXED_CATEGORIES,
  ...UNKNOWN_CATEGORIES,
  'Здоровье и оптика',
  'Комиссии',
]);
/** Small purchases here are the everyday need, not a habit worth a line */
const NOT_SMALL = new Set([...PROTECTED, 'Продукты', 'Транспорт', 'Подписки']);

export type Coverage = { oldest?: string; newest?: string };

const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);
export const daysInMonth = (month: string) =>
  new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
const dayOf = (date: string) => Number(date.slice(8));

export type Gap = { days: number; from: number; to: number };

/** The longest run of days of a month without any operation of the statements. */
export function longestGap(
  txs: readonly FinTx[],
  month: string,
  { oldest = '', newest = '' }: Coverage,
  lastDay?: number,
): Gap {
  const from = oldest.startsWith(month) ? dayOf(oldest) : 1;
  const to = lastDay ?? (newest.startsWith(month) ? dayOf(newest) : daysInMonth(month));
  const days = new Set<number>();
  for (const t of txs) {
    if (t.account !== MANUAL_ACCOUNT && t.date.startsWith(month)) days.add(dayOf(t.date));
  }
  let best: Gap = { days: 0, from, to: from };
  let start = from;
  for (let d = from; d <= to + 1; d++) {
    if (d <= to && !days.has(d)) continue;
    if (d - start > best.days) best = { days: d - start, from: start, to: d - 1 };
    start = d + 1;
  }
  return best;
}

export type ReviewScope = {
  /** Full months to compare with, oldest first */
  base: string[];
  /** Full months left out: a part of the statement seems to be missing */
  skipped: { month: string; from: number; to: number }[];
  /** The last day that is counted; earlier months are compared up to the same day */
  asOf: string;
  day: number;
  /** The month is over: whole months are compared */
  full: boolean;
  /** Main accounts without any data this month */
  missing: string[];
  /** A main account is behind: the other statements go on until this day */
  late?: string;
  gap?: Gap;
};

/** Which months are compared and up to which day; undefined: no data in the month. */
export function reviewScope(
  txs: readonly FinTx[],
  month: string,
  coverage: Coverage,
  view: ViewCurrency,
  book: RateBook,
): ReviewScope | undefined {
  const { oldest, newest } = coverage;
  if (!oldest || !newest || newest.slice(0, 7) < month || oldest.slice(0, 7) > month) {
    return undefined;
  }
  const base: string[] = [];
  const skipped: ReviewScope['skipped'] = [];
  for (const m of lastFullMonths(oldest, newest, month, 24).reverse()) {
    if (base.length === REVIEW.baseMonths) break;
    const gap = longestGap(txs, m, coverage);
    if (gap.days >= REVIEW.gapDays) skipped.push({ month: m, from: gap.from, to: gap.to });
    else base.unshift(m);
  }

  // an account that usually pays a lot may have an older statement than the others
  const later = newest.slice(0, 7) > month;
  const end = later ? `${month}-${daysInMonth(month)}` : newest;
  const spentFrom = new Map<string, number>();
  const lastDate = new Map<string, string>();
  for (const t of txs) {
    if (t.account === MANUAL_ACCOUNT) continue;
    if (t.date > (lastDate.get(t.account) ?? '')) lastDate.set(t.account, t.date);
    if (!SPENDING_KINDS.has(t.kind) || !base.includes(t.date.slice(0, 7))) continue;
    const value = -(valueIn(t, view, book) ?? 0);
    spentFrom.set(t.account, (spentFrom.get(t.account) ?? 0) + value);
  }
  const all = sum([...spentFrom.values()]);
  const missing: string[] = [];
  let asOf = end;
  for (const [account, value] of spentFrom) {
    if (value < REVIEW.mainShare * all) continue;
    const last = lastDate.get(account) ?? '';
    if (last < `${month}-01`) missing.push(account);
    else if (last < asOf && daysBetween(last, end) >= REVIEW.lagDays) asOf = last;
  }
  const day = dayOf(asOf);
  const gap = longestGap(txs, month, coverage, day);
  return {
    base,
    skipped,
    asOf,
    day,
    full: day >= daysInMonth(month),
    missing,
    ...(asOf < end ? { late: end } : {}),
    ...(gap.days >= REVIEW.gapDays ? { gap } : {}),
  };
}

/** Purchases of one category in one month: sum (refunds subtracted), how many, sum of squares. */
export type Cell = { sum: number; count: number; squares: number };

/** What is usual: 3 months → the middle one, 2 → their mean, 1 → that month. */
export function usualOf(
  cells: readonly Pick<Cell, 'sum' | 'count'>[],
): { sum: number; count: number } | undefined {
  if (cells.length === 0) return undefined;
  if (cells.length === 3) {
    const middle = [...cells].sort((a, b) => a.sum - b.sum)[1] as Cell;
    return { sum: middle.sum, count: middle.count };
  }
  return {
    sum: sum(cells.map((c) => c.sum)) / cells.length,
    count: sum(cells.map((c) => c.count)) / cells.length,
  };
}

export type Split = {
  /** Because of the number of purchases; together with `byPrice` exactly the difference */
  byCount: number;
  /** Because of the average purchase */
  byPrice: number;
  /** «чаще», «дороже за раз» or «и то и другое» */
  mostly: 'count' | 'price' | 'both';
};

/** «Чаще» or «дороже за раз»; undefined when one side has no purchases or no positive sum. */
export function splitChange(
  before: Pick<Cell, 'sum' | 'count'>,
  now: Pick<Cell, 'sum' | 'count'>,
): Split | undefined {
  if (!(before.count > 0 && now.count > 0 && before.sum > 0 && now.sum > 0)) return undefined;
  const [c0, c1] = [before.sum / before.count, now.sum / now.count];
  const byCount = ((now.count - before.count) * (c0 + c1)) / 2;
  const byPrice = ((c1 - c0) * (before.count + now.count)) / 2;
  const [n, p] = [Math.abs(byCount), Math.abs(byPrice)];
  return { byCount, byPrice, mostly: n >= 2 * p ? 'count' : p >= 2 * n ? 'price' : 'both' };
}

/** How far a sum moves by chance when the habits stay the same (purchases come at random moments). */
export const chanceSpread = (now: Cell, cells: readonly Cell[]) =>
  Math.sqrt(now.squares + sum(cells.map((c) => c.squares)) / cells.length ** 2);

export type Verdict = {
  kind: 'many' | 'few' | 'new' | 'normal' | 'nodata';
  /** Why there is no judgement: no rate, more refunds than purchases, few months, before the 10th, a gap */
  why?: 'rate' | 'refunds' | 'months' | 'early' | 'incomplete';
  usual?: number;
  usualCount?: number;
  diff?: number;
  split?: Split;
  /** normal, although the difference is large: «так бывает» */
  wide?: boolean;
};

/** `cells`: the same days of the base months; `min`: the smallest difference worth a word. */
export function verdict(
  now: Cell,
  cells: readonly Cell[],
  {
    min,
    day,
    incomplete = false,
    unknown = 0,
  }: { min: number; day: number; incomplete?: boolean; unknown?: number },
): Verdict {
  const usual = usualOf(cells);
  const known = usual ? { usual: usual.sum, usualCount: usual.count } : {};
  if (unknown > 0) return { kind: 'nodata', why: 'rate', ...known };
  if (now.sum < 0) return { kind: 'nodata', why: 'refunds', ...known };
  if (!usual) return { kind: 'nodata', why: 'months' };
  const diff = now.sum - usual.sum;
  const split = splitChange(usual, now);
  const rest = { ...known, diff, ...(split ? { split } : {}) };
  if (cells.length < 2) return { kind: 'nodata', why: 'months', ...rest };
  if (day < REVIEW.fromDay) return { kind: 'nodata', why: 'early', ...rest };
  if (cells.every((c) => c.sum <= 0 && c.count === 0)) {
    return { kind: now.sum >= min ? 'new' : 'normal', ...rest };
  }
  const sums = cells.map((c) => c.sum);
  const spread = chanceSpread(now, cells);
  const large = Math.abs(diff) >= REVIEW.share * usual.sum && Math.abs(diff) >= min;
  if (large && diff >= REVIEW.spreadMany * spread && now.sum > Math.max(...sums)) {
    return { kind: 'many', ...rest };
  }
  if (large && -diff >= REVIEW.spreadFew * spread && now.sum < Math.min(...sums)) {
    return incomplete ? { kind: 'nodata', why: 'incomplete', ...rest } : { kind: 'few', ...rest };
  }
  return { kind: 'normal', ...rest, ...(large ? { wide: true } : {}) };
}

/** A purchase and its full refund (the rule of topSpending, months.ts): the ids of both. */
export function returnedIds(
  txs: readonly FinTx[],
  view: ViewCurrency,
  book: RateBook,
): Set<string> {
  const out = new Set<string>();
  const refunds = txs.filter((t) => t.kind === 'refund');
  const purchases = txs
    .filter((t) => t.kind === 'expense')
    .map((t) => ({ t, value: -(valueIn(t, view, book) ?? 0) }))
    .sort((a, b) => b.value - a.value || b.t.date.localeCompare(a.t.date));
  for (const { t } of purchases) {
    const i = refunds.findIndex(
      (r) =>
        r.counterparty === t.counterparty &&
        r.category === t.category &&
        r.currency === t.currency &&
        r.date >= t.date &&
        Math.abs(r.amount + t.amount) < 0.005 * Math.abs(t.amount),
    );
    if (i < 0) continue;
    out.add(t.id);
    out.add((refunds.splice(i, 1)[0] as FinTx).id); // one refund cancels one purchase
  }
  return out;
}

export type ExchangeCost = {
  pairs: { date: string; value: number; loss: number }[];
  /** Days of exchanges whose other side was not found: they are not in the loss */
  alone: string[];
};

/** Given away − received, by the market value of the day; a pair is up to 2 days and 10 % apart. */
export function exchangeCost(ops: readonly { date: string; value: number }[]): ExchangeCost {
  const received = ops.filter((o) => o.value > 0);
  const pairs: ExchangeCost['pairs'] = [];
  const alone: string[] = [];
  for (const given of ops.filter((o) => o.value < 0)) {
    const near = received
      .filter((r) => {
        const ratio = r.value / -given.value;
        return Math.abs(daysBetween(given.date, r.date)) <= 2 && ratio > 0.9 && ratio < 1.1;
      })
      .sort((a, b) => Math.abs(a.value + given.value) - Math.abs(b.value + given.value))[0];
    if (!near) {
      alone.push(given.date);
      continue;
    }
    received.splice(received.indexOf(near), 1);
    pairs.push({ date: given.date, value: -given.value, loss: -given.value - near.value });
  }
  return { pairs, alone: [...alone, ...received.map((r) => r.date)] };
}

/** Regular payments still to come this month, after the last day with data. */
export function paymentsAhead<T extends { last: Pick<FinTx, 'date'>; months: number }>(
  recurring: readonly T[],
  asOf: string,
  month: string,
): { payment: T; due: string }[] {
  const end = `${month}-${daysInMonth(month)}`;
  const out: { payment: T; due: string }[] = [];
  for (const payment of recurring) {
    for (let i = 1; ; i++) {
      const due = addMonths(payment.last.date, payment.months * i);
      if (due > end) break;
      // already due but not in the statement: still expected for a while
      if (due > asOf || daysBetween(due, asOf) <= REVIEW.lateDays) out.push({ payment, due });
    }
  }
  return out;
}

export type ReviewInput = {
  /** As the screens see them: with the corrections (fixes.ts), since the first day (start.ts) */
  txs: FinTx[];
  /** 'YYYY-MM' */
  month: string;
  view: ViewCurrency;
  /** Rates of the days of the operations and today's rates */
  book: RateBook;
  nowBook: RateBook;
  /** Days covered by the statements: coverage() of useMoney.ts */
  coverage: Coverage;
  /** Keys of regular payments that the owner hid */
  hiddenRecurring?: readonly string[];
  budgets: Budgets;
  today: string;
};

export type FreePerDay = {
  /** What is left of the limit for all spending */
  left: number;
  /** Regular payments until the end of the month */
  ahead: number;
  payments: { name: string; due: string; value: number }[];
  daysLeft: number;
  perDay: number;
  /** Above 0: the payments ahead do not fit in the limit */
  short: number;
};

/** «Свободно в день»; undefined: no limit for all spending, or the month is over. */
export function freePerDay(
  { txs, month, view, book, nowBook, coverage, budgets, today }: ReviewInput,
  recurring: readonly Recurring[],
): FreePerDay | undefined {
  const { newest } = coverage;
  const b = budgetMonth(txs, month, budgets, view, book, nowBook, coverage, newest, today);
  const row = b.rows.find((r) => r.category === TOTAL);
  if (!row || b.daysLeft === 0 || !b.asOf) return undefined;
  const payments = paymentsAhead(recurring, b.asOf, month).flatMap(({ payment, due }) => {
    const value = valueIn(payment.last, view, book);
    return value === undefined ? [] : [{ name: payment.name, due, value: -value }];
  });
  const ahead = sum(payments.map((p) => p.value));
  const free = row.left - ahead;
  return {
    left: row.left,
    ahead,
    payments,
    daysLeft: b.daysLeft,
    perDay: Math.max(0, free) / b.daysLeft,
    short: Math.max(0, -free),
  };
}

/** Every operation falls into one of them, so no rouble is counted twice. */
export type Bucket = 'fixed' | 'ordinary' | 'big' | 'fees' | 'returned';

export type ReviewRow = Verdict & {
  category: string;
  sum: number;
  count: number;
  /** The same days of the base months */
  cells: Cell[];
};

export type SmallPurchases = {
  kind: 'recipient' | 'category';
  /** One of the purchases: its recipient or category names the line */
  sample: FinTx;
  category: string;
  count: number;
  sum: number;
  usual?: { sum: number; count: number };
};

export type Saving =
  | { ok: true; total: number; from: { category: string; sum: number }[] }
  /** few months, before the 10th, no rate, too much unknown spending, too small to mention */
  | { ok: false; why: 'months' | 'early' | 'rate' | 'unknown' | 'little' };

export type Review = {
  scope: ReviewScope;
  spent: number;
  /** Together exactly `spent` */
  parts: Record<Bucket, number>;
  /** Operations without a rate: not in the sums */
  unconverted: number;
  /** Ordinary spending on the same days of the base months */
  usualOrdinary?: number;
  limits: { bigFrom: number; min: number };
  /** Ordinary spending by category, biggest first */
  rows: ReviewRow[];
  bigs: { t: FinTx; value: number }[];
  small: SmallPurchases[];
  saving: Saving;
  /** 0…1: ordinary spending about which nothing is known */
  unknownShare: number;
  regular: {
    /** Active payments */
    list: Recurring[];
    /** A month: housing, telecom and taxes; everything else */
    homePerMonth: number;
    otherPerMonth: number;
    /** In the list, but without a rate: not in the sums */
    unconverted: number;
    dearer: { name: string; from: number; to: number; perYear: number }[];
    /** «Помните о них?» */
    ask: { name: string; months: number; sum: number; perYear: number }[];
  };
  exchange: { turnover: number; loss: number; pairs: number; alone: number; worthSaying: boolean };
  free?: FreePerDay;
  returned: Set<string>;
};

type MonthParts = Record<Bucket, number> & {
  spent: number;
  unconverted: number;
  categories: Map<string, Cell & { unknown: number }>;
  bigs: FinTx[];
  /** Ordinary operations with a known value */
  ordinaryOps: FinTx[];
};
const NOTHING = { sum: 0, count: 0, squares: 0, unknown: 0 };

/** The whole review of a month; undefined: there is nothing to review in it. */
export function reviewMonth(input: ReviewInput): Review | undefined {
  const { txs, month, view, book, nowBook, coverage, hiddenRecurring = [], today } = input;
  const scope = reviewScope(txs, month, coverage, view, book);
  if (!scope) return undefined;
  const valueOf = (t: FinTx) => {
    const v = valueIn(t, view, book);
    return v === undefined ? undefined : -v;
  };
  const value = (t: FinTx) => valueOf(t) ?? 0;
  // the thresholds are in roubles
  const k =
    view === 'RUB' ? 1 : (nowBook.usdPer('RUB', coverage.newest ?? today) ?? FALLBACK_RUB_USD);

  const months = [...scope.base, month];
  const spending = txs.filter((t) => SPENDING_KINDS.has(t.kind));
  const inScope = spending.filter((t) => months.includes(t.date.slice(0, 7)));
  const recurring = findRecurring(txs, today).filter((r) => !hiddenRecurring.includes(r.key));
  const regularIds = new Set(recurring.flatMap((r) => r.payments.map((p) => p.id)));
  const list = recurring.filter((r) => r.active);
  const returned = returnedIds(spending, view, book);

  const spentIn = (m: string, to: string) => periodTotals(txs, view, book, `${m}-01`, to).spent;
  const usualTotal =
    usualOf(scope.base.map((m) => ({ sum: spentIn(m, `${m}-31`), count: 0 })))?.sum ??
    spentIn(month, scope.asOf);
  const bigFrom = Math.max(REVIEW.bigMin * k, REVIEW.bigShare * usualTotal);
  const min = Math.max(REVIEW.min * k, REVIEW.minShare * usualTotal);

  /** The same recipient got a similar sum (from half to double) in another compared month */
  const repeats = (t: FinTx) => {
    if (!t.counterparty) return false;
    const key = recipientKey(t.counterparty);
    return inScope.some(
      (x) =>
        x.kind === 'expense' &&
        x.date.slice(0, 7) !== t.date.slice(0, 7) &&
        value(x) >= value(t) / 2 &&
        value(x) <= value(t) * 2 &&
        x.counterparty !== undefined &&
        recipientKey(x.counterparty) === key,
    );
  };
  const bucketOf = (t: FinTx): Bucket => {
    if (returned.has(t.id)) return 'returned';
    if (t.kind === 'fee' || categoryOf(t) === 'Комиссии') return 'fees';
    if (regularIds.has(t.id) || FIXED_CATEGORIES.has(categoryOf(t))) return 'fixed';
    if (t.kind === 'expense' && value(t) >= bigFrom && !repeats(t)) return 'big';
    return 'ordinary';
  };
  const partsOf = (m: string, lastDay: number): MonthParts => {
    const out: MonthParts = {
      ...{ spent: 0, fixed: 0, ordinary: 0, big: 0, fees: 0, returned: 0, unconverted: 0 },
      ...{ categories: new Map(), bigs: [], ordinaryOps: [] },
    };
    for (const t of inScope) {
      if (!t.date.startsWith(m) || dayOf(t.date) > lastDay) continue;
      const v = valueOf(t);
      const bucket = bucketOf(t);
      if (v === undefined) out.unconverted++;
      out.spent += v ?? 0;
      out[bucket] += v ?? 0;
      if (bucket === 'big') out.bigs.push(t);
      if (bucket !== 'ordinary') continue;
      const cell = out.categories.get(categoryOf(t)) ?? { ...NOTHING };
      if (v === undefined) cell.unknown++;
      else {
        cell.sum += v;
        cell.squares += v * v;
        if (v > 0) cell.count++;
        out.ordinaryOps.push(t);
      }
      out.categories.set(categoryOf(t), cell);
    }
    return out;
  };
  const now = partsOf(month, scope.day);
  const base = scope.base.map((m) => partsOf(m, scope.full ? 31 : scope.day));

  const names = new Set([now, ...base].flatMap((p) => [...p.categories.keys()]));
  let withoutRate = 0;
  const rows = [...names]
    .map((category): ReviewRow => {
      const cell = now.categories.get(category) ?? NOTHING;
      const cells = base.map((p) => p.categories.get(category) ?? NOTHING);
      // without a rate in an earlier month «обычно» would be too low, and «много» would be false
      const unknown = cell.unknown + sum(cells.map((c) => c.unknown));
      withoutRate += unknown;
      const incomplete = scope.gap !== undefined || scope.missing.length > 0;
      return {
        category,
        sum: cell.sum,
        count: cell.count,
        cells: cells.map((c) => ({ sum: c.sum, count: c.count, squares: c.squares })),
        ...verdict(cell, cells, { min, day: scope.day, incomplete, unknown }),
      };
    })
    .filter((r) => r.sum !== 0 || r.kind === 'few' || r.kind === 'nodata')
    .sort((a, b) => b.sum - a.sum || a.category.localeCompare(b.category, 'ru'));

  // small frequent purchases: first one recipient, then what is left of a category
  const smallOf = (p: MonthParts) =>
    p.ordinaryOps.filter(
      (t) =>
        t.kind === 'expense' &&
        value(t) > 0 &&
        value(t) <= REVIEW.small * k &&
        !NOT_SMALL.has(categoryOf(t)),
    );
  const recipientOf = (t: FinTx) => (t.counterparty ? recipientKey(t.counterparty) : '');
  const small: SmallPurchases[] = [];
  const named = new Set<string>(); // recipients with a line of their own
  const collect = (
    kind: SmallPurchases['kind'],
    keyOf: (t: FinTx) => string,
    times: number,
    least: number,
  ) => {
    // a recipient with a line of its own is not in the line of the category, now and before
    const pool = (p: MonthParts) =>
      smallOf(p).filter((t) => kind === 'recipient' || !named.has(recipientOf(t)));
    const groups = new Map<string, FinTx[]>();
    for (const t of pool(now)) groups.set(keyOf(t), [...(groups.get(keyOf(t)) ?? []), t]);
    const found: string[] = [];
    for (const [key, ops] of groups) {
      const total = sum(ops.map(value));
      if (!key || ops.length < times || total < least * k) continue;
      const usual = usualOf(
        base.map((p) => {
          const same = pool(p).filter((t) => keyOf(t) === key);
          return { sum: sum(same.map(value)), count: same.length };
        }),
      );
      const sample = ops.at(-1) as FinTx;
      const line = { kind, sample, category: categoryOf(sample), count: ops.length, sum: total };
      small.push({ ...line, ...(usual ? { usual } : {}) });
      found.push(key);
    }
    if (kind === 'recipient') for (const key of found) named.add(key);
  };
  collect('recipient', recipientOf, REVIEW.smallTimes, REVIEW.smallSum);
  collect('category', categoryOf, REVIEW.smallCategoryTimes, REVIEW.smallCategorySum);
  small.sort((a, b) => b.sum - a.sum);

  // only above the owner's own highest month, only in flexible categories that say what they are
  const unknownSum = sum(
    rows.filter((r) => UNKNOWN_CATEGORIES.has(r.category)).map((r) => Math.max(0, r.sum)),
  );
  const unknownShare = now.ordinary > 0 ? unknownSum / now.ordinary : 0;
  const from = rows
    .filter((r) => r.kind === 'many' && !PROTECTED.has(r.category))
    .map((r) => ({ category: r.category, sum: r.sum - Math.max(...r.cells.map((c) => c.sum)) }));
  const step = view === 'RUB' ? 100 : 1;
  const total = Math.floor(sum(from.map((x) => x.sum)) / step + 1e-9) * step;
  const least = Math.max(REVIEW.savingMin * k, REVIEW.savingMinShare * (now.spent - now.big));
  const saving = ((): Saving => {
    if (scope.base.length < 2) return { ok: false, why: 'months' };
    if (scope.day < REVIEW.fromDay) return { ok: false, why: 'early' };
    if (withoutRate > 0) return { ok: false, why: 'rate' };
    if (unknownShare > REVIEW.unknownMax) return { ok: false, why: 'unknown' };
    return total < least ? { ok: false, why: 'little' } : { ok: true, total, from };
  })();

  const paid = list.flatMap((r) => {
    const last = valueOf(r.last);
    return last === undefined ? [] : [{ r, last, home: FIXED_CATEGORIES.has(r.category ?? '') }];
  });
  const perMonth = (home: boolean) =>
    sum(paid.filter((p) => p.home === home).map((p) => p.last / p.r.months));

  const window = txs.filter(
    (t) =>
      t.kind === 'exchange' &&
      t.date >= addDays(`${month}-01`, -2) &&
      t.date <= addDays(scope.asOf, 2),
  );
  const exchanges = exchangeCost(
    window.flatMap((t) => {
      const v = valueIn(t, view, book);
      return v === undefined ? [] : [{ date: t.date, value: v }];
    }),
  );
  const inside = (date: string) => date.startsWith(month) && date <= scope.asOf;
  const pairs = exchanges.pairs.filter((p) => inside(p.date));
  const turnover = sum(pairs.map((p) => p.value));
  const loss = sum(pairs.map((p) => p.loss));
  const lossFrom = Math.max(REVIEW.exchangeLossMin * k, REVIEW.exchangeLossShare * turnover);

  const { fixed, ordinary, big, fees, returned: back } = now;
  const usualOrdinary = usualOf(base.map((p) => ({ sum: p.ordinary, count: 0 })))?.sum;
  const free = freePerDay(input, list);
  return {
    scope,
    spent: now.spent,
    parts: { fixed, ordinary, big, fees, returned: back },
    unconverted: now.unconverted,
    ...(usualOrdinary === undefined ? {} : { usualOrdinary }),
    limits: { bigFrom, min },
    rows,
    bigs: now.bigs.map((t) => ({ t, value: value(t) })).sort((a, b) => b.value - a.value),
    small,
    saving,
    unknownShare,
    regular: {
      list,
      homePerMonth: perMonth(true),
      otherPerMonth: perMonth(false),
      unconverted: list.length - paid.length,
      dearer: paid.flatMap(({ r, last }) => {
        if (!r.previousAmount || Math.abs(r.last.amount) <= Math.abs(r.previousAmount)) return [];
        const before = (last * r.previousAmount) / r.last.amount;
        const perYear = ((last - before) * 12) / r.months;
        return [{ name: r.name, from: before, to: last, perYear }];
      }),
      ask: paid
        .filter(
          ({ r, last, home }) =>
            !home &&
            (r.months > 1 ||
              (r.payments.length >= REVIEW.forgottenPayments && last <= REVIEW.forgottenSum * k)),
        )
        .map(({ r, last }) => ({
          name: r.name,
          months: r.months,
          sum: last,
          perYear: (last / r.months) * 12,
        })),
    },
    exchange: {
      turnover,
      loss,
      pairs: pairs.length,
      alone: exchanges.alone.filter(inside).length,
      worthSaying: pairs.length > 0 && loss >= lossFrom,
    },
    ...(free ? { free } : {}),
    returned,
  };
}
