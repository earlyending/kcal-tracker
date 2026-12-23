import { describe, expect, it } from 'vitest';
import { splitLine, wholeShares } from './line';

const add = (list: number[]) => list.reduce((a, v) => a + v, 0);
const widths = (list: number[], options?: Parameters<typeof splitLine>[1]) =>
  splitLine(list, options).pieces.map((p) => [p.part, Math.round(p.width * 100) / 100, p.past]);

describe('splitLine', () => {
  it('within the goal: the width is the share, the rest is dark', () => {
    expect(widths([35, 14], { goal: 70 })).toEqual([
      [0, 50, false],
      [1, 20, false],
    ]);
    expect(splitLine([35, 14], { goal: 70 })).toMatchObject({ over: false });
    expect(splitLine([35, 14], { goal: 70 }).rest).toBeCloseTo(30);
  });

  it('nothing written: only the dark rest', () => {
    expect(splitLine([0], { goal: 140 })).toEqual({ pieces: [], rest: 100, over: false });
    expect(splitLine([], { goal: 140 }).rest).toBe(100);
    expect(splitLine([0, 0])).toEqual({ pieces: [], rest: 100, over: false });
  });

  it('exactly the goal: full, no excess; sums of decimals are never exact', () => {
    expect(splitLine([140], { goal: 140 })).toMatchObject({ rest: 0, over: false });
    expect(splitLine([0.1, 0.2], { goal: 0.3 })).toMatchObject({ rest: 0, over: false });
    expect(widths([0.1, 0.2], { goal: 0.3 }).every(([, , past]) => !past)).toBe(true);
  });

  it('past the goal: the part that crosses it is cut there, the whole line is the sum', () => {
    expect(widths([50, 100, 50], { goal: 100 })).toEqual([
      [0, 25, false],
      [1, 25, false],
      [1, 25, true],
      [2, 25, true],
    ]);
    // a part that ends at the goal is not cut
    expect(widths([100, 100], { goal: 100 })).toEqual([
      [0, 50, false],
      [1, 50, true],
    ]);
  });

  it('lines under each other share one scale; a sum above it is not cut off', () => {
    expect(widths([1000], { goal: 2000, full: 4000 })).toEqual([[0, 25, false]]);
    expect(splitLine([1000], { goal: 2000, full: 4000 }).rest).toBe(25);
    expect(widths([3000], { goal: 2000, full: 4000 })).toEqual([
      [0, 50, false],
      [0, 25, true],
    ]);
    expect(widths([90, 60], { full: 200 })).toEqual([
      [0, 45, false],
      [1, 30, false],
    ]);
    expect(widths([5000], { goal: 2000, full: 4000 })).toEqual([
      [0, 40, false],
      [0, 60, true],
    ]);
  });

  it('a goal of 0, broken and negative numbers do not break the line', () => {
    expect(splitLine([0, 0], { goal: 0 }).rest).toBe(100);
    expect(widths([5], { goal: 0 })).toEqual([[0, 100, true]]);
    expect(widths([5], { goal: Number.NaN })).toEqual([[0, 100, true]]);
    expect(widths([Number.NaN, -5, 70], { goal: 140, full: Number.NaN })).toEqual([[2, 50, false]]);
  });

  it('always makes the whole width, whatever the numbers are', () => {
    let seed = 7;
    const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 500; i++) {
      const values = Array.from({ length: 1 + next(6) }, () => next(900) / 7);
      const goal = 1 + next(1500);
      const { pieces, rest, over } = splitLine(values, { goal });
      expect(add(pieces.map((p) => p.width)) + rest).toBeCloseTo(100, 6);
      expect(over).toBe(pieces.some((p) => p.past));
      expect(over && rest > 0).toBe(false);
    }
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
