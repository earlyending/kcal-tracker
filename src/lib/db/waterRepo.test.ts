import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TrackerDB } from './db';
import { addWater, deleteWater, restoreWater, waterForDay } from './waterRepo';

let db: TrackerDB;
let n = 0;
let name = '';
beforeEach(() => {
  name = `water-test-${n++}`;
  db = new TrackerDB(name);
});
afterEach(async () => {
  db.close();
  await Dexie.delete(name);
});

describe('water', () => {
  it('adds drinks per day, refuses insane amounts, deletes with undo', async () => {
    const a = await addWater(db, '2026-12-17', 250, 1);
    await addWater(db, '2026-12-17', 330.4, 2);
    await addWater(db, '2026-12-18', 500, 3);
    expect(await addWater(db, '2026-12-17', 0)).toBeUndefined();
    expect(await addWater(db, '2026-12-17', 5000)).toBeUndefined();
    const day = await waterForDay(db, '2026-12-17');
    expect(day.map((d) => d.ml)).toEqual([250, 330]);

    const removed = await deleteWater(db, a?.id ?? '');
    expect(removed?.ml).toBe(250);
    expect(await waterForDay(db, '2026-12-17')).toHaveLength(1);
    if (removed) await restoreWater(db, removed);
    expect(await waterForDay(db, '2026-12-17')).toHaveLength(2);
    expect(await deleteWater(db, 'missing')).toBeUndefined();
  });
});

describe('Dexie v2 → v3 migration', () => {
  it('keeps every v2 record and adds an empty water table', async () => {
    db.close();
    await Dexie.delete(name);
    // a phone with the released v2 schema and data in it
    const v2 = new Dexie(name);
    v2.version(1).stores({
      profile: 'id',
      settings: 'key',
      weights: 'date',
      foods: 'id, barcode, name, *aliases, lastUsedAt, source',
      recipes: 'id, name',
      log: 'id, date',
    });
    v2.version(2).stores({ sets: 'id, name, lastUsedAt' });
    const entry = {
      id: 'e1',
      date: '2026-12-17',
      meal: 'lunch',
      snapshot: { name: 'Борщ', per100g: { kcal: 49 } },
      grams: 300,
      createdAt: 1,
    };
    const set = { id: 's1', name: 'Завтрак', items: [], updatedAt: 1 };
    await v2.table('log').put(entry);
    await v2.table('sets').put(set);
    await v2.table('weights').put({ date: '2026-12-17', kg: 80 });
    await v2.table('profile').put({ id: 'me', sex: 'male', updatedAt: 1 });
    v2.close();

    db = new TrackerDB(name);
    await db.open();
    expect(db.verno).toBe(4);
    expect(await db.log.get('e1')).toEqual(entry);
    expect(await db.sets.get('s1')).toEqual(set);
    expect(await db.weights.get('2026-12-17')).toEqual({ date: '2026-12-17', kg: 80 });
    expect((await db.profile.get('me'))?.sex).toBe('male');
    expect(await db.water.count()).toBe(0);
    expect(await db.log.where('date').equals('2026-12-17').count()).toBe(1); // indexes still work
  });
});
