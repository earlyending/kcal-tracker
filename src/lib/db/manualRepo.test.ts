import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBackup, parseBackup, restoreBackup } from '../backup/backup';
import { applyFixes, FIXES_KEY, readFixes, restoreFixes, saveFix } from '../finance/fixes';
import { parsePackage } from '../finance/pkg';
import type { FinTx } from '../finance/types';
import { TrackerDB } from './db';
import { applyImport, planImport, undoLastImport } from './financeRepo';
import { MANUAL_ACCOUNT, deleteManual, manualTwins, restoreManual, saveManual } from './manualRepo';

let db: TrackerDB;
let n = 0;
beforeEach(() => {
  db = new TrackerDB(`manual-${n++}`);
});
afterEach(async () => {
  db.close();
  await Dexie.delete(db.name);
});

const op = (date: string, amount: number, extra: object = {}) => ({
  account: 'card',
  date,
  amount,
  kind: amount < 0 ? 'expense' : 'income',
  ...extra,
});
function pkg(transactions: object[], extra: object = {}) {
  const r = parsePackage(
    JSON.stringify({
      app: 'tracker-finance',
      accounts: [{ id: 'card', name: 'Карта', kind: 'card', currency: 'RUB' }],
      transactions,
      ...extra,
    }),
  );
  if (!r.ok) throw new Error(r.error);
  return r.pkg;
}
const cash = (date: string, amount: number) =>
  saveManual(db, { date, amount, currency: 'RUB', kind: 'expense', counterparty: 'Рынок' });
const sums = async () => (await db.finTx.toArray()).map((t) => t.amount).sort((a, b) => a - b);

describe('operations written by hand (FINANCE_MATH §10)', () => {
  it('add, change, delete, restore; the account lives as long as they do', async () => {
    const t = await cash('2026-12-20', 500);
    expect(t).toMatchObject({ amount: -500, account: MANUAL_ACCOUNT });
    await saveManual(
      db,
      { date: '2026-12-21', amount: 700, currency: 'THB', kind: 'income' },
      t.id,
    );
    expect(await db.finTx.toArray()).toMatchObject([{ id: t.id, amount: 700, currency: 'THB' }]);
    expect(await db.finAccounts.count()).toBe(1);
    const removed = await deleteManual(db, [t.id]);
    expect([await db.finTx.count(), await db.finAccounts.count()]).toEqual([0, 0]);
    await restoreManual(db, removed);
    expect([await db.finTx.count(), await db.finAccounts.count()]).toEqual([1, 1]);
    await expect(cash('2026-12-20', 0)).rejects.toThrow();
  });

  it('only manual operations can be deleted here', async () => {
    await applyImport(db, pkg([op('2026-12-01', -5)]));
    const id = (await db.finTx.toArray())[0]?.id as string;
    expect(await deleteManual(db, [id])).toEqual([]);
    expect(await db.finTx.count()).toBe(1);
  });

  it('a package never touches them, except repeats that the owner lets go', async () => {
    await cash('2026-12-10', 500);
    await cash('2026-12-10', 500);
    await cash('2026-12-10', 77);
    const p = pkg([op('2026-12-12', -500), op('2026-12-05', -77)]);
    const plan = await planImport(db, p);
    expect(plan.twins).toHaveLength(1); // one purchase in the package = one repeat; 77 is 5 days off
    expect(plan.accounts.map((a) => a.account)).toEqual(['card']);
    await applyImport(db, p);
    expect(await sums()).toEqual([-500, -500, -500, -77, -77]);
    await undoLastImport(db);
    expect(await sums()).toEqual([-500, -500, -77]);

    await applyImport(db, p, 5, { removeTwins: true });
    expect(await sums()).toEqual([-500, -500, -77, -77]);
    const late = await cash('2026-12-15', 9);
    await undoLastImport(db);
    // the repeat came back, what was written after the import stayed
    expect(await sums()).toEqual([-500, -500, -77, -9]);
    await deleteManual(
      db,
      (await db.finTx.toArray()).map((t) => t.id),
    );
    expect(await db.finAccounts.count()).toBe(0);
    expect(late.amount).toBe(-9);
  });

  it('undo does not bring back what was deleted by hand after the import', async () => {
    const t = await cash('2026-12-10', 500);
    await applyImport(db, pkg([op('2026-12-01', -5)]));
    await deleteManual(db, [t.id]);
    await undoLastImport(db);
    expect([await db.finTx.count(), await db.finAccounts.count()]).toEqual([0, 0]);
  });

  it('twins: the nearest day wins, the currency must be the same', () => {
    const m = (date: string, amount: number, currency = 'RUB') =>
      ({ id: date, date, amount, currency }) as FinTx;
    expect(
      manualTwins([m('2026-12-10', -5), m('2026-12-13', -5)], [m('2026-12-13', -5)]).map(
        (t) => t.id,
      ),
    ).toEqual(['2026-12-10']);
    expect(manualTwins([m('2026-12-10', -5, 'THB')], [m('2026-12-10', -5)])).toEqual([]);
    expect(manualTwins([m('2026-12-10', 5)], [m('2026-12-10', -5)])).toEqual([]);
  });

  it('backup keeps manual operations and corrections', async () => {
    const t = await cash('2026-12-20', 500);
    await saveFix(db, t, 'recipient', { category: 'Подарки' });
    const copy = parseBackup(JSON.stringify(await createBackup(db, 't')));
    if (!copy.ok) throw new Error(copy.error);
    await db.finTx.clear();
    await db.settings.clear();
    await restoreBackup(db, copy.backup);
    const fixes = readFixes((await db.settings.get(FIXES_KEY))?.value);
    expect(applyFixes(await db.finTx.toArray(), fixes)).toMatchObject([{ category: 'Подарки' }]);
  });
});

