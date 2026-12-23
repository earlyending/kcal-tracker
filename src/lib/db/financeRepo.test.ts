import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBackup, parseBackup, restoreBackup, backupCounts } from '../backup/backup';
import { parsePackage, type FinancePackage } from '../finance/pkg';
import { TrackerDB } from './db';
import {
  applyImport,
  lastImport,
  loadRateBook,
  planImport,
  rateId,
  undoLastImport,
} from './financeRepo';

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
  { id: 'tb', name: 'Карта', kind: 'card', currency: 'RUB' },
  { id: 'btc', name: 'Кошелёк BTC', kind: 'wallet', currency: 'BTC' },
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
    expect(plan.accounts.map((a) => [a.account, a.isNew, a.periods])).toEqual([
      ['tb', true, [{ from: '2026-11-01', to: '2026-11-30' }]],
      ['btc', true, [{ from: '2026-11-10', to: '2026-11-10' }]],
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
      accounts: [{ id: 'tb', name: 'Карта, новое имя', kind: 'card', currency: 'RUB' }],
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
    expect((await db.finAccounts.get('tb'))?.name).toBe('Карта');
    expect((await loadRateBook(db)).usdPer('RUB', '2026-11-15')).toBe(0.0125);
    expect((await lastImport(db))?.importedAt).toBe(1000);
    // the older import has no snapshot left: nothing more to undo
    expect(await undoLastImport(db)).toBe(false);
  });

  const dates = async () => (await db.finTx.toArray()).map((x) => `${x.date} ${x.amount}`).sort();
  const tb = [accounts[0]];
  const period = (from: string, to: string) => ({ account: 'tb', from, to });

  it('operations between two statements survive', async () => {
    await applyImport(
      db,
      pkg({
        accounts: tb,
        transactions: [
          t('tb', '2026-01-10', -1),
          t('tb', '2026-05-10', -2),
          t('tb', '2026-11-10', -3),
        ],
      }),
      1,
    );
    const next = pkg({
      accounts: tb,
      periods: [period('2026-01-01', '2026-01-31'), period('2026-11-01', '2026-11-30')],
      transactions: [t('tb', '2026-01-10', -1), t('tb', '2026-11-10', -4)],
    });
    expect(await planImport(db, next)).toMatchObject({ added: 1, kept: 1, removed: 1, risks: [] });
    await applyImport(db, next, 2);
    expect(await dates()).toEqual(['2026-01-10 -1', '2026-05-10 -2', '2026-11-10 -4']);
  });

  it('one operation with a wrong year does not wipe the years between, even loaded twice', async () => {
    const history = Array.from({ length: 24 }, (_, i) =>
      t('tb', `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-10`, -100 - i),
    ).filter((x) => x.date < '2026-12-01');
    await applyImport(db, pkg({ accounts: tb, transactions: history }), 1);
    const next = pkg({
      accounts: tb,
      periods: [period('2026-12-01', '2026-12-20')],
      transactions: [t('tb', '2026-12-10', -111), t('tb', '2025-01-15', -5)],
    });
    for (const round of [2, 3]) {
      const plan = await planImport(db, next);
      expect([plan.removed, plan.added + plan.kept]).toEqual([0, 2]);
      await applyImport(db, next, round);
      expect(await db.finTx.count()).toBe(history.length + 2);
    }
  });

  it('a big loss is a risk, with the years in its dates', async () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      t('tb', `2025-${String(i + 1).padStart(2, '0')}-10`, -1 - i),
    );
    await applyImport(db, pkg({ accounts: tb, transactions: many }), 1);
    const empty = pkg({
      accounts: tb,
      periods: [period('2025-01-01', '2025-12-31')],
      balances: [{ account: 'tb', amount: 5, date: '2025-12-31' }],
    });
    const plan = await planImport(db, empty, '2026-12-22');
    expect(plan.removed).toBe(12);
    expect(plan.risks).toHaveLength(1);
    expect(plan.risks[0]).toContain('исчезнет операций: 12 (10 янв 2025 – 10 дек 2025)');
  });

  it('spam and small change of an older package go without an alarm', async () => {
    const usdt = (date: string, amount: number, usd?: number) => ({
      ...t('tb', date, amount),
      currency: 'USDT',
      ...(usd === undefined ? {} : { usd }),
    });
    const spam = Array.from({ length: 40 }, (_, i) =>
      usdt(`2025-03-${String((i % 28) + 1).padStart(2, '0')}`, 0.0001 * (i + 1)),
    );
    const real = usdt('2025-03-05', 250);
    const coin = { ...t('tb', '2025-03-06', 3), currency: 'TON', usd: 0.29 };
    await applyImport(db, pkg({ accounts: tb, transactions: [...spam, coin, real] }), 1);
    const periods = [period('2025-03-01', '2025-03-31')];
    const clean = await planImport(db, pkg({ accounts: tb, periods, transactions: [real] }));
    expect(clean).toMatchObject({ removed: 41, dust: 41, kept: 1, risks: [] });
    // the real one is lost among them: that is told, and only it is counted
    const lost = await planImport(
      db,
      pkg({ accounts: tb, periods, balances: [{ account: 'tb', amount: 5, date: '2025-03-31' }] }),
      '2026-12-22',
    );
    expect(lost).toMatchObject({ removed: 42, dust: 41 });
    expect(lost.risks).toHaveLength(1);
    expect(lost.risks[0]).toContain('исчезнет операций: 1 (5 мар 2025 – 5 мар 2025)');
  });

  it('a new type or category is shown as a change, not as «without changes»', async () => {
    await applyImport(db, first, 1);
    const next = pkg({
      accounts: tb,
      periods: [period('2026-11-01', '2026-11-30')],
      transactions: [
        t('tb', '2026-11-05', -300),
        t('tb', '2026-11-05', -300, 'transfer'),
        t('tb', '2026-11-20', 50000, 'income'),
      ],
    });
    const plan = await planImport(db, next);
    expect([plan.added, plan.removed, plan.kept, plan.changed]).toEqual([0, 0, 2, 1]);
    expect((await applyImport(db, next, 2)).changed).toBe(1);
    expect(await db.finTx.count()).toBe(4);
  });

  it('the same account under a new id is noticed before the spending doubles', async () => {
    const ops = (id: string) => [1, 2, 3, 4].map((d) => t(id, `2026-11-0${d}`, -100 * d));
    await applyImport(db, pkg({ accounts: tb, transactions: ops('tb') }), 1);
    const renamed = pkg({
      accounts: [{ id: 'tb_card', name: 'Карта', kind: 'card', currency: 'RUB' }],
      transactions: ops('tb_card'),
    });
    const plan = await planImport(db, renamed);
    expect(plan.risks).toHaveLength(1);
    expect(plan.risks[0]).toContain('писать id «tb»');
  });

  it('undo leaves rates from the internet alone', async () => {
    await applyImport(db, first, 1);
    const online = { currency: 'RUB', date: '2026-11-01', usd: 0.0123, source: 'online' as const };
    await db.finRates.put({ ...online, id: rateId(online) });
    expect(await db.finRates.count()).toBe(2); // the package's rate of that day is still there
    await undoLastImport(db);
    expect((await db.finRates.toArray()).map((r) => r.source)).toEqual(['online']);
  });

  it('a package with only balances touches no operations', async () => {
    await applyImport(db, first, 1000);
    const onlyBalances = pkg({
      accounts,
      balances: [{ account: 'btc', amount: 0.02, date: '2026-12-10' }],
    });
    const plan = await planImport(db, onlyBalances);
    expect(plan.accounts.every((a) => a.periods.length === 0)).toBe(true);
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
