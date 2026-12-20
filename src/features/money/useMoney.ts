import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../lib/db/db';
import { makeRateBook, type RateBook, type ViewCurrency } from '../../lib/finance/convert';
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
