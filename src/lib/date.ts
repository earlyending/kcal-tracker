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

/** Adds whole days to a local 'YYYY-MM-DD' date (DST-safe: works on calendar parts). */
export function addDays(date: string, days: number): string {
  const p = parseLocalDate(date);
  if (!p) throw new Error(`Invalid date: ${date}`);
  return localDateString(new Date(p.y, p.m - 1, p.d + days));
}

const WEEKDAYS = [
  'воскресенье',
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
];
const MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

/** «Сегодня», «Вчера», «Завтра» or «среда, 16 декабря» (+ year if not the current one). */
export function formatDayTitle(date: string, today: string): string {
  if (date === today) return 'Сегодня';
  if (date === addDays(today, -1)) return 'Вчера';
  if (date === addDays(today, 1)) return 'Завтра';
  const p = parseLocalDate(date);
  if (!p) return date;
  const weekday = WEEKDAYS[new Date(p.y, p.m - 1, p.d).getDay()] ?? '';
  const year = p.y === parseLocalDate(today)?.y ? '' : ` ${p.y}`;
  return `${weekday}, ${p.d} ${MONTHS_GEN[p.m - 1] ?? ''}${year}`;
}

/** Whole calendar days from a to b (b − a), DST-safe. */
export function daysBetween(a: string, b: string): number {
  const pa = parseLocalDate(a);
  const pb = parseLocalDate(b);
  if (!pa || !pb) throw new Error(`Invalid date: ${a} / ${b}`);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86_400_000);
}

const MONTHS_SHORT = [
  'янв',
  'фев',
  'мар',
  'апр',
  'мая',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
];

/** «17 дек» — for chart axes and compact lists. With `today`: + year when it is another one. */
export function formatShortDate(date: string, today?: string): string {
  const p = parseLocalDate(date);
  if (!p) return date;
  const year = today === undefined || p.y === parseLocalDate(today)?.y ? '' : ` ${p.y}`;
  return `${p.d} ${MONTHS_SHORT[p.m - 1] ?? ''}${year}`;
}

/** «15 марта» (+ year when it is not the year of `today`). */
export function formatLongDate(date: string, today: string): string {
  const p = parseLocalDate(date);
  if (!p) return date;
  const year = p.y === parseLocalDate(today)?.y ? '' : ` ${p.y}`;
  return `${p.d} ${MONTHS_GEN[p.m - 1] ?? ''}${year}`;
}
