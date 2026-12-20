// «Деньги»: saving a package from Claude, showing what it will change, undoing the last one.
// Rules: docs/FINANCE_MATH.md §1 (the package is the full truth for each account within its period).
import { makeRateBook, type RateBook } from '../finance/convert';
import type { FinancePackage, PackagePeriod } from '../finance/pkg';
import type { FinAccount, FinImport, FinSnapshot, FinTx } from '../finance/types';
import type { TrackerDB } from './db';
import { newId } from './diaryRepo';

export type ImportPlanAccount = {
  account: string;
  name: string;
  /** Period that the package replaces for this account (no period: only balances) */
  period?: { from: string; to: string };
  added: number;
  removed: number;
  kept: number;
  isNew: boolean;
};

export type ImportPlan = {
  accounts: ImportPlanAccount[];
  added: number;
  removed: number;
  kept: number;
  balances: number;
  rates: number;
  warnings: string[];
};

/** The same operation in two packages: same day, same amount, same currency. */
function fingerprint(t: Pick<FinTx, 'date' | 'amount' | 'currency'>): string {
  return `${t.date}|${Math.round(t.amount * 1e8) / 1e8}|${t.currency}`;
}

function txInPeriod(db: TrackerDB, p: PackagePeriod) {
  return db.finTx
    .where('[account+date]')
    .between([p.account, p.from], [p.account, p.to], true, true);
}

/**
 * What saving the package would do: per account, how many operations are new, how many
 * disappear (they were saved before but are not in the new package) and how many stay.
 * Matching is by day + amount + currency, counting repeats (two equal coffees on one day stay two).
 */
export async function planImport(db: TrackerDB, pkg: FinancePackage): Promise<ImportPlan> {
  const known = new Set((await db.finAccounts.toArray()).map((a) => a.id));
  const rows: ImportPlanAccount[] = [];
  for (const acc of pkg.accounts) {
    const period = pkg.periods.find((p) => p.account === acc.id);
    const row: ImportPlanAccount = {
      account: acc.id,
      name: acc.name,
      added: 0,
      removed: 0,
      kept: 0,
      isNew: !known.has(acc.id),
    };
    if (period) {
      row.period = { from: period.from, to: period.to };
      const existing = new Map<string, number>();
      for (const t of await txInPeriod(db, period).toArray()) {
        const f = fingerprint(t);
        existing.set(f, (existing.get(f) ?? 0) + 1);
      }
      for (const t of pkg.transactions) {
        if (t.account !== acc.id) continue;
        const f = fingerprint(t);
        const left = existing.get(f) ?? 0;
        if (left > 0) {
          existing.set(f, left - 1);
          row.kept++;
        } else row.added++;
      }
      for (const left of existing.values()) row.removed += left;
    }
    rows.push(row);
  }
  return {
    accounts: rows,
    added: rows.reduce((s, r) => s + r.added, 0),
    removed: rows.reduce((s, r) => s + r.removed, 0),
    kept: rows.reduce((s, r) => s + r.kept, 0),
    balances: pkg.balances.length,
    rates: pkg.rates.length,
    warnings: pkg.warnings,
  };
}

function finTables(db: TrackerDB) {
  return [db.finAccounts, db.finTx, db.finBalances, db.finRates, db.finImports];
}

/**
 * Saves the package in one transaction (all or nothing). Within each account's period the old
 * operations are replaced by the package's ones; balances and rates are added or replaced by key.
 * Before that, everything is copied into the import record, so it can be undone.
 */
export async function applyImport(
  db: TrackerDB,
  pkg: FinancePackage,
  now = Date.now(),
): Promise<FinImport> {
  return db.transaction('rw', finTables(db), async () => {
    const plan = await planImport(db, pkg);
    const undo: FinSnapshot = {
      accounts: await db.finAccounts.toArray(),
      tx: await db.finTx.toArray(),
      balances: await db.finBalances.toArray(),
      rates: await db.finRates.toArray(),
    };
    // only the newest import can be undone: older snapshots are dropped to save space
    await db.finImports.toCollection().modify((imp) => {
      delete imp.undo;
    });

    const importId = newId();
    for (const p of pkg.periods) await txInPeriod(db, p).delete();
    await db.finTx.bulkAdd(pkg.transactions.map((t): FinTx => ({ ...t, id: newId(), importId })));
    await db.finAccounts.bulkPut(pkg.accounts.map((a): FinAccount => ({ ...a, updatedAt: now })));
    await db.finBalances.bulkPut(
      pkg.balances.map((b) => ({ ...b, id: `${b.account}|${b.asset}|${b.date}`, importId })),
    );
    await db.finRates.bulkPut(
      pkg.rates.map((r) => ({
        ...r,
        id: `${r.currency}|${r.date}`,
        source: 'package' as const,
      })),
    );
    const record: FinImport = {
      id: importId,
      importedAt: now,
      added: plan.added,
      removed: plan.removed,
      kept: plan.kept,
      undo,
      ...(pkg.createdAt ? { packageCreatedAt: pkg.createdAt } : {}),
    };
    await db.finImports.add(record);
    return record;
  });
}

/** Puts back what was there before the newest import. false: there is nothing to undo. */
export async function undoLastImport(db: TrackerDB): Promise<boolean> {
  return db.transaction('rw', finTables(db), async () => {
    const last = await db.finImports.orderBy('importedAt').last();
    if (!last?.undo) return false;
    const { accounts, tx, balances, rates } = last.undo;
    await Promise.all([
      db.finAccounts.clear(),
      db.finTx.clear(),
      db.finBalances.clear(),
      db.finRates.clear(),
    ]);
    await db.finAccounts.bulkAdd(accounts);
    await db.finTx.bulkAdd(tx);
    await db.finBalances.bulkAdd(balances);
    await db.finRates.bulkAdd(rates);
    await db.finImports.delete(last.id);
    return true;
  });
}

export async function lastImport(db: TrackerDB): Promise<FinImport | undefined> {
  return db.finImports.orderBy('importedAt').last();
}

export async function loadRateBook(db: TrackerDB): Promise<RateBook> {
  return makeRateBook(await db.finRates.toArray());
}
