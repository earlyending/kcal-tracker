import { sumEntries } from '../nutrition/entries';
import type { TrackerDB } from './db';
import { newId } from './diaryRepo';
import type { LogEntry, Meal, MealSet, MealSetItem } from './types';

/** Items of a set taken from diary entries (the snapshot is copied, not shared). */
export function itemsFromEntries(entries: LogEntry[]): MealSetItem[] {
  return [...entries]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((e) => ({
      ...(e.foodId ? { foodId: e.foodId } : {}),
      snapshot: structuredClone(e.snapshot),
      grams: e.grams,
      ...(e.amountLabel ? { amountLabel: e.amountLabel } : {}),
      ...(e.quick ? { quick: true } : {}),
    }));
}

export async function saveSet(
  db: TrackerDB,
  input: { name: string; items: MealSetItem[] },
  existingId?: string,
): Promise<MealSet> {
  const name = input.name.trim();
  if (!name) throw new Error('Set name is empty');
  if (input.items.length === 0) throw new Error('Set is empty');
  if (input.items.some((i) => !Number.isFinite(i.grams) || i.grams <= 0)) {
    throw new Error('Invalid grams in set');
  }
  const previous = existingId ? await db.sets.get(existingId) : undefined;
  const set: MealSet = {
    id: existingId ?? newId(),
    name,
    items: input.items,
    ...(previous?.lastUsedAt !== undefined ? { lastUsedAt: previous.lastUsedAt } : {}),
    updatedAt: Date.now(),
  };
  await db.sets.put(set);
  return set;
}

/**
 * Adds every item of a set to the diary in one go. A food that still exists gives its CURRENT
 * values (the new entries are new snapshots); a deleted food falls back to the set's own copy.
 * Returns the new entries so the UI can offer «Отменить».
 */
export async function addSetToDiary(
  db: TrackerDB,
  setId: string,
  date: string,
  meal: Meal,
): Promise<LogEntry[]> {
  return db.transaction('rw', db.sets, db.foods, db.log, async () => {
    const set = await db.sets.get(setId);
    if (!set) return [];
    const now = Date.now();
    const entries: LogEntry[] = [];
    for (const [i, item] of set.items.entries()) {
      const food = item.foodId && !item.quick ? await db.foods.get(item.foodId) : undefined;
      const snapshot = food
        ? {
            name: food.name,
            ...(food.brand ? { brand: food.brand } : {}),
            per100g: structuredClone(food.per100g),
          }
        : structuredClone(item.snapshot);
      entries.push({
        id: newId(),
        date,
        meal,
        ...(item.foodId ? { foodId: item.foodId } : {}),
        snapshot,
        grams: item.grams,
        ...(item.amountLabel ? { amountLabel: item.amountLabel } : {}),
        ...(item.quick ? { quick: true } : {}),
        createdAt: now + i,
      });
      if (food) await db.foods.update(food.id, { lastUsedAt: now });
    }
    await db.log.bulkAdd(entries);
    await db.sets.update(setId, { lastUsedAt: now });
    return entries;
  });
}

export async function deleteSet(db: TrackerDB, id: string): Promise<MealSet | undefined> {
  return db.transaction('rw', db.sets, async () => {
    const set = await db.sets.get(id);
    if (set) await db.sets.delete(id);
    return set;
  });
}

export async function restoreSet(db: TrackerDB, set: MealSet): Promise<void> {
  await db.sets.put(set);
}

/** Most recently used first, then by name. */
export function sortSets(sets: MealSet[]): MealSet[] {
  return [...sets].sort(
    (a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0) || a.name.localeCompare(b.name, 'ru'),
  );
}

/** Total kcal of a set from its own copies (for lists); undefined when any item lacks kcal. */
export function setKcal(items: MealSetItem[]): number | undefined {
  const t = sumEntries(items.map((i) => ({ per100g: i.snapshot.per100g, grams: i.grams })));
  return t.missing.kcal > 0 ? undefined : t.values.kcal;
}
