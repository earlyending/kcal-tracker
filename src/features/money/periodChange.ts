import { coversStart, periodRange, previousRange, type Period } from '../../lib/finance/period';
import { changePercent, periodTotals } from '../../lib/finance/summary';
import type { TxContext } from './TxList';
import { coverage, type MoneyData } from './useMoney';
import { comparedWith } from './words';

/** How much was spent against the same days of the period before; undefined: nothing to compare with. */
export function periodChange(
  data: MoneyData,
  period: Period,
  ctx: Pick<TxContext, 'currency' | 'book'>,
  today: string,
): { percent: number; than: string } | undefined {
  const { oldest, newest } = coverage(data.txs);
  const { from, to } = periodRange(period);
  const previous = previousRange(period, newest);
  // the statements have not reached this period yet, or do not cover the one before
  if (!previous || !coversStart(previous.from, oldest)) return undefined;
  if (newest === undefined || newest < (from ?? '')) return undefined;
  const spent = (a?: string, b?: string) =>
    periodTotals(data.txs, ctx.currency, ctx.book, a, b).spent;
  const percent = changePercent(spent(from, to), spent(previous.from, previous.to));
  if (percent === undefined || Math.abs(percent) < 1) return undefined;
  return { percent, than: comparedWith(period, previous, today) };
}
