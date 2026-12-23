// What everything is worth and how long it lasts (docs/FINANCE_MATH.md §9).
import { addDays } from '../date';
import { currentBalances } from './balances';
import { USD_STABLE, type RateBook, type ViewCurrency } from './convert';
import { isFiat } from './currencies';
import type { FinAccount, FinBalance } from './types';

export type AssetGroup = 'fiat' | 'stable' | 'crypto';

export function assetGroup(asset: string): AssetGroup {
  if (isFiat(asset)) return 'fiat';
  return USD_STABLE.has(asset) ? 'stable' : 'crypto';
}

export type Holding = {
  account: FinAccount;
  asset: string;
  amount: number;
  /** Date of the balance */
  date: string;
  group: AssetGroup;
  debt: boolean;
  /** In the view currency; undefined: no price is known */
  value?: number;
  /** Date of the price used; undefined for the view currency itself and stablecoins */
  priceDate?: string;
};

/** The latest price on the date: a saved rate, or the value that the package gave with the balance. */
function priceUsd(
  b: FinBalance,
  book: RateBook,
  date: string,
): { usd: number; date?: string } | undefined {
  if (USD_STABLE.has(b.asset)) return { usd: 1 };
  const rate = book.at(b.asset, date);
  if (b.amount !== 0 && b.date <= date) {
    const rub = book.at('RUB', b.date);
    const value = b.usd ?? (b.rub !== undefined && rub ? b.rub * rub.usd : undefined);
    if (
      value !== undefined &&
      value / b.amount > 0 &&
      (!rate || rate.date > date || rate.date < b.date)
    ) {
      return { usd: value / b.amount, date: b.date };
    }
  }
  return rate;
}

/** Everything the accounts hold on a date, in the view currency. */
export function holdingsOn(
  date: string,
  accounts: readonly FinAccount[],
  balances: readonly FinBalance[],
  importedAt: ReadonlyMap<string, number>,
  book: RateBook,
  view: ViewCurrency,
): Holding[] {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const rubUsd = book.at('RUB', date)?.usd;
  const out: Holding[] = [];
  const known = balances.filter((b) => b.date <= date);
  for (const [id, list] of currentBalances(known, importedAt)) {
    const account = byId.get(id);
    if (!account) continue;
    for (const b of list) {
      const price = b.asset === view ? undefined : priceUsd(b, book, date);
      const usd = price && b.amount * price.usd;
      const value =
        b.asset === view
          ? b.amount
          : view === 'USD'
            ? usd
            : usd && rubUsd
              ? usd / rubUsd
              : undefined;
      out.push({
        account,
        asset: b.asset,
        amount: b.amount,
        date: b.date,
        group: assetGroup(b.asset),
        debt: account.kind === 'debt',
        ...(value !== undefined ? { value } : {}),
        ...(price?.date ? { priceDate: price.date } : {}),
      });
    }
  }
  return out;
}

export type Capital = {
  total: number;
  /** Without crypto: roubles, baht, dollars, stablecoins */
  calm: number;
  crypto: number;
  /** Money owed to the owner; part of `total` only when it is switched on */
  debts: number;
  /** Holdings without a known price */
  unknown: string[];
};

export function capitalOf(holdings: readonly Holding[], countDebts: boolean): Capital {
  const c: Capital = { total: 0, calm: 0, crypto: 0, debts: 0, unknown: [] };
  for (const h of holdings) {
    if (h.value === undefined) {
      if (!h.debt || countDebts) c.unknown.push(h.asset);
      continue;
    }
    if (h.debt) c.debts += h.value;
    if (h.debt && !countDebts) continue;
    c.total += h.value;
    if (h.group === 'crypto') c.crypto += h.value;
    else c.calm += h.value;
  }
  c.unknown = [...new Set(c.unknown)];
  return c;
}

export type AssetRow = { asset: string; amount: number; value?: number; share: number };

