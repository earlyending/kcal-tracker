import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { activityBetween, activityForDay, saveActivityDays } from './activityRepo';
import { TrackerDB } from './db';

let db: TrackerDB;
let n = 0;
let name = '';
beforeEach(() => {
  name = `activity-test-${n++}`;
  db = new TrackerDB(name);
});
afterEach(async () => {
  db.close();
  await Dexie.delete(name);
});

describe('activity', () => {
  it('saves days and REPLACES a day sent again (never doubles)', async () => {
    expect(
      await saveActivityDays(
        db,
        [
          { date: '2026-12-17', activeKcal: 500 },
          { date: '2026-12-18', activeKcal: 120 },
        ],
        1,
      ),
    ).toEqual({ added: 2, updated: 0 });
    // later the same day: today grew, yesterday is the same
    expect(
      await saveActivityDays(
        db,
        [
          { date: '2026-12-17', activeKcal: 500 },
          { date: '2026-12-18', activeKcal: 640 },
        ],
        2,
      ),
    ).toEqual({ added: 0, updated: 2 });
    expect(await activityForDay(db, '2026-12-18')).toEqual({
      date: '2026-12-18',
      activeKcal: 640,
      updatedAt: 2,
    });
    expect(await db.activity.count()).toBe(2);
    expect((await activityBetween(db, '2026-12-18', '2026-12-31')).map((a) => a.date)).toEqual([
      '2026-12-18',
    ]);
    expect(await activityForDay(db, '2026-12-01')).toBeUndefined();
  });
});

describe('Dexie v3 → v4 migration', () => {
  it('keeps every v3 record and adds an empty activity table', async () => {
    db.close();
    await Dexie.delete(name);
    // a phone with the released v3 schema and data in it
    const v3 = new Dexie(name);
    v3.version(1).stores({
      profile: 'id',
      settings: 'key',
      weights: 'date',
      foods: 'id, barcode, name, *aliases, lastUsedAt, source',
      recipes: 'id, name',
      log: 'id, date',
    });
    v3.version(2).stores({ sets: 'id, name, lastUsedAt' });
    v3.version(3).stores({ water: 'id, date' });
    const entry = {
      id: 'e1',
      date: '2026-12-17',
      meal: 'lunch',
      snapshot: { name: 'Борщ', per100g: { kcal: 49 } },
      grams: 300,
      createdAt: 1,
    };
    const drink = { id: 'w1', date: '2026-12-17', ml: 250, createdAt: 1 };
    await v3.table('log').put(entry);
    await v3.table('water').put(drink);
    await v3.table('weights').put({ date: '2026-12-17', kg: 80 });
    await v3.table('profile').put({ id: 'me', sex: 'male', updatedAt: 1 });
    v3.close();

    db = new TrackerDB(name);
    await db.open();
    expect(db.verno).toBe(4);
    expect(await db.log.get('e1')).toEqual(entry);
    expect(await db.water.get('w1')).toEqual(drink);
    expect(await db.weights.get('2026-12-17')).toEqual({ date: '2026-12-17', kg: 80 });
    expect((await db.profile.get('me'))?.sex).toBe('male');
    expect(await db.activity.count()).toBe(0);
  });
});
