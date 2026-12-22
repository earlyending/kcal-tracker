import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TrackerDB } from './db';
import {
  addFoodEntry,
  addQuickEntry,
  clearMeal,
  copyEntries,
  deleteEntries,
  deleteEntry,
  entriesForDay,
  restoreEntries,
  restoreEntry,
  setFavorite,
  updateEntry,
} from './diaryRepo';
import type { Food } from './types';
import { importLocalBase, type LocalBaseFile } from '../foods/localBase';
import { sumEntries } from '../nutrition/entries';

let db: TrackerDB;
let n = 0;
beforeEach(() => {
  db = new TrackerDB(`diary-test-${n++}`);
});
afterEach(async () => {
  await db.delete();
});

const buckwheat: Food = {
  id: 'usda-170686',
  source: 'local',
  name: 'Гречка варёная',
  per100g: { kcal: 92, protein: 3.38, fat: 0.62, carbs: 19.94 },
  servings: [],
  updatedAt: 0,
};

describe('diary entries', () => {
  it('adds an entry with a snapshot and marks the food as recently used', async () => {
    await db.foods.put(buckwheat);
    const e = await addFoodEntry(db, {
      food: buckwheat,
      date: '2026-12-16',
      meal: 'lunch',
      grams: 150,
    });
    expect(e.snapshot).toEqual({ name: 'Гречка варёная', per100g: buckwheat.per100g });
    expect((await db.foods.get(buckwheat.id))?.lastUsedAt).toBeGreaterThan(0);

    // Editing the food later does not change history
    await db.foods.update(buckwheat.id, { per100g: { kcal: 999 } });
    const [stored] = await entriesForDay(db, '2026-12-16');
    expect(stored?.snapshot.per100g.kcal).toBe(92);
    expect(
      sumEntries(stored ? [{ per100g: stored.snapshot.per100g, grams: stored.grams }] : []).values
        .kcal,
    ).toBe(138);
  });

  it('rejects 0 or invalid grams', async () => {
    await expect(
      addFoodEntry(db, { food: buckwheat, date: '2026-12-16', meal: 'lunch', grams: 0 }),
    ).rejects.toThrow();
    await expect(
      addFoodEntry(db, { food: buckwheat, date: '2026-12-16', meal: 'lunch', grams: Number.NaN }),
    ).rejects.toThrow();
  });

  it('quick entry: calories only, macros optional', async () => {
    const e = await addQuickEntry(db, { date: '2026-12-16', meal: 'dinner', kcal: 600 });
    expect(e).toMatchObject({
      quick: true,
      grams: 100,
      snapshot: { name: 'Быстрая запись', per100g: { kcal: 600 } },
    });
    const t = sumEntries([{ per100g: e.snapshot.per100g, grams: e.grams }]);
    expect(t.values.kcal).toBe(600);
    expect(t.missing.protein).toBe(1);
  });

  it('only entries of the requested local day', async () => {
    await addQuickEntry(db, { date: '2026-12-15', meal: 'lunch', kcal: 1 });
    await addQuickEntry(db, { date: '2026-12-16', meal: 'lunch', kcal: 2 });
    expect((await entriesForDay(db, '2026-12-16')).map((e) => e.snapshot.per100g.kcal)).toEqual([
      2,
    ]);
  });

  it('edit grams drops the old portion label; edit meal keeps it', async () => {
    await db.foods.put(buckwheat);
    const e = await addFoodEntry(db, {
      food: buckwheat,
      date: '2026-12-16',
      meal: 'lunch',
      grams: 100,
      amountLabel: '1 чашка',
    });
    await updateEntry(db, e.id, { meal: 'dinner' });
    expect((await db.log.get(e.id))?.amountLabel).toBe('1 чашка');
    await updateEntry(db, e.id, { grams: 200 });
    const after = await db.log.get(e.id);
    expect(after).toMatchObject({ grams: 200, meal: 'dinner' });
    expect(after?.amountLabel).toBeUndefined();
    await expect(updateEntry(db, e.id, { grams: -1 })).rejects.toThrow();
  });

  it('delete + undo restores the same entry', async () => {
    const e = await addQuickEntry(db, { date: '2026-12-16', meal: 'lunch', kcal: 300 });
    const deleted = await deleteEntry(db, e.id);
    expect(await db.log.count()).toBe(0);
    if (deleted) await restoreEntry(db, deleted);
    expect(await db.log.get(e.id)).toEqual(e);
  });

  it('copies a meal or a whole day as new entries', async () => {
    await addQuickEntry(db, { date: '2026-12-15', meal: 'breakfast', kcal: 300 });
    await addQuickEntry(db, { date: '2026-12-15', meal: 'breakfast', kcal: 100 });
    await addQuickEntry(db, { date: '2026-12-15', meal: 'dinner', kcal: 500 });
    expect(
      await copyEntries(db, { date: '2026-12-15', meal: 'breakfast' }, { date: '2026-12-16' }),
    ).toHaveLength(2);
    const copies = await copyEntries(db, { date: '2026-12-15' }, { date: '2026-12-17' });
    expect(copies).toHaveLength(3);
    expect(
      await copyEntries(
        db,
        { date: '2026-12-15', meal: 'dinner' },
        { date: '2026-12-16', meal: 'lunch' },
      ),
    ).toHaveLength(1);
    const day16 = await entriesForDay(db, '2026-12-16');
    expect(day16.map((e) => `${e.meal}:${e.snapshot.per100g.kcal}`).sort()).toEqual([
      'breakfast:100',
      'breakfast:300',
      'lunch:500',
    ]);
    expect(new Set((await db.log.toArray()).map((e) => e.id)).size).toBe(9);
    expect(await copyEntries(db, { date: '2020-01-01' }, { date: '2026-12-16' })).toEqual([]);

    // undo removes only the copies, also when the target day had entries of its own
    await addQuickEntry(db, { date: '2026-12-17', meal: 'lunch', kcal: 50 });
    await deleteEntries(db, copies);
    expect((await entriesForDay(db, '2026-12-17')).map((e) => e.snapshot.per100g.kcal)).toEqual([
      50,
    ]);
    expect(await entriesForDay(db, '2026-12-15')).toHaveLength(3);
  });

  it('clears one meal of one day and can restore it', async () => {
    await addQuickEntry(db, { date: '2026-12-16', meal: 'breakfast', kcal: 300 });
    await addQuickEntry(db, { date: '2026-12-16', meal: 'breakfast', kcal: 100 });
    await addQuickEntry(db, { date: '2026-12-16', meal: 'lunch', kcal: 500 });
    await addQuickEntry(db, { date: '2026-12-15', meal: 'breakfast', kcal: 200 });
    const removed = await clearMeal(db, '2026-12-16', 'breakfast');
    expect(removed).toHaveLength(2);
    expect((await entriesForDay(db, '2026-12-16')).map((e) => e.meal)).toEqual(['lunch']);
    expect(await db.log.count()).toBe(2); // other day untouched
    await restoreEntries(db, removed);
    expect(await db.log.count()).toBe(4);
    expect(await clearMeal(db, '2026-12-16', 'snack')).toEqual([]);
  });

  it('favourite toggle', async () => {
    await db.foods.put(buckwheat);
    await setFavorite(db, buckwheat.id, true);
    expect((await db.foods.get(buckwheat.id))?.favorite).toBe(true);
  });
});

