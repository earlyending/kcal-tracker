import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentDay, dayEndText, dayOf, onDayEnd, readDayEnd, setDayEnd } from './day';

afterEach(() => {
  setDayEnd(undefined);
  vi.useRealTimers();
});

describe('the day of the diary', () => {
  it('ends at 6 in the morning, not at midnight', () => {
    expect(dayOf(new Date(2026, 11, 23, 23, 59))).toBe('2026-12-23');
    expect(dayOf(new Date(2026, 11, 24, 0, 0))).toBe('2026-12-23');
    expect(dayOf(new Date(2026, 11, 24, 5, 59))).toBe('2026-12-23');
    expect(dayOf(new Date(2026, 11, 24, 6, 0))).toBe('2026-12-24');
  });
  it('over the border of a month and of a year', () => {
    expect(dayOf(new Date(2027, 0, 1, 3, 0))).toBe('2026-12-31');
    expect(dayOf(new Date(2028, 2, 1, 3, 0))).toBe('2028-02-29');
  });
  it('the hour can be another one, 0 is midnight; screens are told', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 24, 4, 30));
    const tell = vi.fn();
    const stop = onDayEnd(tell);
    expect(currentDay()).toBe('2026-12-23');
    setDayEnd(4);
    expect(currentDay()).toBe('2026-12-24');
    setDayEnd(4);
    expect(tell).toHaveBeenCalledTimes(1);
    stop();
    setDayEnd(0);
    expect(tell).toHaveBeenCalledTimes(1);
    expect(dayOf(new Date(2026, 11, 24, 0, 0))).toBe('2026-12-24');
  });
  it('a strange hour from a backup is the usual one', () => {
    for (const odd of [undefined, null, 25, -1, 4.5, '4', {}]) expect(readDayEnd(odd)).toBe(6);
    expect(readDayEnd(0)).toBe(0);
  });
  it('in words', () => {
    expect([0, 6].map(dayEndText)).toEqual(['в полночь', 'в 6:00']);
  });
});
