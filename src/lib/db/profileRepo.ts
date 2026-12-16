import type { Profile } from '../nutrition/types';
import type { TrackerDB } from './db';
import type { ProfileRecord, WeightEntry } from './types';

const PROFILE_ID = 'me' as const;

function toRecord(profile: Profile): ProfileRecord {
  return { ...profile, id: PROFILE_ID, updatedAt: Date.now() };
}

export function stripRecord(record: ProfileRecord): Profile {
  const { id: _id, updatedAt: _updatedAt, ...profile } = record;
  return profile;
}

export async function getProfile(db: TrackerDB): Promise<Profile | undefined> {
  const record = await db.profile.get(PROFILE_ID);
  return record ? stripRecord(record) : undefined;
}

/** Current weight = the latest weight entry (by local date). */
export async function getLatestWeight(db: TrackerDB): Promise<WeightEntry | undefined> {
  return db.weights.orderBy('date').last();
}

/** One weight per day: a second entry for the same date replaces the first. */
export async function setWeight(db: TrackerDB, date: string, kg: number): Promise<void> {
  if (!Number.isFinite(kg) || kg <= 0) throw new Error(`Invalid weight: ${kg}`);
  await db.weights.put({ date, kg });
}

export async function saveProfile(db: TrackerDB, profile: Profile): Promise<void> {
  await db.profile.put(toRecord(profile));
}

/** Saves the profile and today's weight atomically (onboarding and «Изменить данные»). */
export async function saveProfileWithWeight(
  db: TrackerDB,
  profile: Profile,
  weightKg: number,
  today: string,
): Promise<void> {
  await db.transaction('rw', db.profile, db.weights, async () => {
    await saveProfile(db, profile);
    const latest = await getLatestWeight(db);
    // Only write when the weight actually changed, so editing other fields does not add entries.
    if (!latest || latest.kg !== weightKg || latest.date > today) {
      await setWeight(db, today, weightKg);
    }
  });
}

export async function updateProfile(db: TrackerDB, patch: Partial<Profile>): Promise<void> {
  await db.transaction('rw', db.profile, async () => {
    const current = await getProfile(db);
    if (!current) throw new Error('Profile does not exist yet');
    await saveProfile(db, { ...current, ...patch });
  });
}
