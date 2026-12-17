import { describe, expect, it } from 'vitest';
import { nearestIndex, niceTicks, scaleLinear } from './chart';

describe('chart helpers', () => {
  it('nice ticks cover the range with round steps', () => {
    expect(niceTicks(78.3, 81.6)).toEqual([78, 79, 80, 81, 82]);
    expect(niceTicks(0, 2450, 4)).toEqual([0, 1000, 2000, 3000]);
    expect(niceTicks(79.9, 80.4, 4)).toEqual([79.8, 80, 80.2, 80.4]);
    expect(niceTicks(80, 80)).toEqual([79, 79.5, 80, 80.5, 81]);
    expect(niceTicks(NaN, 1)).toEqual([]);
  });

  it('linear scale incl. zero-width domain; nearest index', () => {
    expect(scaleLinear(0, 10, 0, 100)(2.5)).toBe(25);
    expect(scaleLinear(80, 70, 0, 100)(75)).toBe(50);
    expect(scaleLinear(5, 5, 0, 100)(5)).toBe(50);
    expect(nearestIndex([0, 10, 20], 14)).toBe(1);
    expect(nearestIndex([0, 10, 20], 16)).toBe(2);
    expect(nearestIndex([], 1)).toBe(0);
  });
});
