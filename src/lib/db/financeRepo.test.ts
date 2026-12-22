import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBackup, parseBackup, restoreBackup, backupCounts } from '../backup/backup';
import { parsePackage, type FinancePackage } from '../finance/pkg';
import { TrackerDB } from './db';
import { applyImport, lastImport, loadRateBook, planImport, undoLastImport } from './financeRepo';

let db: TrackerDB;
let n = 0;
let name = '';
beforeEach(() => {
  name = `finance-test-${n++}`;
  db = new TrackerDB(name);
});
afterEach(async () => {
  db.close();
  await Dexie.delete(name);
});

function pkg(json: object): FinancePackage {
  const r = parsePackage(JSON.stringify({ app: 'tracker-finance', format: 1, ...json }));
  if (!r.ok) throw new Error(r.error);
  return r.pkg;
}

const accounts = [
  { id: 'tb', name: 'T-Bank', kind: 'card', currency: 'RUB' },
  { id: 'btc', name: 'Ledger BTC', kind: 'wallet', currency: 'BTC' },
];
const t = (account: string, date: string, amount: number, kind = 'expense') => ({
  account,
  date,
  amount,
  kind,
});

const first = pkg({
  accounts,
  periods: [{ account: 'tb', from: '2026-11-01', to: '2026-11-30' }],
  transactions: [
    t('tb', '2026-11-05', -300),
    t('tb', '2026-11-05', -300), // the same coffee twice on one day: both are real
    t('tb', '2026-11-20', 50000, 'income'),
    t('btc', '2026-11-10', 0.01, 'income'),
  ],
  balances: [{ account: 'btc', amount: 0.01, date: '2026-11-30' }],
  rates: [{ currency: 'RUB', date: '2026-11-01', usd: 0.0125 }],
});

describe('import', () => {
  it('first import: everything is new', async () => {
    const plan = await planImport(db, first);
    expect(plan.added).toBe(4);
    expect(plan.removed).toBe(0);
    expect(plan.kept).toBe(0);
    expect(plan.accounts.map((a) => [a.account, a.isNew, a.period])).toEqual([
      ['tb', true, { from: '2026-11-01', to: '2026-11-30' }],
      ['btc', true, { from: '2026-11-10', to: '2026-11-10' }],
    ]);
    const rec = await applyImport(db, first, 1000);
    expect(rec.added).toBe(4);
    expect(await db.finTx.count()).toBe(4);
    expect(await db.finAccounts.count()).toBe(2);
    expect(await db.finBalances.get('btc|BTC|2026-11-30')).toMatchObject({ amount: 0.01 });
    expect((await loadRateBook(db)).usdPer('RUB', '2026-11-15')).toBe(0.0125);
    const ids = new Set((await db.finTx.toArray()).map((x) => x.id));
    expect(ids.size).toBe(4); // app-made ids, never package ids
  });

  it('the same package twice changes nothing and doubles nothing', async () => {
    await applyImport(db, first, 1000);
    const plan = await planImport(db, first);
    expect([plan.added, plan.removed, plan.kept]).toEqual([0, 0, 4]);
    await applyImport(db, first, 2000);
    expect(await db.finTx.count()).toBe(4);
  });

  it('a newer statement replaces its period only: old months stay, gone operations go', async () => {
    await applyImport(db, first, 1000);
    const second = pkg({
      accounts,
      periods: [{ account: 'tb', from: '2026-11-15', to: '2026-12-15' }],
      transactions: [
        // 2026-11-20 income is missing now (the bank cancelled it), one December purchase is new
        t('tb', '2026-12-01', -700),
      ],
    });
    const plan = await planImport(db, second);
    const tb = plan.accounts.find((a) => a.account === 'tb');
    expect([tb?.added, tb?.removed, tb?.kept]).toEqual([1, 1, 0]);
    await applyImport(db, second, 2000);
    const left = (
      await db.finTx.where('[account+date]').between(['tb', ''], ['tb', '\uffff']).toArray()
    )
      .map((x) => `${x.date} ${x.amount}`)
      .sort();
    expect(left).toEqual(['2026-11-05 -300', '2026-11-05 -300', '2026-12-01 -700']);
    expect((await db.finTx.toArray()).filter((x) => x.account === 'btc')).toHaveLength(1);
  });

  it('one more equal coffee in the new package counts as one new operation', async () => {
    await applyImport(db, first, 1000);
    const more = pkg({
      accounts,
      periods: [{ account: 'tb', from: '2026-11-01', to: '2026-11-30' }],
      transactions: [
        t('tb', '2026-11-05', -300),
        t('tb', '2026-11-05', -300),
        t('tb', '2026-11-05', -300),
        t('tb', '2026-11-20', 50000, 'income'),
      ],
    });
    const plan = await planImport(db, more);
    expect([plan.added, plan.removed, plan.kept]).toEqual([1, 0, 3]);
  });

  it('undo puts back exactly what was there, only for the newest import', async () => {
    expect(await undoLastImport(db)).toBe(false);
    await applyImport(db, first, 1000);
    const before = (await db.finTx.toArray()).sort((a, b) => a.id.localeCompare(b.id));
    const second = pkg({
      accounts: [{ id: 'tb', name: 'T-Bank новое имя', kind: 'card', currency: 'RUB' }],
      periods: [{ account: 'tb', from: '2026-11-01', to: '2026-11-30' }],
      transactions: [t('tb', '2026-11-07', -1)],
      rates: [{ currency: 'RUB', date: '2026-11-01', usd: 0.02 }],
    });
    await applyImport(db, second, 2000);
    expect((await db.finImports.get((await lastImport(db))?.id ?? ''))?.undo).toBeDefined();
    expect((await db.finImports.orderBy('importedAt').first())?.undo).toBeUndefined();

    expect(await undoLastImport(db)).toBe(true);
    const after = (await db.finTx.toArray()).sort((a, b) => a.id.localeCompare(b.id));
    expect(after).toEqual(before);
    expect((await db.finAccounts.get('tb'))?.name).toBe('T-Bank');
    expect((await loadRateBook(db)).usdPer('RUB', '2026-11-15')).toBe(0.0125);
    expect((await lastImport(db))?.importedAt).toBe(1000);
    // the older import has no snapshot left: nothing more to undo
    expect(await undoLastImport(db)).toBe(false);
  });

  it('a package with only balances touches no operations', async () => {
    await applyImport(db, first, 1000);
    const onlyBalances = pkg({
      accounts,
      balances: [{ account: 'btc', amount: 0.02, date: '2026-12-10' }],
    });
    const plan = await planImport(db, onlyBalances);
    expect(plan.accounts.every((a) => !a.period)).toBe(true);
    await applyImport(db, onlyBalances, 2000);
    expect(await db.finTx.count()).toBe(4);
    expect(await db.finBalances.count()).toBe(2);
  });
});

