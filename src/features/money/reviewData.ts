import {
  REVIEW,
  reviewMonth,
  type Review,
  type ReviewInput,
  type ReviewRow,
} from '../../lib/finance/review';
import type { ViewCurrency } from '../../lib/finance/convert';
import { coverage, type MoneyData } from './useMoney';

/** What the review reads: the same operations, rates and limits as the other money screens. */
export function reviewInput(
  data: MoneyData,
  month: string,
  view: ViewCurrency,
  today: string,
): ReviewInput {
  return {
    txs: data.txs,
    month,
    view,
    book: data.book,
    nowBook: data.nowBook,
    coverage: coverage(data.txs),
    hiddenRecurring: data.hiddenRecurring,
    budgets: data.budgets,
    today,
  };
}

const monthBefore = (month: string) => {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 2;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
};

/**
 * The month that can be judged: the newest one, in its first days the finished one before it
 * (FINANCE_MATH §13: nothing is judged before the 10th).
 */
export function reviewedMonth({
  oldest,
  newest,
}: {
  oldest?: string;
  newest?: string;
}): string | undefined {
  if (!oldest || !newest) return undefined;
  const month = newest.slice(0, 7);
  if (Number(newest.slice(8)) >= REVIEW.fromDay) return month;
  const before = monthBefore(month);
  return before >= oldest.slice(0, 7) ? before : month;
}

export const reviewOf = (
  data: MoneyData,
  month: string,
  view: ViewCurrency,
  today: string,
): Review | undefined => reviewMonth(reviewInput(data, month, view, today));

/** Dearer than in every compared month. */
export const muchOf = (r: Review): ReviewRow[] => r.rows.filter((x) => x.kind === 'many');
/** The dearest of the compared months: the base of all numbers of a row. */
export const topOf = (r: ReviewRow) => Math.max(0, ...r.cells.map((c) => c.sum));
