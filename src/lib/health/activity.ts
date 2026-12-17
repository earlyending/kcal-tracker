// NUTRITION_MATH §13: which Apple Watch activity (if any) a day's norm uses.
import type { ActivityRecord } from '../db/types';
import { WATCH_TRUST } from '../nutrition/constants';
import type { DayActivity, Profile, WatchSettings } from '../nutrition/types';

/** Trust in %, kept inside 50–100 and on the 10 % step; anything invalid → 100 %. */
export function clampTrust(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return WATCH_TRUST.default;
  const stepped = Math.round(value / WATCH_TRUST.step) * WATCH_TRUST.step;
  return Math.min(WATCH_TRUST.max, Math.max(WATCH_TRUST.min, stepped));
}

export function watchEnabled(profile: Profile | undefined): boolean {
  return profile?.watch?.enabled === true;
}

/** The activity to feed into computeNorms for a day, or undefined (→ profile activity factor). */
export function dayActivity(
  profile: Profile | undefined,
  record: Pick<ActivityRecord, 'activeKcal'> | undefined,
): DayActivity | undefined {
  if (!watchEnabled(profile) || !record) return undefined;
  if (!Number.isFinite(record.activeKcal) || record.activeKcal < 0) return undefined;
  return { activeKcal: record.activeKcal, trustPercent: clampTrust(profile?.watch?.trustPercent) };
}

/** Settings after the first successful import: switched on, trust kept. */
export function enabledWatch(current: WatchSettings | undefined): WatchSettings {
  return { enabled: true, trustPercent: clampTrust(current?.trustPercent) };
}
