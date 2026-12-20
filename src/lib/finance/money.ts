// Russian formatting of money and names of operation types.
import type { ViewCurrency } from './convert';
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

/** Amount in its own currency: «-1 500,5 ₽», «0,00123 BTC», «250 USDT». */
export function formatAmount(amount: number, currency: string): string {
  const digits = FIAT.has(currency) ? 2 : 8;
  return `${group(amount, digits)} ${SYMBOL[currency] ?? currency}`;
}

/** The same with an explicit plus for money that came in. */
export function formatSignedAmount(amount: number, currency: string): string {
  return amount > 0 ? `+${formatAmount(amount, currency)}` : formatAmount(amount, currency);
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
