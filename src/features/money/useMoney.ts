import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { localDateString } from '../../lib/date';
import { db } from '../../lib/db/db';
import { makeRateBook, type RateBook, type ViewCurrency } from '../../lib/finance/convert';
import { parsePeriodParam, periodOf, periodParam, type Period } from '../../lib/finance/period';
import type { FinAccount, FinImport, FinTx } from '../../lib/finance/types';

export type MoneyData = {
  accounts: FinAccount[];
  txs: FinTx[];
  book: RateBook;
  lastImport?: FinImport;
};

/** All money data, live (a few thousand operations fit in memory easily). undefined while loading. */
export function useMoneyData(): MoneyData | undefined {
  const raw = useLiveQuery(async () => {
    const [accounts, txs, rates, lastImport] = await Promise.all([
      db.finAccounts.toArray(),
      db.finTx.toArray(),
      db.finRates.toArray(),
      db.finImports.orderBy('importedAt').last(),
    ]);
    return { accounts, txs, rates, lastImport };
  }, []);
  return useMemo(() => {
    if (!raw) return undefined;
    return {
      accounts: raw.accounts.sort((a, b) => a.name.localeCompare(b.name, 'ru')),
      txs: raw.txs,
      book: makeRateBook(raw.rates),
      ...(raw.lastImport ? { lastImport: raw.lastImport } : {}),
    };
  }, [raw]);
}

const CURRENCY_KEY = 'moneyViewCurrency';

/** ₽ or $ for all money screens; remembered on the phone. */
export function useViewCurrency(): [ViewCurrency, (c: ViewCurrency) => void] {
  const value = useLiveQuery(async () => (await db.settings.get(CURRENCY_KEY))?.value, []);
  const currency: ViewCurrency = value === 'USD' ? 'USD' : 'RUB';
  return [currency, (c) => void db.settings.put({ key: CURRENCY_KEY, value: c })];
}

export const CURRENCY_OPTIONS: { value: ViewCurrency; title: string }[] = [
  { value: 'RUB', title: '₽ рубли' },
  { value: 'USD', title: '$ доллары' },
];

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

export function newestDate(txs: FinTx[]): string | undefined {
  return txs.reduce<string | undefined>(
    (max, t) => (!max || t.date > max ? t.date : max),
    undefined,
  );
}
