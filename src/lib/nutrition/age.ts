import { parseLocalDate } from '../date';

/** Full years between birthDate and today (both local 'YYYY-MM-DD'). undefined if invalid or in the future. */
export function ageInYears(birthDate: string, today: string): number | undefined {
  const b = parseLocalDate(birthDate);
  const t = parseLocalDate(today);
  if (!b || !t) return undefined;
  let age = t.y - b.y;
  if (t.m < b.m || (t.m === b.m && t.d < b.d)) age -= 1;
  return age >= 0 ? age : undefined;
}
