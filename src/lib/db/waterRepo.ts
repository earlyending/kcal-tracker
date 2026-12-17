import type { TrackerDB } from './db';
import { newId } from './diaryRepo';
import type { WaterEntry } from './types';
import { isValidDrinkMl } from '../nutrition/water';

export async function waterForDay(db: TrackerDB, date: string): Promise<WaterEntry[]> {
  const list = await db.water.where('date').equals(date).toArray();
  return list.sort((a, b) => a.createdAt - b.createdAt);
}

/** Adds a drink; an insane amount is refused (returns undefined). */
export async function addWater(
  db: TrackerDB,
  date: string,
  ml: number,
  now = Date.now(),
): Promise<WaterEntry | undefined> {
  if (!isValidDrinkMl(ml)) return undefined;
  const entry: WaterEntry = { id: newId(), date, ml: Math.round(ml), createdAt: now };
  await db.water.add(entry);
  return entry;
}

/** Deletes a drink and returns it for «Отменить». */
export async function deleteWater(db: TrackerDB, id: string): Promise<WaterEntry | undefined> {
  const entry = await db.water.get(id);
  if (entry) await db.water.delete(id);
  return entry;
}

export async function restoreWater(db: TrackerDB, entry: WaterEntry): Promise<void> {
  await db.water.put(entry);
}