/** The same asset of all accounts together, biggest first; share of everything above zero. */
export function byAsset(holdings: readonly Holding[], countDebts: boolean): AssetRow[] {
  const rows = new Map<string, { asset: string; amount: number; value?: number }>();
  for (const h of holdings) {
    if (h.debt && !countDebts) continue;
    const row = rows.get(h.asset);
    if (!row) {
      rows.set(h.asset, {
        asset: h.asset,
        amount: h.amount,
        ...(h.value !== undefined ? { value: h.value } : {}),
      });
      continue;
    }
    row.amount += h.amount;
    if (h.value !== undefined) row.value = (row.value ?? 0) + h.value;
  }
  const positive = [...rows.values()].reduce((s, r) => s + Math.max(0, r.value ?? 0), 0);
  return [...rows.values()]
    .map((r) => ({ ...r, share: positive > 0 ? Math.max(0, r.value ?? 0) / positive : 0 }))
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
}

/** Months that the sum covers at this spending; undefined when nothing is spent. */
export function monthsOfLife(sum: number, spentPerMonth: number): number | undefined {
  if (!(spentPerMonth > 0)) return undefined;
  return Math.max(0, sum) / spentPerMonth;
}

/** What the owner plans to spend a month, in the currency it was typed in */
export type SpendPlan = { amount: number; currency: ViewCurrency };

export function readSpendPlan(value: unknown): SpendPlan | null {
  if (typeof value !== 'object' || value === null) return null;
  const { amount, currency } = value as Record<string, unknown>;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || !(amount > 0)) return null;
  return currency === 'RUB' || currency === 'USD' ? { amount, currency } : null;
}

/** The plan in the currency on the screen; undefined: no rate between the two. */
export function convertPlan(
  plan: SpendPlan,
  view: ViewCurrency,
  usdPerRub: number | undefined,
): number | undefined {
  if (plan.currency === view) return plan.amount;
  if (usdPerRub === undefined || !(usdPerRub > 0)) return undefined;
  return view === 'USD' ? plan.amount * usdPerRub : plan.amount / usdPerRub;
}

export type CapitalPoint = { date: string; value: number };

/**
 * Capital on every day when something became known: a new balance or a price from the internet.
 * It starts when all accounts of the first package are known: a part would look like growth later.
 * Days with an asset without a price are left out.
 */
export function capitalHistory(
  today: string,
  accounts: readonly FinAccount[],
  balances: readonly FinBalance[],
  importedAt: ReadonlyMap<string, number>,
  book: RateBook,
  rateDates: Iterable<string>,
  view: ViewCurrency,
  countDebts: boolean,
): CapitalPoint[] {
  if (balances.length === 0) return [];
  const imports = [...new Set(balances.map((b) => b.importId))].sort(
    (a, b) => (importedAt.get(a) ?? 0) - (importedAt.get(b) ?? 0),
  );
  const ofFirst = balances.filter((b) => b.importId === imports[0]);
  const firstDate = new Map<string, string>();
  for (const b of ofFirst) {
    const d = firstDate.get(b.account);
    if (!d || b.date < d) firstDate.set(b.account, b.date);
  }
  const start = [...firstDate.values()].sort().at(-1) as string;
  const dates = new Set([...balances.map((b) => b.date), ...rateDates, today]);
  const out: CapitalPoint[] = [];
  for (const date of [...dates].filter((d) => d >= start && d <= today).sort()) {
    const c = capitalOf(holdingsOn(date, accounts, balances, importedAt, book, view), countDebts);
    if (c.unknown.length === 0) out.push({ date, value: c.total });
  }
  return out;
}

/** Change against the point about 30 days ago (20–45 days), in the view currency. */
export function monthChange(
  points: readonly CapitalPoint[],
): { from: CapitalPoint; delta: number } | undefined {
  const last = points.at(-1);
  if (!last) return undefined;
  const [min, max, ideal] = [
    addDays(last.date, -45),
    addDays(last.date, -20),
    addDays(last.date, -30),
  ];
  const near = points.filter((p) => p.date >= min && p.date <= max);
  const from = near.filter((p) => p.date <= ideal).at(-1) ?? near[0];
  return from && { from, delta: last.value - from.value };
}
