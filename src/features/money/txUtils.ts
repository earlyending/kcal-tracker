import { KIND_LABEL } from '../../lib/finance/money';
import { SPENDING_KINDS } from '../../lib/finance/summary';
import type { FinTx } from '../../lib/finance/types';

/** What a row is called: the counterparty, else the category, else the type. */
export function txTitle(t: FinTx): string {
  return t.counterparty ?? t.category ?? KIND_LABEL[t.kind];
}

/** Newest first; same day by time. */
export function byNewest(a: FinTx, b: FinTx): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return (b.time ?? '').localeCompare(a.time ?? '');
}

/** Categories in use, the most frequent first. */
export function usedCategories(txs: readonly FinTx[]): { spending: string[]; income: string[] } {
  const count = (keep: (t: FinTx) => boolean) => {
    const n = new Map<string, number>();
    for (const t of txs) if (t.category && keep(t)) n.set(t.category, (n.get(t.category) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  };
  return {
    spending: count((t) => SPENDING_KINDS.has(t.kind)),
    income: count((t) => t.kind === 'income'),
  };
}
