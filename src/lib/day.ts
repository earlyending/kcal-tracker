import { addDays, localDateString } from './date';

// The day of the diary does not end at midnight: what is eaten at 3 in the morning before going to bed
// belongs to the evening before. Money keeps the calendar day, as the bank does.

/** Until this hour it is still yesterday */
export const DAY_END_DEFAULT = 6;
export const DAY_ENDS = [0, 2, 3, 4, 5, 6, 7, 8] as const;

let dayEnd: number = DAY_END_DEFAULT;
const listeners = new Set<() => void>();

/** The hour from the profile; anything strange or absent is the usual one. */
export function readDayEnd(value: unknown): number {
  return DAY_ENDS.find((h) => h === value) ?? DAY_END_DEFAULT;
}

export function setDayEnd(value: unknown): void {
  const next = readDayEnd(value);
  if (next === dayEnd) return;
  dayEnd = next;
  for (const tell of listeners) tell();
}

export function onDayEnd(tell: () => void): () => void {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}

/** The day of the diary at this moment: at 4:30 on the 24th it is the 23rd. */
export function dayOf(at: Date, end = dayEnd): string {
  const date = localDateString(at);
  return at.getHours() < end ? addDays(date, -1) : date;
}

export const currentDay = (): string => dayOf(new Date());

/** «в полночь», «в 6:00» */
export const dayEndText = (hour: number): string => (hour === 0 ? 'в полночь' : `в ${hour}:00`);