describe('backup format 5', () => {
  it('money round-trips; the undo copy is not saved into the file', async () => {
    await applyImport(db, first, 1000);
    const backup = await createBackup(db, 'test');
    expect(backup.format).toBe(5);
    expect(backup.data.finImports[0]?.undo).toBeUndefined();
    const r = parseBackup(JSON.stringify(backup));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(backupCounts(r.backup).finTx).toBe(4);
    await db.finTx.clear();
    await restoreBackup(db, r.backup);
    expect(await db.finTx.count()).toBe(4);
    expect(await db.finAccounts.count()).toBe(2);
    expect(await db.finRates.count()).toBe(1);
  });

  it('format-4 files (no money) restore and leave the money on the phone untouched', async () => {
    await applyImport(db, first, 1000);
    const old = {
      app: 'kcal-tracker',
      format: 4,
      exportedAt: 'x',
      data: { profile: [], settings: [], weights: [], foods: [], recipes: [], log: [] },
    };
    const r = parseBackup(JSON.stringify(old));
    expect(r.ok).toBe(true);
    if (r.ok) await restoreBackup(db, r.backup);
    expect(await db.finTx.count()).toBe(4);
    expect(await db.finImports.count()).toBe(1);
  });

  it('broken money records are rejected with their place', () => {
    const bad = {
      app: 'kcal-tracker',
      format: 5,
      exportedAt: 'x',
      data: {
        profile: [],
        settings: [],
        weights: [],
        foods: [],
        recipes: [],
        log: [],
        finTx: [
          { id: 'x', account: 'a', date: '2026-11-01', amount: 1, currency: 'RUB', kind: 'gift' },
        ],
      },
    };
    const r = parseBackup(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('finTx.0.kind');
  });
});

describe('Dexie v4 → v5 migration', () => {
  it('keeps every v4 record and adds empty money tables', async () => {
    db.close();
    await Dexie.delete(name);
    const v4 = new Dexie(name);
    v4.version(1).stores({
      profile: 'id',
      settings: 'key',
      weights: 'date',
      foods: 'id, barcode, name, *aliases, lastUsedAt, source',
      recipes: 'id, name',
      log: 'id, date',
    });
    v4.version(2).stores({ sets: 'id, name, lastUsedAt' });
    v4.version(3).stores({ water: 'id, date' });
    v4.version(4).stores({ activity: 'date' });
    const entry = {
      id: 'e1',
      date: '2026-12-17',
      meal: 'lunch',
      snapshot: { name: 'Борщ', per100g: { kcal: 49 } },
      grams: 300,
      createdAt: 1,
    };
    const day = { date: '2026-12-18', activeKcal: 640, updatedAt: 7 };
    await v4.table('log').put(entry);
    await v4.table('activity').put(day);
    await v4.table('weights').put({ date: '2026-12-17', kg: 80 });
    v4.close();

    db = new TrackerDB(name);
    await db.open();
    expect(db.verno).toBe(5);
    expect(await db.log.get('e1')).toEqual(entry);
    expect(await db.activity.get('2026-12-18')).toEqual(day);
    expect(await db.weights.get('2026-12-17')).toEqual({ date: '2026-12-17', kg: 80 });
    expect(await db.finTx.count()).toBe(0);
    expect(await db.finAccounts.count()).toBe(0);
    await applyImport(db, first, 1);
    expect(await db.finTx.where('date').equals('2026-11-05').count()).toBe(2); // indexes work
  });
});
