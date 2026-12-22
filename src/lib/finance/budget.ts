// Monthly limits by category and where the month is heading (docs/FINANCE_MATH.md §11).
import { valueIn, type RateBook, type ViewCurrency } from './convert';
import { lastFullMonths } from './months';
import { SPENDING_KINDS, categoryOf } from './summary';
import type { FinTx } from './types';

/** Key of the limit for all spending together (no category can be called so) */
export const TOTAL = '*';
/** How many earlier months tell what usually happens */
const TYPICAL_MONTHS = 3;

export type Budgets = {
  /** The limits are in this currency; another view currency is converted at today's rate */
  currency: ViewCurrency;
  /** Category (or TOTAL) → limit for a month */
  limits: Record<string, number>;
};
export const BUDGETS_KEY = 'moneyBudgets';

export function readBudgets(value: unknown): Budgets {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const limits: Record<string, number> = {};
  if (typeof v['limits'] === 'object' && v['limits'] !== null) {
    for (const [k, n] of Object.entries(v['limits'])) {
      if (typeof n === 'number' && Number.isFinite(n) && n > 0) limits[k] = n;
    }
  }
  return { currency: v['currency'] === 'USD' ? 'USD' : 'RUB', limits };
}

const daysIn = (month: string) =>
  new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();

/** Net spending by category (and TOTAL) on the days of a month from `fromDay` on. */
function spentBy(
  txs: readonly FinTx[],
  month: string,
  view: ViewCurrency,
  book: RateBook,
  fromDay = 1,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of txs) {
    if (!t.date.startsWith(month) || !SPENDING_KINDS.has(t.kind)) continue;
    if (Number(t.date.slice(8)) < fromDay) continue;
    const value = -(valueIn(t, view, book) ?? 0);
    for (const key of [categoryOf(t), TOTAL]) out.set(key, (out.get(key) ?? 0) + value);
  }
  return out;
}

export type BudgetRow = {
  category: string;
  limit: number;
  spent: number;
  /** Negative: over the limit */
  left: number;
  /** Expected at the end of the month; undefined for a finished one */
  forecast?: number;
  /** What may be spent on each remaining day */
  perDay?: number;
  status: 'ok' | 'risk' | 'over';
};

export type BudgetMonth = {
  rows: BudgetRow[];
  /** Stored limit × factor = shown limit; undefined: no rate between the two currencies */
  factor?: number;
  /** Days of the month without data yet */
  daysLeft: number;
  /** The last day with data in the month */
  asOf?: string;
  /** How many full months the forecast is based on; 0: the pace of this month */
  typicalMonths: number;
};

/**
 * How the limits hold in a month ('YYYY-MM'). `newest`: the last day with any data.
 * Forecast = spent + what the last full months usually spend on the days still ahead: rent paid on
 * the 2nd is not multiplied. Without full months: the same pace to the end.
 */
export function budgetMonth(
  txs: readonly FinTx[],
  month: string,
  budgets: Budgets,
  view: ViewCurrency,
  book: RateBook,
  nowBook: RateBook,
  coverage: { oldest?: string; newest?: string },
  newest: string | undefined,
  today: string,
): BudgetMonth {
  const days = daysIn(month);
  const started = newest !== undefined && newest.slice(0, 7) >= month;
  const finished = started && (newest.slice(0, 7) > month || Number(newest.slice(8)) >= days);
  const day = finished ? days : started ? Number(newest.slice(8)) : 0;
  const daysLeft = days - day;
  const spent = spentBy(txs, month, view, book);
  const typical =
    coverage.oldest && coverage.newest
      ? lastFullMonths(coverage.oldest, coverage.newest, month, TYPICAL_MONTHS)
      : [];
  const rest = typical.map((m) => spentBy(txs, m, view, book, day + 1));

  const rub = nowBook.usdPer('RUB', today);
  const factor =
    budgets.currency === view ? 1 : rub === undefined ? undefined : view === 'USD' ? rub : 1 / rub;
  if (factor === undefined) return { rows: [], daysLeft, typicalMonths: typical.length };

  const rows = Object.entries(budgets.limits).map(([category, stored]): BudgetRow => {
    const limit = stored * factor;
    const now = spent.get(category) ?? 0;
    const row: BudgetRow = {
      category,
      limit,
      spent: now,
      left: limit - now,
      status: now > limit ? 'over' : 'ok',
    };
    if (daysLeft > 0) {
      const ahead =
        rest.length > 0
          ? rest.reduce((s, m) => s + Math.max(0, m.get(category) ?? 0), 0) / rest.length
          : day > 0
            ? (now / day) * daysLeft
            : 0;
      row.forecast = Math.max(0, now) + ahead;
      row.perDay = Math.max(0, row.left) / daysLeft;
      if (row.status === 'ok' && row.forecast > limit) row.status = 'risk';
    }
    return row;
  });
  rows.sort(
    (a, b) =>
      Number(b.category === TOTAL) - Number(a.category === TOTAL) ||
      b.spent / b.limit - a.spent / a.limit,
  );
  return {
    rows,
    factor,
    daysLeft,
    typicalMonths: typical.length,
    ...(day > 0 ? { asOf: `${month}-${String(day).padStart(2, '0')}` } : {}),
  };
}

/** What the forecast stands on, in words: «Прогноз: потрачено …». */
export function forecastBasis(months: number): string {
  if (months === 0) return 'в том же темпе до конца месяца (полных месяцев с данными ещё нет)';
  if (months === 1) return 'плюс то, что ушло в эти же дни за последний полный месяц';
  return `плюс то, что обычно уходит в оставшиеся дни (по последним ${months === 2 ? 'двум' : 'трём'} полным месяцам)`;
}

/** Up to a number that is easy to remember: 12 340 → 13 000, 1 730 → 1 800, 43 → 45. */
export function roundLimit(value: number): number {
  if (!(value > 0)) return 0;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 1);
  const nice = value / step < 20 ? step : 5 * step;
  return Math.ceil(value / nice - 1e-9) * nice;
}

const SUGGESTED = 8;
/** A category smaller than this share of the spending does not need a limit of its own */
const MIN_SHARE = 0.02;

/** Limits by what was usually spent: the average of the last full months, rounded up. */
export function suggestLimits(
  txs: readonly FinTx[],
  view: ViewCurrency,
  book: RateBook,
  coverage: { oldest?: string; newest?: string },
): Record<string, number> {
  if (!coverage.oldest || !coverage.newest) return {};
  const months = lastFullMonths(coverage.oldest, coverage.newest, '9999-12', TYPICAL_MONTHS);
  if (months.length === 0) return {};
  const sums = new Map<string, number>();
  for (const m of months) {
    for (const [k, v] of spentBy(txs, m, view, book)) sums.set(k, (sums.get(k) ?? 0) + v);
  }
  const total = (sums.get(TOTAL) ?? 0) / months.length;
  if (!(total > 0)) return {};
  const top = [...sums]
    .map(([category, sum]) => ({ category, mean: sum / months.length }))
    .filter((x) => x.category !== TOTAL && x.mean >= total * MIN_SHARE)
    .sort((a, b) => b.mean - a.mean)
    .slice(0, SUGGESTED);
  return Object.fromEntries([
    [TOTAL, roundLimit(total)],
    ...top.map((x) => [x.category, roundLimit(x.mean)] as const),
  ]);
}
