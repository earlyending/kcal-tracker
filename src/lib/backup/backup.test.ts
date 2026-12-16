import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TrackerDB } from '../db/db';
import { addQuickEntry } from '../db/diaryRepo';
import { saveProfileWithWeight } from '../db/profileRepo';
import type { LogEntry } from '../db/types';
import {
  backupFileName,
  backupSummary,
  createBackup,
  diaryCsv,
  parseBackup,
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
    expect(backupSummary(parsed.backup)).toEqual({
      entries: 1,
      days: 1,
      weights: 1,
      customFoods: 1,
      hasProfile: true,
    });
    await restoreBackup(other, parsed.backup);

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
