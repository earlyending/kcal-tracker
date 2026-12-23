// «Деньги»: saving a package from Claude, showing what it will change, undoing the last one.
// Rules: docs/FINANCE_MATH.md §1 (the package is the full truth for each account within its period).
import { makeRateBook, USD_STABLE, type RateBook } from '../finance/convert';
import { coveredBy, type FinancePackage, type PackageTx } from '../finance/pkg';
import type { FinAccount, FinImport, FinRate, FinSnapshot, FinTx } from '../finance/types';
import { formatShortDate, localDateString } from '../date';
import type { TrackerDB } from './db';
import { newId } from './diaryRepo';
import { MANUAL_ACCOUNT, manualTwins } from './manualRepo';

export type ImportPlanAccount = {
  account: string;
  name: string;
  /** Periods that the package replaces for this account (none: only balances) */
  periods: { from: string; to: string }[];
  added: number;
  removed: number;
  /** Of them: spam and small change that the new package leaves out on purpose */
  dust: number;
  /** First and last day of the operations that disappear */
  removedDates?: { from: string; to: string };
  kept: number;
  /** The same operation, but its type or category is another one now */
  changed: number;
  isNew: boolean;
};

export type ImportPlan = {
  accounts: ImportPlanAccount[];
  added: number;
  removed: number;
  dust: number;
  kept: number;
  changed: number;
  balances: number;
  rates: number;
  warnings: string[];
  /** Probably a mistake in the package: saving asks once more */
  risks: string[];
  /** Operations written by hand that the package brings too */
  twins: FinTx[];
};

type Comparable = Pick<FinTx, 'date' | 'amount' | 'currency' | 'kind' | 'category'>;

/** The same operation in two packages: same day, same amount, same currency. */
function fingerprint(t: Comparable): string {
  return `${t.date}|${Math.round(t.amount * 1e8) / 1e8}|${t.currency}`;
}

const meaning = (t: Comparable) => `${fingerprint(t)}|${t.kind}|${t.category ?? ''}`;

/** Pairs up equal operations, counting repeats; exact pairs (type and category too) go first. */
function match(saved: FinTx[], incoming: PackageTx[]) {
  let left = [...saved];
  let rest = [...incoming];
  const pair = (keyOf: (t: Comparable) => string): FinTx[] => {
    const byKey = new Map<string, FinTx[]>();
    for (const t of left) byKey.set(keyOf(t), [...(byKey.get(keyOf(t)) ?? []), t]);
    const paired: FinTx[] = [];
    rest = rest.filter((t) => {
      const found = byKey.get(keyOf(t))?.shift();
      if (found) paired.push(found);
      return !found;
    });
    const used = new Set(paired);
    left = left.filter((t) => !used.has(t));
    return paired;
  };
  const kept = pair(meaning);
  const changed = pair(fingerprint);
  return { kept, changed, added: rest, gone: left };
}

/** What the package does to one account: which saved operations it replaces and with what. */
async function compareAccount(db: TrackerDB, pkg: FinancePackage, account: string) {
  const periods = pkg.periods.filter((p) => p.account === account);
  const incoming = pkg.transactions.filter((t) => t.account === account);
  const saved = await db.finTx
    .where('[account+date]')
    .between([account, ''], [account, '\uffff'])
    .toArray();
  const inside = match(
    saved.filter((t) => coveredBy(periods, t)),
    incoming.filter((t) => coveredBy(periods, t)),
  );
  // outside of the periods the package is not the full truth: nothing is removed there
  const outside = match(
    saved.filter((t) => !coveredBy(periods, t)),
    incoming.filter((t) => !coveredBy(periods, t)),
  );
  return {
    periods,
    saved,
    incoming,
    added: inside.added.length + outside.added.length,
    kept: inside.kept.length + outside.kept.length,
    changed: inside.changed.length + outside.changed.length,
    gone: inside.gone,
    /** Saved operations that the package's ones take the place of */
    replaced: [
      ...inside.kept,
      ...inside.changed,
      ...inside.gone,
      ...outside.kept,
      ...outside.changed,
    ],
  };
}

