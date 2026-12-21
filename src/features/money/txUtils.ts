import { KIND_LABEL } from '../../lib/finance/money';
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
