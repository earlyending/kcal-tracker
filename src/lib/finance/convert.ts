// Converting amounts to roubles and dollars (docs/FINANCE_MATH.md §3).
import type { FinRate } from './types';

export type ViewCurrency = 'RUB' | 'USD';

/** Coins pegged to the dollar: counted as exactly 1 $ (FINANCE_MATH §3). */
export const USD_STABLE = new Set(['USD', 'USDT', 'USDC', 'DAI', 'FDUSD', 'PYUSD', 'TUSD', 'USDE']);

export type RateBook = {
  /** Price of one unit in dollars on `date` (the latest known rate on or before it, else the earliest after). */
  usdPer(currency: string, date: string): number | undefined;
  /** Latest known rate and its date */
  latest(currency: string): { usd: number; date: string } | undefined;
};

type Point = { date: string; usd: number };

export function makeRateBook(rates: Pick<FinRate, 'currency' | 'date' | 'usd'>[]): RateBook {
  const byCurrency = new Map<string, Point[]>();
  for (const r of rates) {
    if (!(r.usd > 0)) continue;
    const list = byCurrency.get(r.currency) ?? [];
    list.push({ date: r.date, usd: r.usd });
    byCurrency.set(r.currency, list);
  }
  for (const list of byCurrency.values()) list.sort((a, b) => (a.date < b.date ? -1 : 1));

  return {
    usdPer(currency, date) {
      if (USD_STABLE.has(currency)) return 1;
      const list = byCurrency.get(currency);
      if (!list || list.length === 0) return undefined;
      // binary search: last point with point.date <= date
      let lo = 0;
      let hi = list.length - 1;
      let found = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if ((list[mid] as Point).date <= date) {
          found = mid;
          lo = mid + 1;
        } else hi = mid - 1;
      }
      return (list[found >= 0 ? found : 0] as Point).usd;
    },
    latest(currency) {
      if (USD_STABLE.has(currency)) return undefined;
      const list = byCurrency.get(currency);
      const last = list?.[list.length - 1];
      return last ? { usd: last.usd, date: last.date } : undefined;
    },
  };
}

/** What can be converted: an operation or a balance. */
export type Valued = { amount: number; currency: string; date: string; usd?: number; rub?: number };

/**
 * Value in dollars or roubles. Order (FINANCE_MATH §3): the value written in the package →
 * the amount itself when it is already in that currency → the rate on that date.
 * undefined: no rate is known (the caller counts such operations and says so).
 */
export function valueIn(item: Valued, target: ViewCurrency, book: RateBook): number | undefined {
  if (target === 'USD') {
    if (item.usd !== undefined) return item.usd;
    if (USD_STABLE.has(item.currency)) return item.amount;
    if (item.rub !== undefined) {
      const rubUsd = book.usdPer('RUB', item.date);
      return rubUsd === undefined ? undefined : item.rub * rubUsd;
    }
    const rate = book.usdPer(item.currency, item.date);
    return rate === undefined ? undefined : item.amount * rate;
  }
  if (item.rub !== undefined) return item.rub;
  if (item.currency === 'RUB') return item.amount;
  const usd = valueIn(item, 'USD', book);
  const rubUsd = book.usdPer('RUB', item.date);
  return usd === undefined || rubUsd === undefined ? undefined : usd / rubUsd;
}
