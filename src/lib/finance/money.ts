// Russian formatting of money and names of operation types.
import { USD_STABLE, type ViewCurrency } from './convert';
import type { FinAccountKind, FinKind } from './types';

const SYMBOL: Record<string, string> = { RUB: '₽', USD: '$', THB: '฿', EUR: '€' };

/** Ordinary money (not coins): shown with at most 2 decimals. */
const FIAT = new Set(['RUB', 'USD', 'THB', 'EUR', 'KZT', 'UAH', 'BYN', 'CNY', 'GBP', 'JPY']);

function group(value: number, maxFractionDigits: number): string {
  const s = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: maxFractionDigits }).format(
    value,
  );
  return s === '-0' ? '0' : s;
}

/** Sum in the chosen view currency: «12 345 ₽», «1 234 $», «12,5 $» (cents only under 100 $). */
export function formatMoney(value: number, currency: ViewCurrency): string {
  const digits = currency === 'USD' && Math.abs(value) < 100 ? 2 : 0;
  return `${group(value, digits)} ${SYMBOL[currency]}`;
}

/** Digits worth showing: cents for money and dollar coins, more for small parts of a coin. */
function digitsOf(amount: number, currency: string): number {
  if (FIAT.has(currency)) return 2;
  const size = Math.abs(amount);
  if (USD_STABLE.has(currency) && size >= 0.01) return 2;
  return size >= 1 ? 4 : 8;
}

/** Amount in its own currency: «-1 500,5 ₽», «0,00123 BTC», «250 USDT», «3 002,91 USDT». */
export function formatAmount(amount: number, currency: string): string {
  return `${group(amount, digitsOf(amount, currency))} ${SYMBOL[currency] ?? currency}`;
}

/** The same with an explicit plus for money that came in. */
export function formatSignedAmount(amount: number, currency: string): string {
  return amount > 0 ? `+${formatAmount(amount, currency)}` : formatAmount(amount, currency);
}

const plural = (n: number, one: string, few: string, many: string) => {
  const [d, h] = [n % 10, n % 100];
  if (d === 1 && h !== 11) return one;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
};

/** «меньше месяца», «5,3 месяца», «2 года 4 мес», «больше 50 лет». Rounded down: a promise. */
export function formatLifetime(months: number): string {
  if (months >= 600) return 'больше 50 лет';
  const whole = Math.floor(months + 1e-6);
  if (whole < 1) return months > 0 ? 'меньше месяца' : 'нисколько';
  const tenths = Math.floor(months * 10 + 1e-6) / 10;
  if (whole < 12 && tenths !== whole) return `${group(tenths, 1)} месяца`;
  const [y, m] = [Math.floor(whole / 12), whole % 12];
  if (y === 0) return `${m} ${plural(m, 'месяц', 'месяца', 'месяцев')}`;
  return `${y} ${plural(y, 'год', 'года', 'лет')}${m > 0 ? ` ${m} мес` : ''}`;
}

export const KIND_LABEL: Record<FinKind, string> = {
  expense: 'Трата',
  income: 'Доход',
  transfer: 'Свой перевод',
  exchange: 'Обмен',
  fee: 'Комиссия',
  refund: 'Возврат',
  ignore: 'Не учитывается',
};

export const ACCOUNT_KIND_LABEL: Record<FinAccountKind, string> = {
  bank: 'Счёт',
  card: 'Карта',
  credit: 'Кредитка',
  savings: 'Копилка',
  wallet: 'Кошелёк',
  exchange: 'Биржа',
  cash: 'Наличные',
  debt: 'Долг вам',
  other: 'Другое',
};
