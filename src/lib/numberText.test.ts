import { describe, expect, it } from 'vitest';
import { readNumberText } from './numberText';

const value = (s: string) => {
  const r = readNumberText(s);
  return r.ok ? r.value : r.reason;
};

describe('readNumberText', () => {
  it('Russian, English and European spelling', () => {
    expect(value('1 234,56')).toBe(1234.56);
    expect(value('-1,234.56')).toBe(-1234.56);
    expect(value('1.234,56')).toBe(1234.56);
    expect(value('−1.234.567,89')).toBe(-1234567.89);
    expect(value('1.234.567')).toBe(1234567);
    expect(value('1,234,567')).toBe(1234567);
    expect(value('1\u00a0000')).toBe(1000);
    expect(value('+500')).toBe(500);
  });

  it('a single separator is decimal', () => {
    expect(value('80,5')).toBe(80.5);
    expect(value('0,125')).toBe(0.125);
    expect(value('0,00012')).toBe(0.00012);
    expect(value('1.250')).toBe(1.25);
    expect(value('1234,567')).toBe(1234.567);
    expect(value('1 250,500')).toBe(1250.5);
    expect(value('.5')).toBe(0.5);
    expect(value('1e-8')).toBe(1e-8);
  });

  it('«1,250» is not guessed', () => {
    for (const s of ['-1,250', '12,500', '999,000']) expect(value(s)).toBe('ambiguous');
  });

  it('everything else is not a number', () => {
    for (const s of ['', '.', 'abc', '12 руб', '1.23,45,6', '1.2.3', '12,34.5', '(500)', "1'234"])
      expect(value(s)).toBe('not_a_number');
  });
});
