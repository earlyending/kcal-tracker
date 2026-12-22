// Spending and earnings by month for the chart (docs/FINANCE_MATH.md §7).
import { valueIn, type RateBook, type ViewCurrency } from './convert';
import type { Period } from './period';
import { SPENDING_KINDS } from './summary';
import type { FinTx } from './types';

export const MONTHS_SHOWN = 12;
/** A statement that starts or ends this many days inside a month still covers the whole month */
const EDGE_DAYS = 3;

export type MonthTotals = { month: string; spent: number; earned: number };

const indexOf = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
const monthOf = (index: number) =>
  `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;

/**
 * Months ('YYYY-MM') of the chart: a year shows its own months; a month or all time shows the last
 * 12, or the earlier dozen that holds the chosen month. Never outside of the saved operations.
 */
export function chartMonths(p: Period, oldest: string, newest: string): string[] {
  const first = indexOf(oldest);
  const last = indexOf(newest);
  let start = last - MONTHS_SHOWN + 1;
  let end = last;
  if (p.kind === 'year') {
    start = p.year * 12;
    end = start + 11;
  } else if (p.kind === 'month') {
    const chosen = p.year * 12 + p.month - 1;
    end = last - Math.max(0, Math.floor((last - chosen) / MONTHS_SHOWN)) * MONTHS_SHOWN;
    start = end - MONTHS_SHOWN + 1;
  }
  const out: string[] = [];
  for (let i = Math.max(start, first); i <= Math.min(end, last); i++) out.push(monthOf(i));
  return out;
}

export function monthlyTotals(
  txs: readonly FinTx[],
  months: readonly string[],
  target: ViewCurrency,
  book: RateBook,
): MonthTotals[] {
  const rows = new Map(months.map((month) => [month, { month, spent: 0, earned: 0 }]));
  for (const t of txs) {
    const row = rows.get(t.date.slice(0, 7));
    const spending = SPENDING_KINDS.has(t.kind);
    if (!row || (!spending && t.kind !== 'income')) continue;
    const value = valueIn(t, target, book) ?? 0;
    if (spending) row.spent -= value;
    else row.earned += value;
  }
  return [...rows.values()];
}

export type MonthlyAverage = { spent: number; earned: number; months: number };

/** Months that the data covers from edge to edge. */
function fullMonths<T extends { month: string }>(
  rows: readonly T[],
  oldest: string,
  newest: string,
): T[] {
  const lastDay = new Date(Number(newest.slice(0, 4)), Number(newest.slice(5, 7)), 0).getDate();
  const cutStart = Number(oldest.slice(8)) > 1 + EDGE_DAYS ? oldest.slice(0, 7) : undefined;
  const cutEnd = Number(newest.slice(8)) < lastDay - EDGE_DAYS ? newest.slice(0, 7) : undefined;
  return rows.filter((r) => r.month !== cutStart && r.month !== cutEnd);
}

/** The last `count` fully covered months before the month `before`, oldest first. */
export function lastFullMonths(
  oldest: string,
  newest: string,
  before: string,
  count: number,
): string[] {
  const rows: { month: string }[] = [];
  for (let i = indexOf(oldest); i <= indexOf(newest); i++) {
    if (monthOf(i) < before) rows.push({ month: monthOf(i) });
  }
  return fullMonths(rows, oldest, newest)
    .slice(-count)
    .map((r) => r.month);
}

function averageOf(full: readonly MonthTotals[]): MonthlyAverage {
  const mean = (key: 'spent' | 'earned') => full.reduce((s, r) => s + r[key], 0) / full.length;
  return { spent: mean('spent'), earned: mean('earned'), months: full.length };
}

/** Average of the full months of the chart; undefined for fewer than two. */
export function monthlyAverage(
  rows: readonly MonthTotals[],
  oldest: string,
  newest: string,
): MonthlyAverage | undefined {
  const full = fullMonths(rows, oldest, newest);
  return full.length < 2 ? undefined : averageOf(full);
}

/** Average of the last `count` full months (fewer when there are fewer): «how I live now». */
export function recentAverage(
  txs: readonly FinTx[],
  oldest: string,
  newest: string,
  count: number,
  target: ViewCurrency,
  book: RateBook,
): MonthlyAverage | undefined {
  const last = indexOf(newest);
  const months: string[] = [];
  for (let i = Math.max(indexOf(oldest), last - count); i <= last; i++) months.push(monthOf(i));
  const full = fullMonths(monthlyTotals(txs, months, target, book), oldest, newest).slice(-count);
  return full.length === 0 ? undefined : averageOf(full);
}

/** Share of the income that was not spent, in %; negative: more was spent than earned. */
export function savingsRate(spent: number, earned: number): number | undefined {
  return earned > 0 ? ((earned - spent) / earned) * 100 : undefined;
}

/**
 * Biggest purchases first. A purchase that was refunded in full (same recipient, currency and
 * amount, on the same day or later) is not one of them.
 */
export function topSpending(
  txs: readonly FinTx[],
  target: ViewCurrency,
  book: RateBook,
  from?: string,
  to?: string,
): FinTx[] {
  const refunds = txs.filter((t) => t.kind === 'refund');
  return txs
    .filter((t) => t.kind === 'expense' && (!from || t.date >= from) && (!to || t.date <= to))
    .map((t) => ({ t, value: -(valueIn(t, target, book) ?? 0) }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value || b.t.date.localeCompare(a.t.date))
    .map((x) => x.t)
    .filter((t) => {
      const i = refunds.findIndex(
        (r) =>
          r.counterparty === t.counterparty &&
          r.category === t.category &&
          r.currency === t.currency &&
          r.date >= t.date &&
          Math.abs(r.amount + t.amount) < 0.005 * Math.abs(t.amount),
      );
      if (i >= 0) refunds.splice(i, 1); // one refund cancels one purchase
      return i < 0;
    });
}
