import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TrackerDB } from './db';
import {
  getLatestWeight,
  getProfile,
  saveProfileWithWeight,
  setWeight,
  updateProfile,
} from './profileRepo';
import type { Profile } from '../nutrition/types';

const profile: Profile = {
  sex: 'male',
  birthDate: '1996-01-10',
  heightCm: 180,
  activity: 'moderate',
  goal: 'lose',
  rateKgPerWeek: 0.5,
};

let db: TrackerDB;
let n = 0;

beforeEach(() => {
  db = new TrackerDB(`test-${n++}`);
});

afterEach(async () => {
  await db.delete();
});

describe('schema v1', () => {
  it('creates all tables, including the ones for later phases', async () => {
    await db.open();
    expect(db.verno).toBe(5);
    expect(db.tables.map((t) => t.name).sort()).toEqual(
      [
        'activity',
        'finAccounts',
        'finBalances',
        'finImports',
        'finRates',
        'finTx',
        'foods',
        'log',
        'profile',
        'recipes',
        'sets',
        'settings',
        'water',
        'weights',
      ].sort(),
    );
    expect(db.foods.schema.indexes.map((i) => i.name).sort()).toEqual(
      ['aliases', 'barcode', 'lastUsedAt', 'name', 'source'].sort(),
    );
  });
});

describe('profile repository', () => {
  it('has no profile on first launch', async () => {
    expect(await getProfile(db)).toBeUndefined();
    expect(await getLatestWeight(db)).toBeUndefined();
  });

  it('onboarding saves the profile and the first weight', async () => {
    await saveProfileWithWeight(db, profile, 80, '2026-12-16');
    expect(await getProfile(db)).toEqual(profile);
    expect(await getLatestWeight(db)).toEqual({ date: '2026-12-16', kg: 80 });
  });

  it('current weight is the latest date, not the last written', async () => {
    await setWeight(db, '2026-12-16', 80);
    await setWeight(db, '2026-12-01', 82);
    expect((await getLatestWeight(db))?.kg).toBe(80);
  });

  it('a second weight on the same day replaces the first', async () => {
    await setWeight(db, '2026-12-16', 80);
    await setWeight(db, '2026-12-16', 79.5);
    expect(await db.weights.count()).toBe(1);
    expect((await getLatestWeight(db))?.kg).toBe(79.5);
  });

  it('editing other fields with the same weight adds no weight entry', async () => {
    await saveProfileWithWeight(db, profile, 80, '2026-12-10');
    await saveProfileWithWeight(db, { ...profile, heightCm: 181 }, 80, '2026-12-16');
    expect(await db.weights.count()).toBe(1);
    expect((await getProfile(db))?.heightCm).toBe(181);
  });

  it('a new weight on another day keeps history', async () => {
    await saveProfileWithWeight(db, profile, 80, '2026-12-10');
    await saveProfileWithWeight(db, profile, 79, '2026-12-16');
    expect(await db.weights.count()).toBe(2);
    expect((await getLatestWeight(db))?.kg).toBe(79);
  });

  it('rejects zero or invalid weight', async () => {
    await expect(setWeight(db, '2026-12-16', 0)).rejects.toThrow();
    await expect(setWeight(db, '2026-12-16', Number.NaN)).rejects.toThrow();
  });

  it('updateProfile merges overrides and keeps the rest', async () => {
    await saveProfileWithWeight(db, profile, 80, '2026-12-16');
    await updateProfile(db, { overrides: { kcal: 2000 } });
    expect(await getProfile(db)).toEqual({ ...profile, overrides: { kcal: 2000 } });
    await updateProfile(db, { overrides: {} });
    expect((await getProfile(db))?.overrides).toEqual({});
  });

  it('updateProfile without a profile fails loudly', async () => {
    await expect(updateProfile(db, { heightCm: 170 })).rejects.toThrow();
  });
});

describe('weights (phase 6)', () => {
  it('delete with undo, but never the only weigh-in; target weight set and cleared', async () => {
    const { deleteWeight, restoreWeight, setTargetWeight, setWeight, getProfile } =
      await import('./profileRepo');
    await saveProfileWithWeight(db, profile, 80, '2026-12-10');
    expect(await deleteWeight(db, '2026-12-10')).toEqual({ kind: 'only' });
    await setWeight(db, '2026-12-17', 79.4);
    const r = await deleteWeight(db, '2026-12-17');
    expect(r).toEqual({ kind: 'deleted', entry: { date: '2026-12-17', kg: 79.4 } });
    expect(await deleteWeight(db, '2026-12-17')).toEqual({ kind: 'missing' });
    if (r.kind === 'deleted') await restoreWeight(db, r.entry);
    expect(await db.weights.count()).toBe(2);

    await setTargetWeight(db, 75);
    expect((await getProfile(db))?.targetWeightKg).toBe(75);
    await setTargetWeight(db, undefined);
    expect(await getProfile(db)).not.toHaveProperty('targetWeightKg');
    expect((await getProfile(db))?.heightCm).toBe(profile.heightCm);
  });
});
