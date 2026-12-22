import type { TrackerDB } from './db';
import type { Food, LogEntry, Meal, Nutrients } from './types';

export const MEALS: { value: Meal; title: string }[] = [
  { value: 'breakfast', title: 'Завтрак' },
  { value: 'lunch', title: 'Обед' },
  { value: 'dinner', title: 'Ужин' },
  { value: 'snack', title: 'Перекус' },
];

export const newId = (): string => crypto.randomUUID();

export function entriesForDay(db: TrackerDB, date: string): Promise<LogEntry[]> {
  return db.log.where('date').equals(date).sortBy('createdAt');
}

/** Adds a food to the diary with a snapshot of its values (later edits of the food do not change history). */
export async function addFoodEntry(
  db: TrackerDB,
  input: { food: Food; date: string; meal: Meal; grams: number; amountLabel?: string },
): Promise<LogEntry> {
  const { food, date, meal, grams, amountLabel } = input;
  if (!Number.isFinite(grams) || grams <= 0) throw new Error(`Invalid grams: ${grams}`);
  const now = Date.now();
  const entry: LogEntry = {
    id: newId(),
    date,
    meal,
    foodId: food.id,
    snapshot: {
      name: food.name,
      ...(food.brand ? { brand: food.brand } : {}),
      per100g: structuredClone(food.per100g),
    },
    grams,
    ...(amountLabel ? { amountLabel } : {}),
    createdAt: now,
  };
  await db.transaction('rw', db.log, db.foods, async () => {
    await db.log.add(entry);
    await db.foods.update(food.id, { lastUsedAt: now });
  });
  return entry;
}

/** «Только калории»: totals are stored as per-100 g values with grams = 100. */
export async function addQuickEntry(
  db: TrackerDB,
  input: {
    date: string;
    meal: Meal;
    name?: string;
    kcal: number;
    protein?: number;
    fat?: number;
    carbs?: number;
  },
): Promise<LogEntry> {
  if (!Number.isFinite(input.kcal) || input.kcal < 0)
    throw new Error(`Invalid kcal: ${input.kcal}`);
  const per100g: Nutrients = { kcal: input.kcal };
  if (input.protein !== undefined) per100g.protein = input.protein;
  if (input.fat !== undefined) per100g.fat = input.fat;
  if (input.carbs !== undefined) per100g.carbs = input.carbs;
  const entry: LogEntry = {
    id: newId(),
    date: input.date,
    meal: input.meal,
    snapshot: { name: input.name?.trim() || 'Быстрая запись', per100g },
    grams: 100,
    quick: true,
    createdAt: Date.now(),
  };
  await db.log.add(entry);
  return entry;
}

export async function updateEntry(
  db: TrackerDB,
  id: string,
  patch: Partial<Pick<LogEntry, 'grams' | 'meal' | 'amountLabel' | 'date'>>,
): Promise<void> {
  if (patch.grams !== undefined && (!Number.isFinite(patch.grams) || patch.grams <= 0)) {
    throw new Error(`Invalid grams: ${patch.grams}`);
  }
  await db.transaction('rw', db.log, async () => {
    const entry = await db.log.get(id);
    if (!entry) throw new Error(`Entry ${id} not found`);
    const next: LogEntry = { ...entry, ...patch };
    // A grams edit without a new label makes the old "2 × 1 шт" label wrong
    if (patch.grams !== undefined && patch.amountLabel === undefined) delete next.amountLabel;
    await db.log.put(next);
  });
}

/** Deletes and returns the entry, so the UI can offer «Отменить». */
export async function deleteEntry(db: TrackerDB, id: string): Promise<LogEntry | undefined> {
  return db.transaction('rw', db.log, async () => {
    const entry = await db.log.get(id);
    if (entry) await db.log.delete(id);
    return entry;
  });
}

export async function restoreEntry(db: TrackerDB, entry: LogEntry): Promise<void> {
  await db.log.put(entry);
}

/** Copies entries (whole day or one meal) to another date as new entries and returns them («Отменить»). */
export async function copyEntries(
  db: TrackerDB,
  from: { date: string; meal?: Meal },
  to: { date: string; meal?: Meal },
): Promise<LogEntry[]> {
  const source = (await entriesForDay(db, from.date)).filter(
    (e) => !from.meal || e.meal === from.meal,
  );
  const now = Date.now();
  const copies = source.map((e, i) => ({
    ...structuredClone(e),
    id: newId(),
    date: to.date,
    meal: to.meal ?? e.meal,
    createdAt: now + i,
  }));
  await db.log.bulkAdd(copies);
  return copies;
}

/** Undo of copying: removes exactly the entries it created. */
export async function deleteEntries(db: TrackerDB, entries: LogEntry[]): Promise<void> {
  await db.log.bulkDelete(entries.map((e) => e.id));
}

export async function setFavorite(db: TrackerDB, foodId: string, favorite: boolean): Promise<void> {
  await db.foods.update(foodId, { favorite });
}

/** Deletes all entries of one meal on a day and returns them, so the UI can offer «Отменить». */
export async function clearMeal(db: TrackerDB, date: string, meal: Meal): Promise<LogEntry[]> {
  return db.transaction('rw', db.log, async () => {
    const entries = (await entriesForDay(db, date)).filter((e) => e.meal === meal);
    await db.log.bulkDelete(entries.map((e) => e.id));
    return entries;
  });
}

export async function restoreEntries(db: TrackerDB, entries: LogEntry[]): Promise<void> {
  await db.log.bulkPut(entries);
}
