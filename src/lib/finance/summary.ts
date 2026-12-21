// Spent / earned over a period (docs/FINANCE_MATH.md §2).
import { valueIn, type RateBook, type ViewCurrency } from './convert';
import type { FinKind, FinTx } from './types';

/** Kinds that count as spending: the purchase, the fee and a refund that gives money back. */
export const SPENDING_KINDS: ReadonlySet<FinKind> = new Set(['expense', 'fee', 'refund']);

export type PeriodTotals = {
  /** Money spent: positive number (purchases + fees − refunds) */
  spent: number;
  /** Money earned: positive number */
  earned: number;
  /** earned − spent */
  net: number;
  /** Operations that count but could not be converted (no rate): left out of the sums */
  unconverted: number;
  /** Operations in the period that count as spending or earnings */
  counted: number;
};

/** Sums of operations with `from <= date <= to` (both 'YYYY-MM-DD', both optional). */
export function periodTotals(
  txs: FinTx[],
  target: ViewCurrency,
  book: RateBook,
  from?: string,
  to?: string,
): PeriodTotals {
  let spent = 0;
  let earned = 0;
  let unconverted = 0;
  let counted = 0;
  for (const t of txs) {
    if ((from && t.date < from) || (to && t.date > to)) continue;
    const spending = SPENDING_KINDS.has(t.kind);
    if (!spending && t.kind !== 'income') continue;
    counted++;
    const value = valueIn(t, target, book);
    if (value === undefined) {
      unconverted++;
      continue;
    }
    if (spending) spent -= value;
    else earned += value;
  }
  return { spent, earned, net: earned - spent, unconverted, counted };
}

export const NO_CATEGORY = 'Без категории';

/** Category of an operation for the breakdown: a fee without one is «Комиссии». */
export function categoryOf(t: FinTx): string {
  return t.category ?? (t.kind === 'fee' ? 'Комиссии' : NO_CATEGORY);
}

export type CategoryRow = {
  category: string;
  /** Positive: money spent (purchases − refunds) or earned in this category */
  total: number;
  /** Operations of the category in the period (refunds included) */
  count: number;
  /** total / sum of all positive totals, 0…1 */
  share: number;
};

/**
 * Spending or earnings by category (FINANCE_MATH §4): a refund lowers its own category,
 * biggest first. Categories that net to zero or less (fully refunded) go last with share 0.
 */
export function categoryBreakdown(
  txs: FinTx[],
  side: 'spending' | 'income',
  target: ViewCurrency,
  book: RateBook,
  from?: string,
  to?: string,
): { rows: CategoryRow[]; total: number; unconverted: number } {
  const sums = new Map<string, { total: number; count: number }>();
  let unconverted = 0;
  for (const t of txs) {
    if ((from && t.date < from) || (to && t.date > to)) continue;
    const counts = side === 'spending' ? SPENDING_KINDS.has(t.kind) : t.kind === 'income';
    if (!counts) continue;
    const value = valueIn(t, target, book);
    const key = categoryOf(t);
    const row = sums.get(key) ?? { total: 0, count: 0 };
    row.count++;
    if (value === undefined) unconverted++;
    else row.total += side === 'spending' ? -value : value;
    sums.set(key, row);
  }
  const positive = [...sums.values()].reduce((s, r) => s + Math.max(0, r.total), 0);
  const rows = [...sums.entries()]
    .map(([category, r]) => ({
      category,
      total: r.total,
      count: r.count,
      share: positive > 0 ? Math.max(0, r.total) / positive : 0,
    }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category, 'ru'));
  return { rows, total: rows.reduce((s, r) => s + r.total, 0), unconverted };
}

/** Change against the previous period in %, or undefined when there was nothing to compare with. */
export function changePercent(current: number, previous: number): number | undefined {
  if (!(previous > 0)) return undefined;
  return ((current - previous) / previous) * 100;
}
