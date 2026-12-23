// Words of the money screens. Only formatting: the sums come from src/lib/finance.
import { daysInMonth } from '../../lib/finance/review';
import { addDays, formatLongDate, formatShortDate, parseLocalDate } from '../../lib/date';
import type { FinBalance } from '../../lib/finance/types';
import type { ViewCurrency } from '../../lib/finance/convert';
import { formatAmount, formatMoney } from '../../lib/finance/money';
import { periodInWords, periodTitle, shiftPeriod, type Period } from '../../lib/finance/period';
import { plural } from '../../lib/plural';

/** Keeps «1 490 ₽» and «22 дек» on one line. */
export const glue = (s: string) => s.replace(/ /g, '\u00a0');

/** A sum for the screens: never breaks, a real minus. */
export const moneyText = (value: number, currency: ViewCurrency) =>
  glue(formatMoney(value, currency)).replace('-', '−');
export const amountText = (amount: number, asset: string) =>
  glue(formatAmount(amount, asset)).replace('-', '−');

export const shortDate = (date: string, today?: string) => glue(formatShortDate(date, today));

const MONTHS_OF =
  'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
export const MONTHS_SHORT = 'янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ');
const monthIndex = (date: string) => Number(date.slice(5, 7)) - 1;
/** «декабря» */
export const monthOf = (date: string) => MONTHS_OF[monthIndex(date)] ?? '';
/** «дек» */
export const monthShort = (date: string) => MONTHS_SHORT[monthIndex(date)] ?? '';

/** «Декабрь», «Декабрь 2025», «2026 год»: the year only if it is not this one. */
export function periodName(p: Period, today: string): string {
  const title = periodTitle(p);
  return p.kind === 'month' ? title.replace(` ${today.slice(0, 4)}`, '') : title;
}

export const operations = (n: number) => `${n} ${plural(n, 'операция', 'операции', 'операций')}`;
export const daysText = (n: number) => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
export const monthsText = (n: number) => `${n} ${plural(n, 'месяц', 'месяца', 'месяцев')}`;
export const timesText = (n: number) => `${n} ${plural(n, 'раз', 'раза', 'раз')}`;

/** The previous period in a comparison names its days: «к 22 ноября»; a finished one: «в ноябре». */
export function comparedWith(
  period: Period,
  previous: { to: string; sameDays: boolean },
  today: string,
): string {
  if (!previous.sameDays) return periodInWords(shiftPeriod(period, -1), period);
  return `к ${period.kind === 'year' ? formatShortDate(previous.to, today) : formatLongDate(previous.to, previous.to)}`;
}

/** «на 8 % меньше, чем к 22 ноября» */
export const changeText = (percent: number, than: string) =>
  `на ${Math.round(Math.abs(percent))}\u00a0% ${percent < 0 ? 'меньше' : 'больше'}, чем ${glue(than)}`;

/** Monday of the week of a date. */
export function mondayOf(date: string): string {
  const p = parseLocalDate(date);
  if (!p) return date;
  return addDays(date, -((new Date(p.y, p.m - 1, p.d).getDay() + 6) % 7));
}

/** «21–27 дек», «28 дек – 3 янв» */
export function weekText(from: string, to: string, today: string): string {
  const [a, b] = [formatShortDate(from, today), formatShortDate(to, today)];
  if (from.slice(0, 7) !== to.slice(0, 7)) return glue(`${a} – ${b}`);
  return glue(`${Number(from.slice(8))}\u2060–\u2060${b}`);
}

/** «1–22 декабря», a whole month: «за декабрь» */
export function reviewDays(month: string, day: number, full: boolean, today: string): string {
  const year = month.slice(0, 4) === today.slice(0, 4) ? '' : ` ${month.slice(0, 4)}`;
  if (full || day >= daysInMonth(month)) {
    const name = periodTitle({
      kind: 'month',
      year: Number(month.slice(0, 4)),
      month: Number(month.slice(5, 7)),
    });
    return `за ${(name.split(' ')[0] ?? '').toLowerCase()}${year}`;
  }
  return day > 1 ? `1\u2060–\u2060${day} ${monthOf(month)}${year}` : `1 ${monthOf(month)}${year}`;
}

/** Sums that are only roughly right: 1 137 → 1 100, 842 → 840; small ones stay as they are. */
export function about(value: number): number {
  const step = 10 ** Math.max(0, Math.min(2, Math.floor(Math.log10(Math.max(1, value))) - 1));
  return Math.round(value / step) * step;
}

const grouped = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
/** The number in a field: «110 000» */
export const fieldText = (value: number) => grouped.format(value);

const COINS_SHOWN = 3;

/** «3 200 USDT и 0,42 ETH», the biggest first */
export function holdsText(list: readonly FinBalance[]): string {
  const amounts = list.map((b) => amountText(b.amount, b.asset));
  if (amounts.length <= 1) return amounts[0] ?? '';
  if (amounts.length > COINS_SHOWN) {
    return `${amounts.slice(0, COINS_SHOWN - 1).join(', ')} и ещё ${amounts.length - COINS_SHOWN + 1}`;
  }
  return `${amounts.slice(0, -1).join(', ')} и ${amounts.at(-1)}`;
}

/** Where a cell of the large row leads to. */
export const categoryId = (category: string) => `cat-${category.replace(/\s+/g, '-')}`;
