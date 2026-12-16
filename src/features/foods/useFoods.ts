import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../lib/db/db';
import type { Food } from '../../lib/db/types';

/** All foods (local base + own), live. ~500 rows: fine to keep in memory for instant search. */
export function useFoods(): Food[] | undefined {
  return useLiveQuery(() => db.foods.toArray(), []);
}

export function useFood(id: string | undefined): Food | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.foods.get(id)) ?? null) : null), [id]);
}
