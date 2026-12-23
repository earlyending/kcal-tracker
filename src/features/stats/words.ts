import { formatLongDate, formatShortDate, parseLocalDate } from '../../lib/date';
import type { DayStat } from '../../lib/nutrition/stats';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export const dayNumber = (date: string) => Number(date.slice(8));

/** «Пн» */
export function weekday(date: string): string {
  const p = parseLocalDate(date);
  return p ? (WEEKDAYS[(new Date(p.y, p.m - 1, p.d).getDay() + 6) % 7] ?? '') : '';
}

/** «14–20 дек», over the border of a month «30 ноя – 6 дек»; the year only if it is another one. */
export function spanTitle(from: string, to: string, today: string): string {
  const end = formatShortDate(to, today);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${dayNumber(from)}–${end}`;
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${formatShortDate(from, sameYear ? undefined : today)} – ${end}`;
}

/** «декабрь», in another year «декабрь 2025» */
export function monthTitle(date: string, today: string): string {
  const p = parseLocalDate(date);
  if (!p) return '';
  const name = new Date(p.y, p.m - 1, 1).toLocaleDateString('ru-RU', { month: 'long' });
  return p.y === parseLocalDate(today)?.y ? name : `${name} ${p.y}`;
}

/** Today is written but not over: too little is no news yet. */
export const goesOn = (d: DayStat, today: string) => d.date === today && d.status === 'under';

/** Only a day that is not as usual has a word. */
export function dayWord(d: DayStat, today: string): '' | 'перебор' | 'недобор' | 'ещё идёт' {
  if (goesOn(d, today)) return 'ещё идёт';
  return d.status === 'over' ? 'перебор' : d.status === 'under' ? 'недобор' : '';
}

/** The same day in full, for screen readers. */
export function dayLabel(d: DayStat, today: string, kcal: string): string {
  const name = `${weekday(d.date)}, ${formatLongDate(d.date, today)}`;
  if (d.future) return `${name}: ещё не наступил`;
  if (d.kcal === undefined) return `${name}: нет записей`;
  return `${name}: ${kcal} ккал, ${dayWord(d, today) || 'в норме'}`;
}
