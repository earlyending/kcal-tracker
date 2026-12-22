// Operations written by hand between two packages. They live in an account of their own, which no
// package can touch (docs/FINANCE_MATH.md §10).
import { daysBetween } from '../date';
import type { FinAccount, FinKind, FinTx } from '../finance/types';
import type { TrackerDB } from './db';
import { newId } from './diaryRepo';

export const MANUAL_ACCOUNT = 'tracker-manual';
export const MANUAL_IMPORT = 'manual';

const account = (now: number): FinAccount => ({
  id: MANUAL_ACCOUNT,
  name: 'Записано вручную',
  kind: 'cash',
  currency: 'RUB',
  updatedAt: now,
});

export type ManualInput = {
  date: string;
  time?: string;
  /** Always positive: the sign follows the kind */
  amount: number;
  currency: string;
  kind: Extract<FinKind, 'expense' | 'income'>;
  category?: string;
  counterparty?: string;
  note?: string;
};

/** Adds a manual operation, or replaces the one with this id. */
export async function saveManual(
  db: TrackerDB,
  input: ManualInput,
  id: string = newId(),
  now = Date.now(),
): Promise<FinTx> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error(`Invalid amount: ${input.amount}`);
  }
  const { amount, ...rest } = input;
  const tx: FinTx = {
    ...rest,
    id,
    account: MANUAL_ACCOUNT,
    amount: input.kind === 'expense' ? -amount : amount,
    importId: MANUAL_IMPORT,
  };
  await db.transaction('rw', db.finTx, db.finAccounts, async () => {
    if (!(await db.finAccounts.get(MANUAL_ACCOUNT))) await db.finAccounts.put(account(now));
    await db.finTx.put(tx);
  });
  return tx;
}

/** Deletes manual operations; the account goes with the last one. */
export async function deleteManual(db: TrackerDB, ids: string[]): Promise<FinTx[]> {
  return db.transaction('rw', db.finTx, db.finAccounts, async () => {
    const found = (await db.finTx.bulkGet(ids)).filter((t) => t?.account === MANUAL_ACCOUNT);
    await db.finTx.bulkDelete(found.map((t) => (t as FinTx).id));
    const left = await db.finTx
      .where('[account+date]')
      .between([MANUAL_ACCOUNT, ''], [MANUAL_ACCOUNT, '\uffff'])
      .count();
    if (left === 0) await db.finAccounts.delete(MANUAL_ACCOUNT);
    return found as FinTx[];
  });
}

export async function restoreManual(db: TrackerDB, txs: FinTx[], now = Date.now()): Promise<void> {
  if (txs.length === 0) return;
  await db.transaction('rw', db.finTx, db.finAccounts, async () => {
    if (!(await db.finAccounts.get(MANUAL_ACCOUNT))) await db.finAccounts.put(account(now));
    await db.finTx.bulkPut(txs);
  });
}

/** A bank may book a purchase this many days later than it was made */
const TWIN_DAYS = 3;

/** Manual operations that a package brings too: the same sum within a few days, one for one. */
export function manualTwins(
  manual: readonly FinTx[],
  incoming: readonly Pick<FinTx, 'date' | 'amount' | 'currency'>[],
): FinTx[] {
  const pool = [...incoming];
  return manual.filter((m) => {
    let best = -1;
    let bestGap = TWIN_DAYS + 1;
    pool.forEach((t, i) => {
      if (t.currency !== m.currency || Math.abs(t.amount - m.amount) > 0.005) return;
      const gap = Math.abs(daysBetween(m.date, t.date));
      if (gap < bestGap) [best, bestGap] = [i, gap];
    });
    if (best >= 0) pool.splice(best, 1);
    return best >= 0;
  });
}
