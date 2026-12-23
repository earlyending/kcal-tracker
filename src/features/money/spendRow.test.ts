import { describe, expect, it } from 'vitest';
import { FULL_ROW } from '../../lib/segments';
import { spendRow } from './spendRow';

const rows = (...totals: number[]) => totals.map((total) => ({ total }));

describe('spendRow', () => {
  it('the top three and «Другое» make exactly what was spent, the shares make 100', () => {
    const r = spendRow(rows(32000, 18650, 11240, 6480, 5900, 4700, 4300, 3130), 86400, 110000);
    expect(r.values).toEqual([32000, 18650, 11240, 24510]);
    expect(r.shares.reduce((a, v) => a + v, 0)).toBe(100);
    expect(r.rest).toBe(28);
    expect(r.length).toBeLessThanOrEqual(FULL_ROW);
  });

  it('a refund of another month makes the row shorter, never longer than the spent sum', () => {
    const r = spendRow(rows(1000, 500, 300, 200), 1900);
    expect(r.values.reduce((a, v) => a + v, 0)).toBe(1900);
    const less = spendRow(rows(1000, 500, 300), 900);
    expect(less.values.reduce((a, v) => a + v, 0)).toBeCloseTo(900);
  });

  it('the largest category has the whole bar, the others their part of it, a refund has none', () => {
    expect(spendRow(rows(2000, 1000, 500, 10, 0, -300), 3210).bars).toEqual([
      100, 50, 25, 0.5, 0, 0,
    ]);
  });

  it('nothing spent: no parts, no shares, nothing breaks', () => {
    const r = spendRow(rows(0, 0), 0, 5000);
    expect(r.values).toEqual([0, 0, 0]);
    expect(r.bars).toEqual([0, 0]);
    expect(r.rest).toBe(0);
  });
});
