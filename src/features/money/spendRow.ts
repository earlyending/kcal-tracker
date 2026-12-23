// The large row of «Траты» and the short rows of its categories: one segment is the same sum in both.
import { countSegments, rowLength, wholeShares } from '../../lib/segments';
import type { CategoryRow } from '../../lib/finance/summary';

/** The largest categories keep their colours, the small ones stand together as «Другое». */
export const TOP = 3;
/** A short row must fit beside the sum on a 320 px screen. */
export const LONGEST_SHORT = 24;

export type SpendRow = {
  /** Sums of the top categories and of «Другое»; together exactly what was spent */
  values: number[];
  /** Whole percent of every category, in the order given; make 100 */
  shares: number[];
  /** Percent of «Другое» */
  rest: number;
  /** Segments of every category in the list */
  short: number[];
  /** Length of the row up to the limit */
  length?: number;
};

/** `spent`: with the refunds, so it may be less than the sum of the categories. */
export function spendRow(
  rows: readonly Pick<CategoryRow, 'total'>[],
  spent: number,
  limit?: number,
): SpendRow {
  const sums = rows.map((r) => Math.max(0, r.total));
  const all = sums.reduce((a, v) => a + v, 0);
  const top = sums.slice(0, TOP);
  const topSum = top.reduce((a, v) => a + v, 0);
  // refunds make «Другое» shorter first, then everything
  const fit = topSum > spent && topSum > 0 ? Math.max(0, spent) / topSum : 1;
  const values = [...top.map((v) => v * fit), Math.max(0, spent - topSum)];
  const shares = wholeShares(sums);

  const length = limit === undefined ? undefined : rowLength(limit);
  const { each } = countSegments(values, { goal: limit, length, grow: true });
  const lit = each.reduce((a, v) => a + v, 0);
  const perSum = spent > 0 ? lit / spent : 0;
  const raw = sums.map((v, i) => (i < TOP ? (each[i] ?? 0) : v * perSum));
  const squeeze = Math.min(1, LONGEST_SHORT / Math.max(1, ...raw));
  return {
    values,
    shares,
    rest: all > 0 ? 100 - shares.slice(0, TOP).reduce((a, v) => a + v, 0) : 0,
    short: raw.map((v, i) => ((sums[i] ?? 0) > 0 ? Math.max(1, Math.round(v * squeeze)) : 0)),
    ...(length === undefined ? {} : { length }),
  };
}