describe('local base import', () => {
  const file = (version: number, names: string[]): LocalBaseFile => ({
    version,
    source: 'test',
    count: names.length,
    foods: names.map((name, i) => ({
      id: `usda-${i}`,
      fdcId: i,
      name,
      aliases: [],
      per100g: { kcal: 100 + i },
      servings: [],
    })),
  });

  it('imports once per version and keeps favourites and recents', async () => {
    expect(await importLocalBase(db, file(1, ['А', 'Б']))).toBe(2);
    expect(await importLocalBase(db, file(1, ['А', 'Б']))).toBe(0);
    await db.foods.update('usda-0', { favorite: true, lastUsedAt: 5 });
    // Version 2 renames А and drops Б
    expect(await importLocalBase(db, file(2, ['А новое']))).toBe(1);
    const all = await db.foods.toArray();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({
      name: 'А новое',
      favorite: true,
      lastUsedAt: 5,
      source: 'local',
    });
  });

  it('never touches custom foods', async () => {
    await db.foods.put({ ...buckwheat, id: 'my', source: 'custom' });
    await importLocalBase(db, file(1, ['А']));
    expect(await db.foods.get('my')).toBeDefined();
  });
});

describe('own recipes', () => {
  it('save → food; edit keeps id; delete + restore', async () => {
    const { saveRecipe, deleteRecipe, restoreRecipe } = await import('./recipeRepo');
    const ingredients = [{ foodId: 'a', name: 'Гречка', per100g: { kcal: 92 }, grams: 200 }];
    const food = await saveRecipe(db, { name: ' Каша ', ingredients, servingsCount: 2 });
    expect(food).toMatchObject({ source: 'recipe', name: 'Каша', per100g: { kcal: 92 } });
    const recipeId = food.sourceId as string;
    const edited = await saveRecipe(
      db,
      { name: 'Каша', ingredients, cookedWeightG: 400, servingsCount: 2 },
      recipeId,
    );
    expect(edited.id).toBe(food.id);
    expect(edited.per100g.kcal).toBe(46);
    const removed = await deleteRecipe(db, recipeId);
    expect(await db.foods.get(food.id)).toBeUndefined();
    if (removed) await restoreRecipe(db, removed);
    expect((await db.foods.get(food.id))?.per100g.kcal).toBe(46);
    await expect(saveRecipe(db, { name: 'x', ingredients: [] })).rejects.toThrow();
  });
});
