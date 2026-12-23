// The large line of «Траты» and the bars of its categories.
import { wholeShares } from '../../lib/line';
import type { CategoryRow } from '../../lib/finance/summary';

/** The largest categories keep their colours, the small ones stand together as «Другое». */
export const TOP = 3;

export type SpendRow = {
  /** Sums of the top categories and of «Другое»; together exactly what was spent */
  values: number[];
  /** Whole percent of every category, in the order given; make 100 */
  shares: number[];
  /** Percent of «Другое» */
  rest: number;
  /** Bar of every category in the list, percent of the largest one */
  bars: number[];
};

/** `spent`: with the refunds, so it may be less than the sum of the categories. */
export function spendRow(rows: readonly Pick<CategoryRow, 'total'>[], spent: number): SpendRow {
  const sums = rows.map((r) => Math.max(0, r.total));
  const all = sums.reduce((a, v) => a + v, 0);
  const top = sums.slice(0, TOP);
  const topSum = top.reduce((a, v) => a + v, 0);
  // refunds make «Другое» shorter first, then everything
  const fit = topSum > spent && topSum > 0 ? Math.max(0, spent) / topSum : 1;
  const values = [...top.map((v) => v * fit), Math.max(0, spent - topSum)];
  const shares = wholeShares(sums);

  const largest = Math.max(0, ...sums);
  return {
    values,
    shares,
    rest: all > 0 ? 100 - shares.slice(0, TOP).reduce((a, v) => a + v, 0) : 0,
    bars: sums.map((v) => (largest > 0 ? (v / largest) * 100 : 0)),
  };
}
