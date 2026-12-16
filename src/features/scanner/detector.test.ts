import { describe, expect, it } from 'vitest';
import { ReadConfirmer, pickBarcode } from './detector';

describe('pickBarcode', () => {
  it('skips misreads (bad check digit) and expands UPC-E', () => {
    expect(
      pickBarcode([
        { rawValue: '3017624010702', format: 'ean_13' },
        { rawValue: '3017624010701', format: 'ean_13' },
      ]),
    ).toBe('3017624010701');
    expect(pickBarcode([{ rawValue: '04252614', format: 'upc_e' }])).toBe('042100005264');
    expect(pickBarcode([{ rawValue: '0042100005264', format: 'upc_e' }])).toBe('0042100005264');
    expect(pickBarcode([])).toBeUndefined();
    expect(pickBarcode([{ rawValue: 'hello', format: 'ean_13' }])).toBeUndefined();
  });
});

describe('ReadConfirmer', () => {
  it('needs the same code in two consecutive frames', () => {
    const c = new ReadConfirmer();
    expect(c.push('3017624010701')).toBeUndefined();
    expect(c.push(undefined)).toBeUndefined(); // empty frame does not reset
    expect(c.push('3017624010701')).toBe('3017624010701');
    expect(c.push('4601674085292')).toBeUndefined();
    expect(c.push('3017624010701')).toBeUndefined();
  });
});
