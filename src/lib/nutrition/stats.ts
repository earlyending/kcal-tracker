// NUTRITION_MATH.md §12 — nutrition statistics for a period.
import { addDays, parseLocalDate } from '../date';
import type { LogEntry } from '../db/types';
import { sumEntries, type Totals } from './entries';

export const UNDER_SHARE = 0.9;
export const OVER_SHARE = 1.05;
export const KCAL_PER_KG = 7700;

export type DayStatus = 'none' | 'under' | 'ok' | 'over';

export function dayStatus(kcal: number | undefined, target: number): DayStatus {
  if (kcal === undefined || !(target > 0)) return 'none';
  const share = kcal / target;
  if (share < UNDER_SHARE) return 'under';
  if (share > OVER_SHARE) return 'over';
  return 'ok';
}

/** Totals per date for the dates that have entries. */
export function totalsByDate(entries: LogEntry[]): Map<string, Totals> {
  const groups = new Map<string, LogEntry[]>();
  for (const e of entries) groups.set(e.date, [...(groups.get(e.date) ?? []), e]);
  const out = new Map<string, Totals>();
  for (const [date, list] of groups) {
    out.set(date, sumEntries(list.map((e) => ({ per100g: e.snapshot.per100g, grams: e.grams }))));
  }
  return out;
}

export type DayStat = { date: string; kcal?: number; status: DayStatus; future: boolean };

export type PeriodStats = {
  days: DayStat[];
  filledDays: number;
  /** Elapsed days of the period (up to today) */
  elapsedDays: number;
  avg?: { kcal: number; protein: number; fat: number; carbs: number };
  counts: Record<DayStatus, number>;
  balanceKcal: number;
  balanceKg: number;
};

/**
 * `targetKcal`: one target for every day, or a target per date (§13: days with Apple Watch
 * activity have their own norm).
 */
export function periodStats(
  dates: string[],
  totals: Map<string, Totals>,
  targetKcal: number | ((date: string) => number),
  today: string,
): PeriodStats {
  const targetOf = typeof targetKcal === 'function' ? targetKcal : () => targetKcal;
  const counts: Record<DayStatus, number> = { none: 0, under: 0, ok: 0, over: 0 };
  const sum = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  let filled = 0;
  let elapsed = 0;
  let balance = 0;
  const days = dates.map((date): DayStat => {
    const future = date > today;
    if (!future) elapsed++;
    const t = future ? undefined : totals.get(date);
    if (!t) {
      if (!future) counts.none++;
      return { date, status: 'none', future };
    }
    filled++;
    const kcal = t.values.kcal;
    sum.kcal += kcal;
    sum.protein += t.values.protein;
    sum.fat += t.values.fat;
    sum.carbs += t.values.carbs;
    const target = targetOf(date);
    balance += kcal - target;
    const status = dayStatus(kcal, target);
    counts[status]++;
    return { date, kcal, status, future };
  });
  return {
    days,
    filledDays: filled,
    elapsedDays: elapsed,
    ...(filled > 0
      ? {
          avg: {
            kcal: sum.kcal / filled,
            protein: sum.protein / filled,
            fat: sum.fat / filled,
            carbs: sum.carbs / filled,
          },
        }
      : {}),
    counts,
    balanceKcal: balance,
    balanceKg: balance / KCAL_PER_KG,
  };
}

/** The last `count` days up to today, but not before the first day with a record: earlier ones are no gaps. */
export function recentDates(first: string | undefined, today: string, count: number): string[] {
  if (first === undefined || first > today) return [];
  const dates: string[] = [];
  for (let d = today; dates.length < count && d >= first; d = addDays(d, -1)) dates.push(d);
  return dates.reverse();
}

/** Monday of the week that contains `date`. */
export function weekStart(date: string): string {
  const p = parseLocalDate(date);
  if (!p) throw new Error(`Invalid date: ${date}`);
  const dow = new Date(p.y, p.m - 1, p.d).getDay(); // 0 = Sunday
  return addDays(date, -((dow + 6) % 7));
}

export function weekDates(date: string): string[] {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function monthDates(date: string): string[] {
  const p = parseLocalDate(date);
  if (!p) throw new Error(`Invalid date: ${date}`);
  const days = new Date(p.y, p.m, 0).getDate();
  const first = `${p.y}-${String(p.m).padStart(2, '0')}-01`;
  return Array.from({ length: days }, (_, i) => addDays(first, i));
}

/** Same day-of-month in another month, clamped (31 Jan + 1 month → 28/29 Feb). */
export function shiftMonth(date: string, months: number): string {
  const p = parseLocalDate(date);
  if (!p) throw new Error(`Invalid date: ${date}`);
  const target = new Date(p.y, p.m - 1 + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const d = Math.min(p.d, last);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
