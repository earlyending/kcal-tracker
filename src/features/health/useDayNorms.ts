import { useLiveQuery } from 'dexie-react-hooks';
import { activityForDay } from '../../lib/db/activityRepo';
import { db } from '../../lib/db/db';
import type { ActivityRecord } from '../../lib/db/types';
import { localDateString } from '../../lib/date';
import { dayActivity } from '../../lib/health/activity';
import { computeNorms, type NormsResult } from '../../lib/nutrition/norms';
import type { Profile } from '../../lib/nutrition/types';
import { useProfileData } from '../profile/useProfileData';

export type DayNorms =
  | { status: 'loading' }
  | {
      status: 'ready';
      profile: Profile | undefined;
      weightKg: number | undefined;
      /** Apple Watch activity stored for the day (phase 8) */
      activity: ActivityRecord | undefined;
      result: NormsResult | undefined;
    };

/** Norms of one day: the profile formula, or §13 with that day's Apple Watch activity. */
export function useDayNorms(date: string, today: string = localDateString()): DayNorms {
  const data = useProfileData();
  const activity = useLiveQuery(async () => ({ record: await activityForDay(db, date) }), [date]);
  if (data.status === 'loading' || !activity) return { status: 'loading' };
  const { profile, weightKg } = data;
  return {
    status: 'ready',
    profile,
    weightKg,
    activity: activity.record,
    result: profile
      ? computeNorms(profile, weightKg, today, dayActivity(profile, activity.record))
      : undefined,
  };
}
