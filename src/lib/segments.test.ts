import { describe, expect, it } from 'vitest';
import {
  countSegments,
  FULL_ROW,
  LONGEST_ROW,
  rowLength,
  segmentSize,
  wholeShares,
} from './segments';

const add = (list: number[]) => list.reduce((a, v) => a + v, 0);

describe('countSegments', () => {
  it('zero has no segments, the row is dark', () => {
    expect(countSegments([0], { goal: 140 })).toEqual({ each: [0], lit: 0, goalAt: 45, total: 45 });
    expect(countSegments([], { goal: 140 })).toEqual({ each: [], lit: 0, goalAt: 45, total: 45 });
  });

  it('less than one segment still shows one', () => {
    expect(countSegments([1], { goal: 2150, length: 43 })).toMatchObject({ each: [1], lit: 1 });
  });

  it('one stays dark while something is left', () => {
    expect(countSegments([139.9], { goal: 140 })).toMatchObject({ lit: 44, total: 45 });
  });

  it('exactly the goal fills the row, without an excess', () => {
    expect(countSegments([140], { goal: 140 })).toEqual({
      each: [45],
      lit: 45,
      goalAt: 45,
      total: 45,
    });
    // sums of decimals are never exact
    expect(countSegments([0.1, 0.2], { goal: 0.3 })).toMatchObject({ lit: 45, goalAt: 45 });
  });

  it('1 over the goal is one segment past it', () => {
    expect(countSegments([141], { goal: 140 })).toMatchObject({ lit: 45, goalAt: 44, total: 45 });
    expect(countSegments([2151], { goal: 2150, length: 43, grow: true })).toEqual({
      each: [44],
      lit: 44,
      goalAt: 43,
      total: 44,
    });
  });

  it('with grow the goal keeps its length and the excess is added', () => {
    // the evening of the mock-up: 414 + 592 + 672 + 640 of 2 150
    const row = countSegments([414, 592, 672, 640], { goal: 2150, length: 43, grow: true });
    expect(row).toEqual({ each: [8, 12, 14, 12], lit: 46, goalAt: 43, total: 46 });
  });

  it('much over the goal: the row stops at its longest and shows the true proportion', () => {
    const row = countSegments([4300, 2150], { goal: 2150, length: 43, grow: true });
    expect(row).toEqual({ each: [40, 20], lit: LONGEST_ROW, goalAt: 20, total: LONGEST_ROW });
    expect(countSegments([1_000_000], { goal: 1 })).toMatchObject({ lit: 45, goalAt: 1 });
  });

  it('many parts: each has its segment, the sum of the row stays right', () => {
    const tiny = countSegments([4000, 4000, ...Array<number>(10).fill(5)], {
      goal: 10_000,
      length: 15,
    });
    expect(Math.min(...tiny.each)).toBe(1);
    expect(add(tiny.each)).toBe(tiny.lit);
    expect(tiny.lit).toBeLessThan(tiny.total);
    // more parts than segments: the row becomes longer instead of losing one
    const crowd = countSegments(Array<number>(50).fill(1), { goal: 100 });
    expect(crowd).toMatchObject({ lit: 50, total: 51 });
  });

  it('a goal of 0: nothing eaten is a dark row, anything eaten lies past the goal', () => {
    expect(countSegments([0, 0], { goal: 0 })).toMatchObject({ each: [0, 0], lit: 0, total: 45 });
    expect(countSegments([5], { goal: 0 })).toMatchObject({ lit: 45, goalAt: 0 });
    expect(countSegments([5], { goal: 0, grow: true })).toMatchObject({ lit: 45, goalAt: 0 });
  });

  it('without a goal the parts fill the row', () => {
    expect(countSegments([54, 20, 26])).toEqual({
      each: [24, 9, 12],
      lit: FULL_ROW,
      goalAt: FULL_ROW,
      total: FULL_ROW,
    });
    expect(countSegments([0, 0])).toMatchObject({ lit: 0, total: 45 });
  });

  it('broken and negative numbers count as nothing', () => {
    expect(countSegments([Number.NaN, -5, 70], { goal: 140 }).each).toEqual([0, 0, 23]);
    expect(countSegments([5], { goal: Number.NaN })).toMatchObject({ goalAt: 0 });
  });

  it('keeps its promises for any row', () => {
    let seed = 7;
    const next = (max: number) => {
      seed = (seed * 16807) % 2147483647;
      return seed % max;
    };
    for (let i = 0; i < 3000; i++) {
      const values = Array.from({ length: 1 + next(9) }, () => (next(4) ? next(3000) : next(3)));
      const goal = next(5) ? next(6000) : undefined;
      const row = countSegments(values, { goal, length: 1 + next(50), grow: next(2) === 1 });
      const sum = add(values);
      expect(add(row.each)).toBe(row.lit);
      row.each.forEach((k, n) => {
        if (values[n]) expect(k).toBeGreaterThanOrEqual(1);
        else expect(k).toBe(0);
      });
      expect(row.total).toBeLessThanOrEqual(LONGEST_ROW);
      expect(row.lit).toBeLessThanOrEqual(row.total);
      if (goal !== undefined && sum < goal * 0.999) expect(row.lit).toBeLessThan(row.total);
      if (goal !== undefined && sum > goal * 1.001) expect(row.lit).toBeGreaterThan(row.goalAt);
    }
  });
});

describe('segmentSize, rowLength', () => {
  it('one segment is a round amount and a goal takes 25 to 50 of them', () => {
    expect([2150, 110_000, 80_000, 2250].map(segmentSize)).toEqual([50, 2500, 2000, 50]);
    expect([2150, 110_000, 80_000].map(rowLength)).toEqual([43, 44, 40]);
    for (let goal = 60; goal < 5_000_000; goal = Math.ceil(goal * 1.13)) {
      expect(rowLength(goal)).toBeGreaterThanOrEqual(20);
      expect(rowLength(goal)).toBeLessThanOrEqual(50);
    }
  });

  it('no goal gives a usual row', () => {
    expect([0, -5, Number.NaN].map(rowLength)).toEqual([45, 45, 45]);
    expect(segmentSize(0)).toBe(1);
  });
});

describe('wholeShares', () => {
  it('always makes exactly 100', () => {
    expect(wholeShares([1, 1, 1])).toEqual([34, 33, 33]);
    expect(wholeShares([32_000, 18_650, 11_240, 24_510])).toEqual([37, 22, 13, 28]);
    for (let n = 1; n < 40; n++) {
      const list = Array.from({ length: n }, (_, i) => ((i * 7919) % 101) + 0.37);
      expect(add(wholeShares(list))).toBe(100);
    }
  });

  it('nothing spent has no shares, zero stays zero', () => {
    expect(wholeShares([0, 0])).toEqual([0, 0]);
    expect(wholeShares([])).toEqual([]);
    expect(wholeShares([5, 0, -3])).toEqual([100, 0, 0]);
  });
});
