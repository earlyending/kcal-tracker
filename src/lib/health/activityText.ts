import { addDays, daysBetween, localDateString, parseLocalDate } from '../date';
import { readNumberText } from '../numberText';

/**
 * Text that the «Tracker Activity» shortcut copies from Apple Health:
 * one line per day, «YYYY-MM-DD;640,5» (Active Energy, kcal). See docs/NUTRITION_MATH.md §13.
 * Robust on purpose: Russian or English number formats, «ккал»/«kcal»/«кДж»/«kJ» units,
 * «DD.MM.YYYY» dates, and ungrouped samples (several lines per day are summed).
 */

/** Name of the shortcut the app runs (Latin on purpose: safe in a URL on every iOS language). */
export const SHORTCUT_NAME = 'Tracker Activity';

/** How many calendar days the shortcut sends: today and the 6 days before it. */
export const ACTIVITY_DAYS = 7;

/** A day of Active Energy above this is treated as a reading error. */
export const MAX_ACTIVE_KCAL = 10000;

const KJ_PER_KCAL = 4.184;

export type ActivityDay = { date: string; activeKcal: number };

export type ActivityParseResult =
  { kind: 'ok'; days: ActivityDay[]; skipped: number } | { kind: 'error'; message: string };

export function shortcutRunUrl(name: string = SHORTCUT_NAME): string {
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name)}`;
}

function findDate(line: string): { date: string; rest: string } | undefined {
  const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(line);
  const ru = iso ? undefined : /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(line);
  const m = iso ?? ru;
  if (!m) return undefined;
  const [y, mo, d] = iso ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const date = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (!parseLocalDate(date)) return undefined;
  return { date, rest: line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length) };
}

/** First number after the date (a time «08:30» is skipped): «1 234,5», «1.234,5», «640,52». */
function findNumber(text: string): number | undefined {
  const noTime = text.replace(/\d{1,2}:\d{2}(?::\d{2})?/g, ' ');
  const m = /-?\d[\d\s\u00a0\u202f]*(?:[.,]\d+)*/.exec(noTime);
  if (!m) return undefined;
  const r = readNumberText(m[0]);
  if (r.ok) return r.value;
  // «1,234»: a Russian iPhone writes the comma before decimals
  return r.reason === 'ambiguous' ? Number(m[0].replace(',', '.')) : undefined;
}

export function parseActivityText(
  text: string,
  today: string = localDateString(),
): ActivityParseResult {
  const lines = text
    .split(/\r?\n|\r/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { kind: 'error', message: 'Буфер обмена пуст. Сначала запустите команду.' };
  }
  const oldest = addDays(today, -(ACTIVITY_DAYS - 1));
  const sums = new Map<string, number>();
  let skipped = 0;
  for (const line of lines) {
    const found = findDate(line);
    if (!found) {
      skipped++;
      continue;
    }
    // the shortcut's «last 7 days» starts mid-day 7 days ago: that partial day and the future are ignored
    if (daysBetween(oldest, found.date) < 0 || daysBetween(found.date, today) < 0) {
      skipped++;
      continue;
    }
    const value = findNumber(found.rest);
    if (value === undefined || value < 0) {
      skipped++;
      continue;
    }
    const kcal = /кдж|kj/i.test(found.rest) ? value / KJ_PER_KCAL : value;
    sums.set(found.date, (sums.get(found.date) ?? 0) + kcal);
  }
  const days = [...sums.entries()]
    .filter(([, kcal]) => kcal <= MAX_ACTIVE_KCAL)
    .map(([date, kcal]) => ({ date, activeKcal: Math.round(kcal) }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  skipped += sums.size - days.length;
  if (days.length === 0) {
    return {
      kind: 'error',
      message:
        'В скопированном тексте нет данных об активности за последние 7 дней. Проверьте команду: строки должны выглядеть как «2026-12-18;640».',
    };
  }
  return { kind: 'ok', days, skipped };
}
