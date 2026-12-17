import type { ActivityDay } from '../health/activityText';
import type { TrackerDB } from './db';
import type { ActivityRecord } from './types';

/**
 * Saves the days sent by the shortcut. A day that is already stored is REPLACED (the shortcut
 * always sends the full day total), so sending twice never doubles anything.
 */
export async function saveActivityDays(
  db: TrackerDB,
  days: ActivityDay[],
  now = Date.now(),
): Promise<{ added: number; updated: number }> {
  return db.transaction('rw', db.activity, async () => {
    const existing = await db.activity.bulkGet(days.map((d) => d.date));
    await db.activity.bulkPut(
      days.map((d): ActivityRecord => ({ date: d.date, activeKcal: d.activeKcal, updatedAt: now })),
    );
    const updated = existing.filter(Boolean).length;
    return { added: days.length - updated, updated };
  });
}

export function activityForDay(db: TrackerDB, date: string): Promise<ActivityRecord | undefined> {
  return db.activity.get(date);
}

export function activityBetween(
  db: TrackerDB,
  first: string,
  last: string,
): Promise<ActivityRecord[]> {
  return db.activity.where('date').between(first, last, true, true).toArray();
}
