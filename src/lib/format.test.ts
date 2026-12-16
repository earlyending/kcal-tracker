import { describe, expect, it } from 'vitest';
import { formatNum, parseDecimal } from './format';
import { localDateString, parseLocalDate } from './date';

describe('formatNum', () => {
  it('uses a comma and trims zeros', () => {
    expect(formatNum(1345.25, 2)).toBe('1345,25');
    expect(formatNum(61.3888)).toBe('61,4');
    expect(formatNum(64)).toBe('64');
    expect(formatNum(2759.0000000001, 0)).toBe('2759');
    expect(formatNum(-0.01)).toBe('0');
  });
});

describe('parseDecimal', () => {
  it.each([
    ['80', 80],
    ['80,5', 80.5],
    [' 80.5 ', 80.5],
    ['0', 0],
    [',5', 0.5],
  ])('"%s" → %f', (input, expected) => expect(parseDecimal(input)).toBe(expected));
  it.each(['', '  ', 'abc', '80кг', '1,2,3', '--1'])('"%s" → undefined', (input) =>
    expect(parseDecimal(input)).toBeUndefined(),
  );
});

describe('dates', () => {
  it('localDateString uses the local calendar day, not UTC', () => {
    // 00:30 local time on 1 Jan must stay 1 Jan whatever the time zone
    expect(localDateString(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01');
    expect(localDateString(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
  it('parseLocalDate rejects impossible dates', () => {
    expect(parseLocalDate('2026-02-29')).toBeUndefined();
    expect(parseLocalDate('2024-02-29')).toEqual({ y: 2024, m: 2, d: 29 });
    expect(parseLocalDate('2026-1-1')).toBeUndefined();
  });
});