/** The instructions for Claude leave out dust, spam and gas below this many dollars (FINANCE_MATH §1) */
const DUST_USD = 0.3;
const isDust = (t: FinTx) => {
  const usd = t.usd ?? (USD_STABLE.has(t.currency) ? t.amount : undefined);
  return usd !== undefined && Math.abs(usd) < DUST_USD;
};

/** Fewer disappearing operations than this are usual (cancelled holds and the like) */
const MANY_REMOVED = 10;
/** A new account with this many operations of a saved one is probably the same account */
const LOOKALIKE_MIN = 3;

/**
 * What saving the package would do: per account, how many operations are new, how many
 * disappear (they were saved before but are not in the new package) and how many stay.
 * Matching is by day + amount + currency, counting repeats (two equal coffees on one day stay two).
 */
export async function planImport(
  db: TrackerDB,
  pkg: FinancePackage,
  today = localDateString(),
): Promise<ImportPlan> {
  const known = (await db.finAccounts.toArray()).filter((a) => a.id !== MANUAL_ACCOUNT);
  const knownIds = new Set(known.map((a) => a.id));
  const rows: ImportPlanAccount[] = [];
  const risks: string[] = [];
  for (const acc of pkg.accounts) {
    const c = await compareAccount(db, pkg, acc.id);
    const isNew = !knownIds.has(acc.id);
    const goneDates = c.gone.map((t) => t.date).sort();
    // an older package may hold hundreds of spam receipts: only what is worth something is a risk
    const lost = c.gone.filter((t) => !isDust(t));
    const lostDates = lost.map((t) => t.date).sort();
    const removedDates = goneDates[0]
      ? { from: goneDates[0], to: goneDates.at(-1) as string }
      : undefined;
    rows.push({
      account: acc.id,
      name: acc.name,
      periods: c.periods.map(({ from, to }) => ({ from, to })),
      added: c.added,
      removed: c.gone.length,
      dust: c.gone.length - lost.length,
      ...(removedDates ? { removedDates } : {}),
      kept: c.kept,
      changed: c.changed,
      isNew,
    });
    if (
      lostDates[0] &&
      (lost.length >= MANY_REMOVED || lost.length > c.added + c.kept + c.changed)
    ) {
      risks.push(
        `Со счёта «${acc.name}» исчезнет операций: ${lost.length} (${formatShortDate(lostDates[0], today)} – ${formatShortDate(lostDates.at(-1) as string, today)}). В новом пакете их нет.`,
      );
    }
    if (isNew && c.incoming.length >= LOOKALIKE_MIN) {
      for (const other of known) {
        const twin = match(
          await db.finTx
            .where('[account+date]')
            .between([other.id, ''], [other.id, '\uffff'])
            .toArray(),
          c.incoming,
        );
        const same = twin.kept.length + twin.changed.length;
        if (same >= LOOKALIKE_MIN && same * 2 >= c.incoming.length) {
          risks.push(
            `Новый счёт «${acc.name}» похож на сохранённый «${other.name}»: одинаковых операций ${same}. Если это один и тот же счёт, траты удвоятся. Попросите Claude писать id «${other.id}».`,
          );
        }
      }
    }
  }
  const sum = (key: 'added' | 'removed' | 'dust' | 'kept' | 'changed') =>
    rows.reduce((total, r) => total + r[key], 0);
  return {
    accounts: rows,
    added: sum('added'),
    removed: sum('removed'),
    dust: sum('dust'),
    kept: sum('kept'),
    changed: sum('changed'),
    balances: pkg.balances.length,
    rates: pkg.rates.length,
    warnings: pkg.warnings,
    risks,
    twins: manualTwins(await manualOperations(db), pkg.transactions),
  };
}

