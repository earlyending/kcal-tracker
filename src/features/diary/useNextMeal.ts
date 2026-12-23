import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../lib/db/db';
import { entriesForDay } from '../../lib/db/diaryRepo';
import type { Meal } from '../../lib/db/types';
import { useMinute } from '../../ui/useToday';
import { nextMeal } from './meals';

/** The meal to offer on this day; undefined until the diary is read. */
export function useNextMeal(date: string, today: string): Meal | undefined {
  const entries = useLiveQuery(() => entriesForDay(db, date), [date]);
  const now = useMinute();
  return entries && nextMeal(entries, now, date < today);
}
