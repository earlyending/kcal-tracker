import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../lib/db/db';
import { getLatestWeight, getProfile } from '../../lib/db/profileRepo';
import type { Profile } from '../../lib/nutrition/types';

export type ProfileData =
  | { status: 'loading' }
  | { status: 'ready'; profile: Profile | undefined; weightKg: number | undefined };

/** Profile + current weight, live-updated from IndexedDB. */
export function useProfileData(): ProfileData {
  const data = useLiveQuery(async () => {
    const [profile, weight] = await Promise.all([getProfile(db), getLatestWeight(db)]);
    return { profile, weightKg: weight?.kg };
  }, []);
  return data ? { status: 'ready', ...data } : { status: 'loading' };
}
