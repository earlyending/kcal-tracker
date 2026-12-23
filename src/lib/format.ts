/** Russian number format: comma decimal separator, no thousands grouping, trailing zeros trimmed. */
export function formatNum(value: number, maxFractionDigits = 1): string {
  const factor = 10 ** maxFractionDigits;
  const rounded = Math.round(value * factor) / factor;
  // Avoid "-0"
  const clean = Object.is(rounded, -0) ? 0 : rounded;
  return String(clean).replace('.', ',');
}

const grouped = {
  0: new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }),
  1: new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }),
};

/** Numbers of the new screens: thousands stand apart, «2 150» (no-break space). */
export function formatGrouped(value: number, maxFractionDigits: 0 | 1 = 0): string {
  const text = grouped[maxFractionDigits].format(value);
  return text === '-0' ? '0' : text;
}

/** Parses user input like "80,5" or " 80.5 ". Empty / invalid → undefined (never 0). */
export function parseDecimal(input: string): number | undefined {
  const text = input.trim().replace(',', '.');
  if (text === '' || !/^-?\d*\.?\d+$|^-?\d+\.$/.test(text)) return undefined;
  const n = Number(text);
  return Number.isFinite(n) ? n : undefined;
}
