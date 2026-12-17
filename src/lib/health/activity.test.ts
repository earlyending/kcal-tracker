import { describe, expect, it } from 'vitest';
import type { Profile } from '../nutrition/types';
import { clampTrust, dayActivity, enabledWatch, watchEnabled } from './activity';

const base: Profile = {
  sex: 'male',
  birthDate: '1996-01-10',
  heightCm: 180,
  activity: 'moderate',
  goal: 'lose',
  rateKgPerWeek: 0.5,
};

describe('clampTrust', () => {
  it('keeps 50–100 % on a 10 % step; invalid → 100 %', () => {
    expect(clampTrust(80)).toBe(80);
    expect(clampTrust(84)).toBe(80);
    expect(clampTrust(30)).toBe(50);
    expect(clampTrust(150)).toBe(100);
    expect(clampTrust(undefined)).toBe(100);
    expect(clampTrust(Number.NaN)).toBe(100);
  });
});

describe('dayActivity', () => {
  const on: Profile = { ...base, watch: { enabled: true, trustPercent: 80 } };
  it('uses the day record only when the setting is on', () => {
    expect(dayActivity(on, { activeKcal: 640 })).toEqual({ activeKcal: 640, trustPercent: 80 });
    expect(dayActivity(base, { activeKcal: 640 })).toBeUndefined();
    expect(
      dayActivity({ ...base, watch: { enabled: false, trustPercent: 100 } }, { activeKcal: 640 }),
    ).toBeUndefined();
    expect(watchEnabled(undefined)).toBe(false);
  });
  it('no record → undefined (profile factor); 0 kcal is data; broken values are ignored', () => {
    expect(dayActivity(on, undefined)).toBeUndefined();
    expect(dayActivity(on, { activeKcal: 0 })).toEqual({ activeKcal: 0, trustPercent: 80 });
    expect(dayActivity(on, { activeKcal: -1 })).toBeUndefined();
    expect(dayActivity(on, { activeKcal: Number.NaN })).toBeUndefined();
  });
  it('first import switches the setting on and keeps the trust', () => {
    expect(enabledWatch(undefined)).toEqual({ enabled: true, trustPercent: 100 });
    expect(enabledWatch({ enabled: false, trustPercent: 70 })).toEqual({
      enabled: true,
      trustPercent: 70,
    });
  });
});
