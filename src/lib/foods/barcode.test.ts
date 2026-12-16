import { describe, expect, it } from 'vitest';
import { barcodeVariants, expandUpcE, hasValidCheckDigit, normalizeBarcode } from './barcode';

describe('check digit', () => {
  it.each([
    '3017624010701', // Nutella EAN-13 (used in diagnostics, found in OFF)
    '4601674085292', // ketchup EAN-13
    '96385074', // EAN-8 example from GS1
    '036000291452', // UPC-A example from GS1
    '10036000291459', // GTIN-14
  ])('accepts %s', (code) => expect(hasValidCheckDigit(code)).toBe(true));

  it.each(['3017624010702', '96385075', '123', '30176240107011', 'abcdefgh', ''])(
    'rejects %s',
    (code) => expect(hasValidCheckDigit(code)).toBe(false),
  );
});

describe('UPC-E', () => {
  it.each([
    ['01234505', '012000003455'], // last digit 0–2
    ['01234531', '012300000451'], // 3
    ['01234542', '012340000052'], // 4
    ['01234558', '012345000058'], // 5–9
    ['04252614', '042100005264'], // real code (Sprite), GS1 example
  ])('%s → %s', (upce, upca) => {
    expect(expandUpcE(upce)).toBe(upca);
  });
  it('rejects non UPC-E', () => {
    expect(expandUpcE('21234505')).toBeUndefined();
    expect(expandUpcE('123')).toBeUndefined();
  });
});

describe('normalizeBarcode', () => {
  it('strips spaces and dashes, checks the digit', () => {
    expect(normalizeBarcode(' 3017-6240 10701 ')).toBe('3017624010701');
    expect(normalizeBarcode('3017624010702')).toBeUndefined();
    expect(normalizeBarcode('')).toBeUndefined();
  });
  it('expands UPC-E reported by the scanner', () => {
    expect(normalizeBarcode('04252614', 'upc_e')).toBe('042100005264');
    expect(normalizeBarcode('04252615', 'upc_e')).toBeUndefined();
    // what ZXing 3.1.9 actually returned for a generated UPC-E image (checked 2026-12-16)
    expect(normalizeBarcode('0042100005264', 'upc_e')).toBe('0042100005264');
    expect(normalizeBarcode('042100005264', 'upc_e')).toBe('042100005264');
  });
});

describe('barcodeVariants', () => {
  it('UPC-A ↔ EAN-13 with leading zero', () => {
    expect(barcodeVariants('042100005264')).toEqual(['042100005264', '0042100005264']);
    expect(barcodeVariants('0042100005264')).toEqual(['0042100005264', '042100005264']);
    expect(barcodeVariants('3017624010701')).toEqual(['3017624010701']);
  });
});
