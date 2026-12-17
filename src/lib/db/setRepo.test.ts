import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TrackerDB } from './db';
import { addFoodEntry, addQuickEntry, entriesForDay } from './diaryRepo';
import {
  addSetToDiary,
  deleteSet,
  itemsFromEntries,
  restoreSet,
  saveSet,
  sortSets,
} from './setRepo';
import type { Food } from './types';

let db: TrackerDB;
let n = 0;
let name = '';
beforeEach(() => {
  name = `set-test-${n++}`;
  db = new TrackerDB(name);
});
afterEach(async () => {
  db.close();
  await Dexie.delete(name);
});

const oats: Food = {
  id: 'f-oats',
  source: 'custom',
  name: 'Овсянка',
  per100g: { kcal: 379, protein: 13 },
  servings: [],
  updatedAt: 1,
};

describe('Dexie v1 → v2 migration', () => {
  it('keeps every v1 record and adds an empty sets table', async () => {
    db.close();
    await Dexie.delete(name);
    // a phone that still has the released v1 schema, with data in it
    const v1 = new Dexie(name);
    v1.version(1).stores({
      profile: 'id',
      settings: 'key',
      weights: 'date',
      foods: 'id, barcode, name, *aliases, lastUsedAt, source',
      recipes: 'id, name',
      log: 'id, date',
    });
    await v1.table('foods').put(oats);
    await v1.table('log').put({
      id: 'e1',
      date: '2026-12-17',
      meal: 'breakfast',
      foodId: 'f-oats',
      snapshot: { name: 'Овсянка', per100g: { kcal: 379 } },
      grams: 50,
      createdAt: 1,
    });
    await v1.table('weights').put({ date: '2026-12-17', kg: 80 });
    await v1.table('settings').put({ key: 'lastBackupAt', value: 123 });
    v1.close();

    db = new TrackerDB(name);
    await db.open();
    expect(db.verno).toBe(4); // opened by the current app: v1 data survives every later upgrade
    expect(await db.foods.get('f-oats')).toEqual(oats);
    expect(await db.log.where('date').equals('2026-12-17').count()).toBe(1);
    expect(await db.weights.get('2026-12-17')).toEqual({ date: '2026-12-17', kg: 80 });
    expect((await db.settings.get('lastBackupAt'))?.value).toBe(123);
    expect(await db.sets.count()).toBe(0);
    expect(await db.foods.where('source').equals('custom').count()).toBe(1); // indexes still work
  });
});

describe('sets', () => {
  it('meal → set → added to another day with CURRENT food values; undo-friendly', async () => {
    await db.foods.put(oats);
    await addFoodEntry(db, {
      food: oats,
      date: '2026-12-16',
      meal: 'breakfast',
      grams: 50,
      amountLabel: '50 г',
    });
    await addQuickEntry(db, { date: '2026-12-16', meal: 'breakfast', name: 'Кофе', kcal: 30 });
    const items = itemsFromEntries(await entriesForDay(db, '2026-12-16'));
    expect(items.map((i) => i.snapshot.name)).toEqual(['Овсянка', 'Кофе']);
    const set = await saveSet(db, { name: '  Мой завтрак ', items });
    expect(set.name).toBe('Мой завтрак');

    // the product was corrected after the set was saved
    await db.foods.update('f-oats', { per100g: { kcal: 370, protein: 12 } });
    const added = await addSetToDiary(db, set.id, '2026-12-17', 'lunch');
    expect(added).toHaveLength(2);
    expect(added[0]).toMatchObject({
      date: '2026-12-17',
      meal: 'lunch',
      foodId: 'f-oats',
      grams: 50,
      amountLabel: '50 г',
      snapshot: { name: 'Овсянка', per100g: { kcal: 370, protein: 12 } },
    });
    expect(added[1]).toMatchObject({
      quick: true,
      snapshot: { name: 'Кофе', per100g: { kcal: 30 } },
    });
    expect((await db.sets.get(set.id))?.lastUsedAt).toBeGreaterThan(0);
    expect((await db.foods.get('f-oats'))?.lastUsedAt).toBeGreaterThan(0);
    // the set itself keeps its own copy
    expect((await db.sets.get(set.id))?.items[0]?.snapshot.per100g.kcal).toBe(379);
  });

  it('a deleted food falls back to the set copy (never lost, never 0)', async () => {
    const set = await saveSet(db, {
      name: 'x',
      items: [{ foodId: 'gone', snapshot: { name: 'Сыр', per100g: { kcal: 350 } }, grams: 30 }],
    });
    const [e] = await addSetToDiary(db, set.id, '2026-12-17', 'snack');
    expect(e?.snapshot).toEqual({ name: 'Сыр', per100g: { kcal: 350 } });
  });

  it('edge cases: empty name, no items, 0 g, unknown set', async () => {
    const item = { snapshot: { name: 'a', per100g: {} }, grams: 10 };
    await expect(saveSet(db, { name: ' ', items: [item] })).rejects.toThrow();
    await expect(saveSet(db, { name: 'x', items: [] })).rejects.toThrow();
    await expect(saveSet(db, { name: 'x', items: [{ ...item, grams: 0 }] })).rejects.toThrow();
    expect(await addSetToDiary(db, 'nope', '2026-12-17', 'lunch')).toEqual([]);
  });

  it('edit keeps id and lastUsedAt; delete + restore; sorting', async () => {
    const item = { snapshot: { name: 'a', per100g: { kcal: 1 } }, grams: 10 };
    const a = await saveSet(db, { name: 'Б', items: [item] });
    const b = await saveSet(db, { name: 'А', items: [item] });
    await addSetToDiary(db, a.id, '2026-12-17', 'lunch');
    const edited = await saveSet(db, { name: 'Б2', items: [item, item] }, a.id);
    expect(edited.id).toBe(a.id);
    expect(edited.lastUsedAt).toBeGreaterThan(0);
    expect(sortSets(await db.sets.toArray()).map((s) => s.name)).toEqual(['Б2', 'А']);
    const removed = await deleteSet(db, b.id);
    expect(await db.sets.count()).toBe(1);
    if (removed) await restoreSet(db, removed);
    expect(await db.sets.count()).toBe(2);
  });
});
