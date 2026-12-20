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

/** First and last day of the month that contains `date`. */
export function monthRange(date: string): { from: string; to: string } {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const last = new Date(y, m, 0).getDate();
  const mm = String(m).padStart(2, '0');
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` };
}
