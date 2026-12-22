import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TrackerDB } from '../db/db';
import { addQuickEntry } from '../db/diaryRepo';
import { saveProfileWithWeight } from '../db/profileRepo';
import type { LogEntry } from '../db/types';
import {
  backupCounts,
  backupFileName,
  createBackup,
  diaryCsv,
  parseBackup,
  phoneCounts,
  restoreBackup,
} from './backup';

let db: TrackerDB;
let n = 0;
beforeEach(() => {
  db = new TrackerDB(`backup-test-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

async function seed(target: TrackerDB) {
  await saveProfileWithWeight(
    target,
    {
      sex: 'male',
      birthDate: '1995-06-01',
      heightCm: 180,
      activity: 'moderate',
      goal: 'lose',
      rateKgPerWeek: 0.5,
    },
    80,
    '2026-12-15',
  );
  await target.foods.put({
    id: 'my-1',
    source: 'custom',
    name: 'Сырники мамины',
    per100g: { kcal: 220, protein: 14 },
    servings: [{ label: '1 шт', grams: 60 }],
    favorite: true,
    updatedAt: 1,
  });
  await addQuickEntry(target, { date: '2026-12-15', meal: 'lunch', kcal: 600 });
  await target.settings.put({ key: 'localDbVersion', value: 1 });
}

describe('JSON backup', () => {
  it('export → import gives exactly the same data', async () => {
    await seed(db);
    const backup = await createBackup(db, '0.3.0', new Date('2026-12-16T10:00:00Z'));
    const text = JSON.stringify(backup);

    const other = new TrackerDB(`backup-test-${n++}`);
    await other.log.add({
      id: 'old',
      date: '2020-01-01',
      meal: 'snack',
      snapshot: { name: 'старое', per100g: {} },
      grams: 1,
      createdAt: 0,
    });
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.skipped).toBe(0);
    const counts = {
      entries: 1,
      weights: 1,
      foods: 1,
      recipes: 0,
      sets: 0,
      water: 0,
      activity: 0,
      finTx: 0,
      finAccounts: 0,
    };
    expect(backupCounts(parsed.backup)).toEqual(counts);
    await restoreBackup(other, parsed.backup);
    expect(await phoneCounts(other)).toEqual(counts);

    const again = await createBackup(other, '0.3.0', new Date('2026-12-16T10:00:00Z'));
    expect(again).toEqual(backup);
    expect(await other.log.get('old')).toBeUndefined(); // replaced, not merged
    await other.delete();
  });

  it('rejects junk, other apps, newer formats and broken records', () => {
    expect(parseBackup('not json')).toEqual({ ok: false, error: expect.stringContaining('JSON') });
    expect(parseBackup('{"app":"other"}')).toEqual({
      ok: false,
      error: 'Это не файл копии Tracker.',
    });
    expect(parseBackup('{"app":"kcal-tracker","format":99}').ok).toBe(false);
    const broken = {
      app: 'kcal-tracker',
      format: 1,
      exportedAt: 'x',
      data: {
        profile: [],
        settings: [],
        weights: [],
        foods: [],
        recipes: [],
        log: [
          {
            id: 'a',
            date: '2026-12-16',
            meal: 'lunch',
            snapshot: { name: 'x', per100g: { kcal: -5 } },
            grams: 1,
            createdAt: 0,
          },
        ],
      },
    };
    const r = parseBackup(JSON.stringify(broken));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('log.0.snapshot.per100g.kcal');
  });

  it('keeps unknown future fields', () => {
    const b = {
      app: 'kcal-tracker',
      format: 1,
      exportedAt: 'x',
      data: {
        profile: [],
        settings: [],
        weights: [],
        foods: [],
        recipes: [],
        log: [
          {
            id: 'a',
            date: '2026-12-16',
            meal: 'lunch',
            snapshot: { name: 'x', per100g: {} },
            grams: 1,
            createdAt: 0,
            futureField: 1,
          },
        ],
      },
    };
    const r = parseBackup(JSON.stringify(b));
    expect(r.ok && (r.backup.data.log[0] as LogEntry & { futureField?: number }).futureField).toBe(
      1,
    );
  });

  it('a failed restore changes nothing', async () => {
    await seed(db);
    const before = await createBackup(db, 't', new Date(0));
    const bad = structuredClone(before);
    bad.data.log.push(structuredClone(bad.data.log[0] as LogEntry)); // duplicate id → bulkAdd fails
    await expect(restoreBackup(db, bad)).rejects.toThrow();
    expect(await createBackup(db, 't', new Date(0))).toEqual(before);
  });

  it('file name uses the local date', () => {
    expect(backupFileName(new Date(2026, 0, 5, 23, 30))).toBe('tracker-backup-2026-01-05.json');
  });
});

describe('damaged rows', () => {
  async function copyWith(change: (data: Record<string, unknown[]>) => void) {
    await seed(db);
    for (let i = 0; i < 30; i++)
      await addQuickEntry(db, { date: '2026-12-14', meal: 'snack', kcal: i + 1 });
    const copy = JSON.parse(JSON.stringify(await createBackup(db, 't'))) as {
      data: Record<string, unknown[]>;
    };
    change(copy.data);
    return parseBackup(JSON.stringify(copy));
  }

  it('a recipe without ingredients, an impossible date and a repeated id are left out', async () => {
    const r = await copyWith((data) => {
      data.recipes?.push({ id: 'r', name: 'Борщ', foodId: 'recipe-r', updatedAt: 1 });
      data.weights?.push({ date: '2026-13-45', kg: 80 });
      data.log?.push(data.log[0]);
    });
    expect(r.ok && r.skipped).toBe(3);
    if (!r.ok) return;
    expect(r.backup.data.recipes).toEqual([]);
    expect(r.backup.data.weights).toHaveLength(1);
    expect(r.backup.data.log).toHaveLength(31);
    await restoreBackup(db, r.backup); // no «key already exists» any more
    expect(await db.log.count()).toBe(31);
  });

  it('a broken profile or too many broken rows → the file is refused', async () => {
    const profile = await copyWith((data) => {
      data.profile = [{ id: 'me' }];
    });
    expect(profile).toEqual({ ok: false, error: expect.stringContaining('data.profile.0') });
    const many = parseBackup(
      JSON.stringify({
        app: 'kcal-tracker',
        format: 5,
        exportedAt: 'x',
        data: {
          profile: [],
          settings: [],
          foods: [],
          recipes: [],
          log: [],
          weights: [
            { date: '2026-12-01', kg: 80 },
            { date: 'x', kg: 80 },
          ],
        },
      }),
    );
    expect(many).toEqual({ ok: false, error: expect.stringContaining('data.weights.1.date') });
  });

  it('a missing basic table → refused, it is not a full copy', () => {
    const r = parseBackup(
      JSON.stringify({ app: 'kcal-tracker', format: 1, exportedAt: 'x', data: { profile: [] } }),
    );
    expect(r.ok).toBe(false);
  });
});

describe('diary CSV', () => {
  const entry = (over: Partial<LogEntry>): LogEntry => ({
    id: 'x',
    date: '2026-12-16',
    meal: 'lunch',
    snapshot: { name: 'Гречка', per100g: { kcal: 346, protein: 11.73, fat: 2.71, carbs: 74.95 } },
    grams: 150,
    createdAt: 0,
    ...over,
  });

  it('BOM, «;» separator, decimal comma, empty cells for unknown values, sorted by date and meal', () => {
    const csv = diaryCsv([
      entry({
        id: '2',
        meal: 'dinner',
        quick: true,
        grams: 100,
        snapshot: { name: 'Кафе; "Ромашка"', per100g: { kcal: 600 } },
      }),
      entry({ id: '1', amountLabel: '1 чашка' }),
      entry({ id: '0', date: '2026-12-15', grams: 0 }),
    ]);
    expect(csv.startsWith('﻿Дата;Приём пищи;Продукт')).toBe(true);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe('2026-12-15;Обед;Гречка;;0;0;0;0;0;;;');
    expect(lines[2]).toBe('2026-12-16;Обед;Гречка;1 чашка;150;519;17,6;4,1;112,4;;;');
    expect(lines[3]).toBe('2026-12-16;Ужин;"Кафе; ""Ромашка""";быстрая запись;;600;;;;;;');
  });

  it('empty diary → header only', () => {
    expect(diaryCsv([]).slice(1).trimEnd().split('\r\n')).toHaveLength(1);
  });
});

describe('format 2: sets', () => {
  it('old format-1 files (no sets) still restore and keep the sets on the phone; sets round-trip in format 2', async () => {
    const old = {
      app: 'kcal-tracker',
      format: 1,
      exportedAt: 'x',
      data: { profile: [], settings: [], weights: [], foods: [], recipes: [], log: [] },
    };
    const r1 = parseBackup(JSON.stringify(old));
    expect(r1.ok && r1.backup.data.sets).toEqual([]);
    await db.sets.add({
      id: 's0',
      name: 'старый',
      items: [{ snapshot: { name: 'x', per100g: {} }, grams: 1 }],
      updatedAt: 0,
    });
    if (r1.ok) await restoreBackup(db, r1.backup);
    expect(await db.sets.count()).toBe(1); // the file knows nothing about sets: they stay
    await db.sets.clear();

    const set = {
      id: 's1',
      name: 'Мой завтрак',
      items: [{ foodId: 'f1', snapshot: { name: 'Овсянка', per100g: { kcal: 379 } }, grams: 50 }],
      lastUsedAt: 7,
      updatedAt: 5,
    };
    await db.sets.add(set);
    const backup = await createBackup(db, 'test');
    expect(backup.format).toBe(5);
    const r2 = parseBackup(JSON.stringify(backup));
    expect(r2.ok && backupCounts(r2.backup).sets).toBe(1);
    await db.sets.clear();
    if (r2.ok) await restoreBackup(db, r2.backup);
    expect(await db.sets.get('s1')).toEqual(set);
  });

  it('a set with 0 g is rejected', () => {
    const bad = {
      app: 'kcal-tracker',
      format: 2,
      exportedAt: 'x',
      data: {
        profile: [],
        settings: [],
        weights: [],
        foods: [],
        recipes: [],
        log: [],
        sets: [
          {
            id: 's',
            name: 'x',
            items: [{ snapshot: { name: 'a', per100g: {} }, grams: 0 }],
            updatedAt: 0,
          },
        ],
      },
    };
    const r = parseBackup(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('sets.0.items.0.grams');
  });
});

describe('format 3: water', () => {
  it('format-2 files (no water) still restore; water round-trips in format 3', async () => {
    const old = {
      app: 'kcal-tracker',
      format: 2,
      exportedAt: 'x',
      data: { profile: [], settings: [], weights: [], foods: [], recipes: [], log: [], sets: [] },
    };
    const r1 = parseBackup(JSON.stringify(old));
    expect(r1.ok && r1.backup.data.water).toEqual([]);
    await db.water.add({ id: 'w0', date: '2026-12-01', ml: 100, createdAt: 0 });
    if (r1.ok) await restoreBackup(db, r1.backup);
    expect(await db.water.count()).toBe(1); // unknown to the file: stays
    await db.water.clear();

    const drink = { id: 'w1', date: '2026-12-17', ml: 250, createdAt: 5 };
    await db.water.add(drink);
    const backup = await createBackup(db, 'test');
    expect(backup.format).toBe(5);
    const r2 = parseBackup(JSON.stringify(backup));
    expect(r2.ok && backupCounts(r2.backup).water).toBe(1);
    await db.water.clear();
    if (r2.ok) await restoreBackup(db, r2.backup);
    expect(await db.water.get('w1')).toEqual(drink);
  });

  it('a drink with 0 ml is rejected', () => {
    const bad = {
      app: 'kcal-tracker',
      format: 3,
      exportedAt: 'x',
      data: {
        profile: [],
        settings: [],
        weights: [],
        foods: [],
        recipes: [],
        log: [],
        water: [{ id: 'w', date: '2026-12-17', ml: 0, createdAt: 0 }],
      },
    };
    const r = parseBackup(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('water.0.ml');
  });
});

describe('format 4: activity', () => {
  it('format-3 files (no activity) still restore; activity round-trips in format 4', async () => {
    const old = {
      app: 'kcal-tracker',
      format: 3,
      exportedAt: 'x',
      data: {
        profile: [],
        settings: [],
        weights: [],
        foods: [],
        recipes: [],
        log: [],
        sets: [],
        water: [],
      },
    };
    const r1 = parseBackup(JSON.stringify(old));
    expect(r1.ok && r1.backup.data.activity).toEqual([]);
    await db.activity.put({ date: '2026-12-01', activeKcal: 300, updatedAt: 0 });
    if (r1.ok) await restoreBackup(db, r1.backup);
    expect(await db.activity.count()).toBe(1); // unknown to the file: stays
    await db.activity.clear();

    const day = { date: '2026-12-18', activeKcal: 640, updatedAt: 7 };
    await db.activity.put(day);
    const backup = await createBackup(db, 'test');
    expect(backup.format).toBe(5);
    const r2 = parseBackup(JSON.stringify(backup));
    expect(r2.ok && backupCounts(r2.backup).activity).toBe(1);
    await db.activity.clear();
    if (r2.ok) await restoreBackup(db, r2.backup);
    expect(await db.activity.get('2026-12-18')).toEqual(day);
  });

  it('negative activity is rejected', () => {
    const bad = {
      app: 'kcal-tracker',
      format: 4,
      exportedAt: 'x',
      data: {
        profile: [],
        settings: [],
        weights: [],
        foods: [],
        recipes: [],
        log: [],
        activity: [{ date: '2026-12-18', activeKcal: -5, updatedAt: 0 }],
      },
    };
    const r = parseBackup(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('activity.0.activeKcal');
  });
});
