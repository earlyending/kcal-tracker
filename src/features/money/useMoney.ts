import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { localDateString } from '../../lib/date';
import { LAST_BACKUP_KEY } from '../../lib/backup/backup';
import { db } from '../../lib/db/db';
import { MANUAL_ACCOUNT } from '../../lib/db/manualRepo';
import { makeRateBook, type RateBook, type ViewCurrency } from '../../lib/finance/convert';
import { parsePeriodParam, periodOf, periodParam, type Period } from '../../lib/finance/period';
import { currentBalances } from '../../lib/finance/balances';
import { BUDGETS_KEY, readBudgets, type Budgets } from '../../lib/finance/budget';
import { FIXES_KEY, applyFixes, readFixes } from '../../lib/finance/fixes';
import { PRICES_KEY, type PricesState } from '../../lib/finance/prices';
import { START_KEY, readStart, sinceStart, type MoneyStart } from '../../lib/finance/start';
import type { FinAccount, FinBalance, FinImport, FinTx } from '../../lib/finance/types';

export type MoneyData = {
  /** Only what counts since the start of the history (FINANCE_MATH §12), as everything below */
  accounts: FinAccount[];
  txs: FinTx[];
  start: MoneyStart;
  /** Hidden ones too: their ids must not be used again */
  allAccounts: FinAccount[];
  hiddenTxs: number;
  outdated: Set<string>;
  /** Rates for operations: the package's one wins on the same day */
  book: RateBook;
  /** Rates for today's capital: the fresh one from the internet wins */
  nowBook: RateBook;
  /** Every balance of the shown accounts, also the old ones (history of the capital) */
  allBalances: FinBalance[];
  /** Import id → when it was loaded */
  importedAt: Map<string, number>;
  /** Days with prices from the internet */
  onlineDates: Set<string>;
  prices?: PricesState;
  /** Last known balances by account id (FINANCE_MATH §5) */
  balances: Map<string, FinBalance[]>;
  budgets: Budgets;
  /** Keys of regular payments that the owner hid */
  hiddenRecurring: string[];
  lastImport?: FinImport;
  lastBackupAt?: number;
};

/** «На сколько хватит»: the own sum of a month, or the average of past months */
export const RUNWAY_KEYS = { months: 'moneyRunwayMonths', plan: 'moneyRunwayPlan' } as const;
export const HIDDEN_RECURRING_KEY = 'moneyHiddenRecurring';

/** All money data, live (a few thousand operations fit in memory easily). undefined while loading. */
export function useMoneyData(): MoneyData | undefined {
  const raw = useLiveQuery(async () => {
    const [
      allAccounts,
      allTxs,
      rates,
      saved,
      imports,
      backup,
      prices,
      fixes,
      startValue,
      budgets,
      hidden,
    ] = await Promise.all([
      db.finAccounts.toArray(),
      db.finTx.toArray(),
      db.finRates.toArray(),
      db.finBalances.toArray(),
      db.finImports.orderBy('importedAt').toArray(),
      db.settings.get(LAST_BACKUP_KEY),
      db.settings.get(PRICES_KEY),
      db.settings.get(FIXES_KEY),
      db.settings.get(START_KEY),
      db.settings.get(BUDGETS_KEY),
      db.settings.get(HIDDEN_RECURRING_KEY),
    ]);
    const start = readStart(startValue?.value);
    const { accounts, txs, balances, hiddenTxs, outdated } = sinceStart(
      allAccounts,
      allTxs,
      saved,
      start,
    );
    const importedAt = new Map(imports.map((i) => [i.id, i.importedAt]));
    return {
      accounts,
      allAccounts,
      start,
      hiddenTxs,
      outdated,
      txs: applyFixes(txs, readFixes(fixes?.value)),
      rates,
      allBalances: balances,
      importedAt,
      balances: currentBalances(balances, importedAt),
      prices: prices?.value as PricesState | undefined,
      budgets: readBudgets(budgets?.value),
      hiddenRecurring: Array.isArray(hidden?.value) ? (hidden.value as string[]) : [],
      lastImport: imports.at(-1),
      lastBackupAt: typeof backup?.value === 'number' ? backup.value : undefined,
    };
  }, []);
  return useMemo(() => {
    if (!raw) return undefined;
    return {
      accounts: raw.accounts.sort((a, b) => a.name.localeCompare(b.name, 'ru')),
      allAccounts: raw.allAccounts.sort((a, b) => a.name.localeCompare(b.name, 'ru')),
      start: raw.start,
      hiddenTxs: raw.hiddenTxs,
      outdated: raw.outdated,
      txs: raw.txs,
      book: makeRateBook(raw.rates),
      nowBook: makeRateBook(raw.rates, 'online'),
      balances: raw.balances,
      allBalances: raw.allBalances,
      importedAt: raw.importedAt,
      budgets: raw.budgets,
      hiddenRecurring: raw.hiddenRecurring,
      onlineDates: new Set(raw.rates.filter((r) => r.source === 'online').map((r) => r.date)),
      ...(raw.prices ? { prices: raw.prices } : {}),
      ...(raw.lastImport ? { lastImport: raw.lastImport } : {}),
      ...(raw.lastBackupAt !== undefined ? { lastBackupAt: raw.lastBackupAt } : {}),
    };
  }, [raw]);
}

/** A remembered choice of the money screens. `read` turns the stored value (or nothing) into it. */
export function useMoneySetting<T>(key: string, read: (value: unknown) => T): [T, (v: T) => void] {
  const value = useLiveQuery(async () => (await db.settings.get(key))?.value, [key]);
  return [read(value), (v) => void db.settings.put({ key, value: v })];
}

const CURRENCY_KEY = 'moneyViewCurrency';

/** ₽ or $ for all money screens; remembered on the phone. */
export function useViewCurrency(): [ViewCurrency, (c: ViewCurrency) => void] {
  const value = useLiveQuery(async () => (await db.settings.get(CURRENCY_KEY))?.value, []);
  const currency: ViewCurrency = value === 'USD' ? 'USD' : 'RUB';
  return [currency, (c) => void db.settings.put({ key: CURRENCY_KEY, value: c })];
}

/**
 * The period of the money screens, kept in the address (?p=2026-12 | 2026 | all) so «Назад»
 * comes back to it. Default: the month of the newest operation (packages come every few weeks).
 */
export function usePeriod(newest: string | undefined): [Period, (p: Period) => void] {
  const [params, setParams] = useSearchParams();
  const period =
    parsePeriodParam(params.get('p')) ?? periodOf('month', newest ?? localDateString());
  const set = (p: Period) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('p', periodParam(p));
        return next;
      },
      { replace: true },
    );
  return [period, set];
}

export function oldestDate(txs: FinTx[]): string | undefined {
  return txs.reduce<string | undefined>(
    (min, t) => (!min || t.date < min ? t.date : min),
    undefined,
  );
}

/** Days that the packages cover: a purchase written by hand today does not make them any newer. */
export function coverage(txs: FinTx[]): { oldest?: string; newest?: string } {
  const own = txs.filter((t) => t.account !== MANUAL_ACCOUNT);
  const list = own.length > 0 ? own : txs;
  const [oldest, newest] = [oldestDate(list), newestDate(list)];
  return oldest && newest ? { oldest, newest } : {};
}

export function newestDate(txs: FinTx[]): string | undefined {
  return txs.reduce<string | undefined>(
    (max, t) => (!max || t.date > max ? t.date : max),
    undefined,
  );
}
