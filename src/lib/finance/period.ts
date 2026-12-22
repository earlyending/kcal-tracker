// Period of the «Деньги» screens: a month, a year or all time (FINANCE_MATH §4).

import { addDays } from '../date';

export type Period =
  { kind: 'month'; year: number; month: number } | { kind: 'year'; year: number } | { kind: 'all' };

export type PeriodKind = Period['kind'];

const MONTHS = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

/** «в ноябре» — for «чем в ноябре». */
const MONTHS_IN = [
  'январе',
  'феврале',
  'марте',
  'апреле',
  'мае',
  'июне',
  'июле',
  'августе',
  'сентябре',
  'октябре',
  'ноябре',
  'декабре',
];

const pad = (n: number) => String(n).padStart(2, '0');

/** The period of the given kind that contains `date` ('YYYY-MM-DD'). */
export function periodOf(kind: PeriodKind, date: string): Period {
  const [y, m] = date.split('-').map(Number) as [number, number];
  if (kind === 'month') return { kind, year: y, month: m };
  if (kind === 'year') return { kind, year: y };
  return { kind: 'all' };
}

/** First and last day, both included. All time has no limits. */
export function periodRange(p: Period): { from?: string; to?: string } {
  if (p.kind === 'all') return {};
  if (p.kind === 'year') return { from: `${p.year}-01-01`, to: `${p.year}-12-31` };
  const last = new Date(p.year, p.month, 0).getDate();
  return { from: `${p.year}-${pad(p.month)}-01`, to: `${p.year}-${pad(p.month)}-${pad(last)}` };
}

export function shiftPeriod(p: Period, delta: number): Period {
  if (p.kind === 'all') return p;
  if (p.kind === 'year') return { kind: 'year', year: p.year + delta };
  const index = p.year * 12 + (p.month - 1) + delta;
  return { kind: 'month', year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** true when the saved operations reach back to the start of the range (a few days are forgiven) */
export function coversStart(from: string, oldest: string | undefined): boolean {
  return oldest !== undefined && oldest <= addDays(from, 3);
}

/**
 * What to compare the period with (FINANCE_MATH §4): the previous period, but while the data of
 * this one ends early (`newest` operation), only its same days — 12 days against 12 days.
 */
export function previousRange(
  p: Period,
  newest?: string,
): { from: string; to: string; sameDays: boolean } | undefined {
  const { to: end } = periodRange(p);
  const { from, to } = periodRange(shiftPeriod(p, -1));
  if (!from || !to || !end) return undefined;
  if (!newest || !inPeriod(p, newest) || newest >= end) return { from, to, sameDays: false };
  // 31 March → 28 February; 29 February → 28 February of the year before
  const sameDay = p.kind === 'year' ? newest.slice(5) : `${from.slice(5, 7)}-${newest.slice(8)}`;
  const lastOfMonth = new Date(Number(from.slice(0, 4)), Number(sameDay.slice(0, 2)), 0).getDate();
  const day = Math.min(Number(sameDay.slice(3)), lastOfMonth);
  const limit = `${from.slice(0, 4)}-${sameDay.slice(0, 2)}-${pad(day)}`;
  return { from, to: limit, sameDays: limit < to };
}

/** «Декабрь 2026», «2026 год», «Всё время». */
export function periodTitle(p: Period): string {
  if (p.kind === 'all') return 'Всё время';
  if (p.kind === 'year') return `${p.year} год`;
  return `${MONTHS[p.month - 1] ?? ''} ${p.year}`;
}

/** «в ноябре», «в ноябре 2025» (other year than `p`'s neighbour), «в 2025 году». */
export function periodInWords(p: Period, relativeTo?: Period): string {
  if (p.kind === 'all') return 'за всё время';
  if (p.kind === 'year') return `в ${p.year} году`;
  const sameYear = relativeTo?.kind === 'month' && relativeTo.year === p.year;
  return `в ${MONTHS_IN[p.month - 1] ?? ''}${sameYear ? '' : ` ${p.year}`}`;
}

/** URL form: «2026-12», «2026», «all». */
export function periodParam(p: Period): string {
  if (p.kind === 'all') return 'all';
  if (p.kind === 'year') return String(p.year);
  return `${p.year}-${pad(p.month)}`;
}

/** Reads the URL form back; anything else → undefined. */
export function parsePeriodParam(value: string | null | undefined): Period | undefined {
  if (!value) return undefined;
  if (value === 'all') return { kind: 'all' };
  const month = /^(\d{4})-(\d{2})$/.exec(value);
  if (month) {
    const m = Number(month[2]);
    return m >= 1 && m <= 12 ? { kind: 'month', year: Number(month[1]), month: m } : undefined;
  }
  const year = /^(\d{4})$/.exec(value);
  return year ? { kind: 'year', year: Number(year[1]) } : undefined;
}

/** true when `date` is inside the period. */
export function inPeriod(p: Period, date: string): boolean {
  const { from, to } = periodRange(p);
  return (!from || date >= from) && (!to || date <= to);
}
