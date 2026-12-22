// Converting amounts to roubles and dollars (docs/FINANCE_MATH.md §3).
import type { FinRate } from './types';

export type ViewCurrency = 'RUB' | 'USD';

/** Coins pegged to the dollar: counted as exactly 1 $ (FINANCE_MATH §3). */
export const USD_STABLE = new Set(['USD', 'USDT', 'USDC', 'DAI', 'FDUSD', 'PYUSD', 'TUSD', 'USDE']);

export type RateBook = {
  /** Price of one unit in dollars on `date` (the latest known rate on or before it, else the earliest after). */
  usdPer(currency: string, date: string): number | undefined;
  /** The same with the date of the rate. Dollar coins have no rate of their own: 1 $, no date. */
  at(currency: string, date: string): { usd: number; date: string } | undefined;
  /** Latest known rate and its date */
  latest(currency: string): { usd: number; date: string } | undefined;
};

type Point = { date: string; usd: number; wins: boolean };

/**
 * `prefer`: which rate wins when one day has both. Operations use the package's (the same numbers
 * as in the owner's summary), today's capital uses the fresh one from the internet.
 */
export function makeRateBook(
  rates: (Pick<FinRate, 'currency' | 'date' | 'usd'> & Partial<Pick<FinRate, 'source'>>)[],
  prefer: FinRate['source'] = 'package',
): RateBook {
  const byCurrency = new Map<string, Point[]>();
  for (const r of rates) {
    if (!(r.usd > 0)) continue;
    const list = byCurrency.get(r.currency) ?? [];
    list.push({ date: r.date, usd: r.usd, wins: (r.source ?? 'package') === prefer });
    byCurrency.set(r.currency, list);
  }
  // the last one of a day is the one that is found
  for (const list of byCurrency.values()) {
    list.sort((a, b) => a.date.localeCompare(b.date) || Number(a.wins) - Number(b.wins));
  }

  function at(currency: string, date: string): Point | undefined {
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
    return list[Math.max(0, found)];
  }

  return {
    usdPer(currency, date) {
      return USD_STABLE.has(currency) ? 1 : at(currency, date)?.usd;
    },
    at(currency, date) {
      const point = USD_STABLE.has(currency) ? undefined : at(currency, date);
      return point && { usd: point.usd, date: point.date };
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
