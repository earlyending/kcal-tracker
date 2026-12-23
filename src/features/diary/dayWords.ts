import {
  addDays,
  formatLongDate,
  formatShortDate,
  localDateString,
  parseLocalDate,
} from '../../lib/date';
import { dayOf } from '../../lib/day';
import type { LogEntry, Meal } from '../../lib/db/types';
import { formatGrouped } from '../../lib/format';
import type { Totals } from '../../lib/nutrition/entries';
import {
  proteinStatus,
  proteinText,
  shareStatus,
  shareText,
  type MealPortion,
} from '../../lib/nutrition/portion';

export type DayHead = {
  title: string;
  /** In second colour after the title */
  date: string;
  /** The same for a 320 px screen */
  dateNarrow: string;
};

/** «Сегодня 23 декабря», «Вчера вт, 22 декабря», «16 декабря ср»: other days say their weekday. */
export function dayHead(date: string, today: string): DayHead {
  const day = formatLongDate(date, today);
  if (date === today) return { title: 'Сегодня', date: day, dateNarrow: day };
  const p = parseLocalDate(date);
  if (!p) return { title: date, date: '', dateNarrow: '' };
  const weekday = new Date(p.y, p.m - 1, p.d).toLocaleDateString('ru-RU', { weekday: 'short' });
  const near =
    date === addDays(today, -1) ? 'Вчера' : date === addDays(today, 1) ? 'Завтра' : undefined;
  if (near) {
    return {
      title: near,
      date: `${weekday}, ${day}`,
      dateNarrow: `${weekday}, ${formatShortDate(date, today)}`,
    };
  }
  const otherYear = p.y !== parseLocalDate(today)?.y;
  return {
    title: otherYear ? formatShortDate(date, today) : day,
    date: weekday,
    dateNarrow: weekday,
  };
}

export type MacroWords = {
  text: string;
  /** met: the norm is reached, more is fine; over: red */
  state: 'left' | 'met' | 'over';
};

/** Fat and carbs a little past the norm are fine. */
const FINE_OVER = 0.05;

/**
 * Protein, fat, carbs in words: «ещё 42 г», «норма есть, +4 г», «на 19 г больше».
 * `incomplete`: some entries have no data, so what is left may only be less: «ещё до 42 г».
 */
export function macroWords(
  key: 'protein' | 'fat' | 'carbs',
  {
    eaten: exact,
    target: norm,
    incomplete,
  }: { eaten: number; target: number; incomplete: boolean },
): MacroWords {
  const eaten = Math.round(exact);
  const target = Math.round(norm);
  const grams = (v: number) => `${formatGrouped(v)}\u00a0г`;
  const left = target - eaten;
  if (left > 0) return { text: `ещё ${incomplete ? 'до ' : ''}${grams(left)}`, state: 'left' };
  if (target === 0 && eaten === 0) return { text: `норма ${grams(0)}`, state: 'left' };
  if (key === 'protein' || -left <= target * FINE_OVER) {
    return { text: `норма есть${left ? `, +${grams(-left)}` : ''}`, state: 'met' };
  }
  return { text: `на ${grams(-left)} больше`, state: 'over' };
}

/** «55 %» of the norm. Never 100 % while something is left or is already too much; nothing to say about 0. */
export function eatenShare(eaten: number, target: number): string | undefined {
  if (!(eaten > 0) || !(target > 0)) return undefined;
  const exact = (eaten / target) * 100;
  const left = Math.round(target) - Math.round(eaten);
  const share = left > 0 ? Math.max(1, Math.floor(exact)) : left < 0 ? Math.ceil(exact) : 100;
  return `${formatGrouped(share)}\u00a0%`;
}

/** Whole grams in the lists, one decimal only below 1 g; the exact number is in the entry. */
export const wholeGrams = (v: number | undefined) =>
  v === undefined ? '—' : formatGrouped(v, v > 0 && v < 1 ? 1 : 0);

/** «Записано в 08:20»; food written on another day says which: «Записано 23 дек в 08:20». */
export function writtenAt(createdAt: number, date: string, today: string): string {
  const at = new Date(createdAt);
  const day = localDateString(at);
  const itsDay = day === date || dayOf(at) === date; // at 2 in the morning the day before is meant
  const time = at.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  return `Записано ${itsDay ? '' : `${formatShortDate(day, today)} `}в ${time}`;
}

/** The quiet line in the menu of a meal: when it was written, its protein, fat and carbs far above an even share (§15). */
export function mealLine(
  {
    meal,
    entries,
    totals,
    portion,
    dayDone,
  }: {
    meal: Meal;
    entries: readonly LogEntry[];
    totals: Totals;
    portion: MealPortion | undefined;
    /** The protein norm of the day is already reached */
    dayDone: boolean;
  },
  date: string,
  today: string,
): string {
  const of = (key: 'protein' | 'fat' | 'carbs') => ({
    grams: totals.values[key],
    missing: totals.missing[key],
    meal,
  });
  const protein = proteinStatus(portion, { ...of('protein'), count: entries.length, dayDone });
  const shares = [
    shareStatus(portion, 'fat', of('fat')),
    shareStatus(portion, 'carbs', of('carbs')),
  ];
  const first = entries[0];
  return [
    first && writtenAt(first.createdAt, date, today),
    protein && proteinText(protein),
    ...shares.map((s) => s && shareText(s)),
  ]
    .filter(Boolean)
    .join('. ')
    .replace(/(\d) г/g, '$1\u00a0г');
}
