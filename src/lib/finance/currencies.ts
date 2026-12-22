// Ordinary money (not coins), by its rough price against the dollar.

/**
 * Prices of currencies weaker than the dollar must be below 1 $. «1 $ = 82 ₽» written as
 * {currency: RUB, usd: 82} is turned around (FINANCE_MATH §3).
 */
export const WEAK_FIAT = new Set(
  (
    'RUB THB KZT UAH BYN JPY CNY INR VND IDR KRW TRY AMD UZS KGS GEL AED MYR PHP TWD HKD LKR RSD ' +
    'EGP LAK KHR MMK CZK HUF PLN SEK NOK DKK ILS ZAR MXN BRL'
  ).split(' '),
);
/** Currencies close to the dollar: «EUR 95» is certainly roubles, not dollars. */
export const STRONG_FIAT = new Set(['EUR', 'GBP', 'CHF', 'AUD', 'CAD', 'SGD', 'NZD']);

export const isFiat = (code: string) =>
  code === 'USD' || WEAK_FIAT.has(code) || STRONG_FIAT.has(code);
