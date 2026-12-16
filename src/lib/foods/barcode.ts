// Barcode checks: GTIN check digit (EAN-8, UPC-A, EAN-13, GTIN-14) and UPC-E → UPC-A expansion.

/** GTIN mod-10 check: weights 3,1,3,1… from the right, the last digit is the check digit. */
export function hasValidCheckDigit(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = [...code].map(Number);
  const check = digits.pop() as number;
  let sum = 0;
  digits.reverse().forEach((d, i) => {
    sum += d * (i % 2 === 0 ? 3 : 1);
  });
  return (10 - (sum % 10)) % 10 === check;
}

/**
 * UPC-E (8 digits: number system 0/1, 6 data digits, check digit) → UPC-A (12 digits).
 * Returns undefined for anything that is not a UPC-E code.
 */
export function expandUpcE(code: string): string | undefined {
  if (!/^[01]\d{7}$/.test(code)) return undefined;
  const ns = code[0] as string;
  const d = code.slice(1, 7);
  const check = code[7] as string;
  const last = d[5] as string;
  let body: string;
  if (last <= '2') body = `${d.slice(0, 2)}${last}0000${d.slice(2, 5)}`;
  else if (last === '3') body = `${d.slice(0, 3)}00000${d.slice(3, 5)}`;
  else if (last === '4') body = `${d.slice(0, 4)}00000${d[4]}`;
  else body = `${d.slice(0, 5)}0000${last}`;
  return `${ns}${body}${check}`;
}

/**
 * Normalises what the scanner or the user gave: digits only; UPC-E is expanded.
 * Returns the code to look up, or undefined if it is not a valid product barcode.
 */
export function normalizeBarcode(input: string, format?: string): string | undefined {
  const code = input.replace(/\D/g, '');
  // ZXing may report UPC-E already expanded (12 or 13 digits) or as the short 6/8-digit form
  if (format === 'upc_e' && code.length <= 8) {
    const full = expandUpcE(code.length === 6 ? `0${code}` : code);
    return full && hasValidCheckDigit(full) ? full : undefined;
  }
  return hasValidCheckDigit(code) ? code : undefined;
}

/** The same product can be stored as UPC-A (12) or as EAN-13 with a leading 0. */
export function barcodeVariants(code: string): string[] {
  const variants = new Set([code]);
  if (code.length === 12) variants.add(`0${code}`);
  if (code.length === 13 && code.startsWith('0')) variants.add(code.slice(1));
  return [...variants];
}