function manualOperations(db: TrackerDB): Promise<FinTx[]> {
  return db.finTx
    .where('[account+date]')
    .between([MANUAL_ACCOUNT, ''], [MANUAL_ACCOUNT, '\uffff'])
    .toArray();
}

/** Rates of the package and from the internet live side by side: one must not replace the other. */
export function rateId(r: Pick<FinRate, 'currency' | 'date' | 'source'>): string {
  return `${r.currency}|${r.date}${r.source === 'online' ? '|online' : ''}`;
}

const isPackageRate = (r: FinRate) => r.source !== 'online';

function finTables(db: TrackerDB) {
  return [db.finAccounts, db.finTx, db.finBalances, db.finRates, db.finImports];
}

/**
 * Saves the package in one transaction (all or nothing). Within each account's periods the old
 * operations are replaced by the package's ones, outside of them only equal operations are; balances
 * and rates are added or replaced by key. Manual operations stay, except repeats (`removeTwins`).
 * Before that, everything is copied into the import record, so it can be undone.
 */
export async function applyImport(
  db: TrackerDB,
  pkg: FinancePackage,
  now = Date.now(),
  { removeTwins = false }: { removeTwins?: boolean } = {},
): Promise<FinImport> {
  return db.transaction('rw', finTables(db), async () => {
    const plan = await planImport(db, pkg);
    const undo: FinSnapshot = {
      accounts: await db.finAccounts.toArray(),
      tx: await db.finTx.toArray(),
      balances: await db.finBalances.toArray(),
      rates: await db.finRates.filter(isPackageRate).toArray(),
    };
    // only the newest import can be undone: older snapshots are dropped to save space
    await db.finImports.toCollection().modify((imp) => {
      delete imp.undo;
    });

    const importId = newId();
    for (const acc of pkg.accounts) {
      const { replaced } = await compareAccount(db, pkg, acc.id);
      await db.finTx.bulkDelete(replaced.map((t) => t.id));
    }
    const twins = removeTwins ? plan.twins.map((t) => t.id) : [];
    await db.finTx.bulkDelete(twins);
    await db.finTx.bulkAdd(pkg.transactions.map((t): FinTx => ({ ...t, id: newId(), importId })));
    await db.finAccounts.bulkPut(pkg.accounts.map((a): FinAccount => ({ ...a, updatedAt: now })));
    await db.finBalances.bulkPut(
      pkg.balances.map((b) => ({ ...b, id: `${b.account}|${b.asset}|${b.date}`, importId })),
    );
    await db.finRates.bulkPut(
      pkg.rates.map((r) => ({
        ...r,
        id: rateId({ ...r, source: 'package' }),
        source: 'package' as const,
      })),
    );
    const record: FinImport = {
      id: importId,
      importedAt: now,
      added: plan.added,
      removed: plan.removed,
      kept: plan.kept,
      changed: plan.changed,
      ...(twins.length > 0 ? { twins } : {}),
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
    // what was written by hand since then stays; what this import removed as a repeat comes back
    const returned = new Set(last.twins ?? []);
    const manual = await manualOperations(db);
    const manualAccount = await db.finAccounts.get(MANUAL_ACCOUNT);
    const kept = tx.filter((t) => t.account !== MANUAL_ACCOUNT || returned.has(t.id));
    const others = accounts.filter((a) => a.id !== MANUAL_ACCOUNT);
    const needsAccount = manual.length + returned.size > 0;
    const own = manualAccount ?? accounts.find((a) => a.id === MANUAL_ACCOUNT);
    await Promise.all([
      db.finAccounts.clear(),
      db.finTx.clear(),
      db.finBalances.clear(),
      db.finRates.filter(isPackageRate).delete(), // rates from the internet stay
    ]);
    await db.finAccounts.bulkAdd(needsAccount && own ? [...others, own] : others);
    await db.finTx.bulkAdd([...kept, ...manual]);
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
