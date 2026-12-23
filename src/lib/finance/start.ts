// «Начало учёта»: money before this day is hidden on every screen, but stays in the database
// (docs/FINANCE_MATH.md §12).
import type { FinAccount, FinBalance, FinTx } from './types';

export const START_KEY = 'moneyStart';
/** The owner's decision of 2026-12-23. It works until another date is chosen on the phone. */
export const DEFAULT_START = '2026-11-03';

export type MoneyStart = {
  /** The first day that counts; null: everything is shown */
  from: string | null;
  /** Accounts switched off by hand */
  hidden: string[];
};

export const isStartDate = (v: unknown): v is string =>
  typeof v === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);

export function readStart(value: unknown): MoneyStart {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const { from, hidden } = v;
  return {
    from: from === null || isStartDate(from) ? from : DEFAULT_START,
    hidden: Array.isArray(hidden) ? hidden.filter((id) => typeof id === 'string') : [],
  };
}

export type Visible = {
  accounts: FinAccount[];
  txs: FinTx[];
  balances: FinBalance[];
  /** How many operations are not shown */
  hiddenTxs: number;
  /** Accounts that only have older data: hidden by the date, not by hand */
  outdated: Set<string>;
};

/**
 * What the screens may see. An account stays when it has an operation or a balance since the first
 * day (or no data at all yet). Its older balances stay with it: without a newer one they are
 * still what the account holds.
 */
export function sinceStart(
  accounts: readonly FinAccount[],
  txs: readonly FinTx[],
  balances: readonly FinBalance[],
  { from, hidden }: MoneyStart,
): Visible {
  const off = new Set(hidden);
  const alive = new Set<string>();
  const old = new Set<string>();
  for (const { account, date } of [...txs, ...balances])
    (from === null || date >= from ? alive : old).add(account);
  const outdated = new Set([...old].filter((id) => !alive.has(id)));
  const shown = (id: string) => !off.has(id) && !outdated.has(id);
  const visible = txs.filter((t) => shown(t.account) && (from === null || t.date >= from));
  return {
    accounts: accounts.filter((a) => shown(a.id)),
    txs: visible,
    balances: balances.filter((b) => shown(b.account)),
    hiddenTxs: txs.length - visible.length,
    outdated,
  };
}
