// Dates are always the device's LOCAL calendar date. Never use toISOString() for a day: it is UTC.

const pad = (n: number) => String(n).padStart(2, '0');

/** Local 'YYYY-MM-DD' for the given moment (default: now). */
export function localDateString(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parses strict 'YYYY-MM-DD' into parts; returns undefined for invalid dates like 2025-02-30. */
export function parseLocalDate(value: string): { y: number; m: number; d: number } | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const check = new Date(y, m - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== m - 1 || check.getDate() !== d) {
    return undefined;
  }
  return { y, m, d };
}