describe('corrections of categories (FINANCE_MATH §10)', () => {
  const shop = { counterparty: 'Лавка', category: 'Продукты' };
  const shown = async () => {
    const fixes = readFixes((await db.settings.get(FIXES_KEY))?.value);
    return applyFixes(await db.finTx.toArray(), fixes).sort((a, b) => a.date.localeCompare(b.date));
  };
  const load = () =>
    applyImport(
      db,
      pkg([
        op('2026-12-01', -100, shop),
        op('2026-12-02', -200, { ...shop, counterparty: 'ЛАВКА 1234' }),
        op('2026-12-03', 50, { ...shop, kind: 'refund' }),
        op('2026-12-04', 10, { counterparty: 'Лавка', category: 'Проценты и кэшбэк' }),
      ]),
    );

  it('one recipient: purchases and refunds, not the cashback; survives a new package', async () => {
    await load();
    await saveFix(db, (await shown())[0] as FinTx, 'recipient', { category: 'Подарки' });
    const cats = ['Подарки', 'Подарки', 'Подарки', 'Проценты и кэшбэк'];
    expect((await shown()).map((t) => t.category)).toEqual(cats);
    await load();
    expect((await shown()).map((t) => t.category)).toEqual(cats);
    // the database keeps what the package says
    expect((await db.finTx.toArray()).some((t) => t.category === 'Подарки' || t.original)).toBe(
      false,
    );
  });

  it('one operation is stronger than the recipient, both can be taken back', async () => {
    await load();
    await saveFix(db, (await shown())[0] as FinTx, 'recipient', { category: 'Подарки' });
    await saveFix(db, (await shown())[1] as FinTx, 'operation', { kind: 'transfer' });
    expect((await shown()).map((t) => [t.kind, t.category]).slice(0, 2)).toEqual([
      ['expense', 'Подарки'],
      ['transfer', 'Продукты'],
    ]);
    // this one as in the package, the others stay corrected
    const before = await saveFix(db, (await shown())[1] as FinTx, 'operation', undefined);
    expect((await shown()).slice(0, 2).map((t) => t.category)).toEqual(['Подарки', 'Продукты']);
    expect((await shown())[1]?.kind).toBe('expense');
    await restoreFixes(db, before);
    expect((await shown())[1]?.kind).toBe('transfer');
    await saveFix(db, (await shown())[0] as FinTx, 'recipient', undefined);
    expect((await shown())[0]).not.toHaveProperty('original');
  });

  it('a broken stored value does not break the screen', () => {
    expect(readFixes(undefined)).toEqual({ recipients: {}, operations: {} });
    expect(readFixes({ recipients: { a: { kind: 'x' }, b: 5, c: { category: 'К' } } })).toEqual({
      recipients: { c: { category: 'К' } },
      operations: {},
    });
  });
});
