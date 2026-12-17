// Imports the bundled USDA-based food base (public/data/foods.ru.json) into IndexedDB.
import type { TrackerDB } from '../db/db';
import type { Food, Nutrients } from '../db/types';
import { BUILTIN_RECIPES_KEY, ensureBuiltinRecipes } from './builtinRecipes';

export const LOCAL_DB_VERSION_KEY = 'localDbVersion';

export type LocalBaseFile = {
  version: number;
  source: string;
  count: number;
  foods: {
    id: string;
    fdcId: number;
    name: string;
    aliases: string[];
    per100g: Nutrients;
    servings: { label: string; grams: number }[];
    densityGPerMl?: number;
  }[];
};

export function localBaseUrl(base = import.meta.env.BASE_URL): string {
  return `${base}data/foods.ru.json`;
}

function isLocalBaseFile(value: unknown): value is LocalBaseFile {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<LocalBaseFile>;
  return typeof v.version === 'number' && Array.isArray(v.foods);
}

/**
 * Puts the local base into `foods` when its version is newer than the stored one.
 * Keeps the user's favourites and «recently used» marks; removes local foods dropped from the base.
 * Returns the number of imported foods, or 0 when already up to date.
 */
export async function importLocalBase(db: TrackerDB, file: LocalBaseFile): Promise<number> {
  const stored = (await db.settings.get(LOCAL_DB_VERSION_KEY))?.value;
  if (typeof stored === 'number' && stored >= file.version) return 0;

  const now = Date.now();
  await db.transaction('rw', db.foods, db.settings, async () => {
    const existing = await db.foods.where('source').equals('local').toArray();
    const byId = new Map(existing.map((f) => [f.id, f]));
    const foods: Food[] = file.foods.map((f) => {
      const old = byId.get(f.id);
      const food: Food = {
        id: f.id,
        source: 'local',
        sourceId: String(f.fdcId),
        name: f.name,
        aliases: f.aliases,
        per100g: f.per100g,
        servings: f.servings,
        updatedAt: now,
      };
      if (f.densityGPerMl !== undefined) food.densityGPerMl = f.densityGPerMl;
      if (old?.favorite) food.favorite = true;
      if (old?.lastUsedAt !== undefined) food.lastUsedAt = old.lastUsedAt;
      return food;
    });
    const keep = new Set(foods.map((f) => f.id));
    await db.foods.bulkDelete(existing.filter((f) => !keep.has(f.id)).map((f) => f.id));
    await db.foods.bulkPut(foods);
    await db.settings.put({ key: LOCAL_DB_VERSION_KEY, value: file.version });
    // new base values → built-in recipes are recalculated from them
    await db.settings.delete(BUILTIN_RECIPES_KEY);
  });
  return file.foods.length;
}

type FetchFn = (url: string) => Promise<Response>;

/** Downloads (or reads from the offline cache) the base file and imports it if needed. */
export async function ensureLocalBase(
  db: TrackerDB,
  fetchFn: FetchFn = (url) => fetch(url),
  url = localBaseUrl(),
): Promise<number> {
  const response = await fetchFn(url);
  if (!response.ok) throw new Error(`Не удалось загрузить базу продуктов (код ${response.status})`);
  const data: unknown = await response.json();
  if (!isLocalBaseFile(data)) throw new Error('Файл базы продуктов повреждён');
  const imported = await importLocalBase(db, data);
  await ensureBuiltinRecipes(db);
  return imported;
}
