import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { MoneyPage } from '../features/money/MoneyPage';
import { OpsPage } from '../features/money/OpsPage';
import { ReviewPage } from '../features/money/ReviewPage';
import { db } from '../lib/db/db';
import type { FinTx } from '../lib/finance/types';
import { ToastProvider } from '../ui/Toast';

/** An invented database with these operations; 80 ₽ for a dollar. Everything counts, whatever its date. */
export async function fillMoney(txs: FinTx[], settings: Record<string, unknown> = {}) {
  await db.delete();
  await db.open();
  await db.finTx.bulkPut(txs);
  await db.finAccounts.bulkPut([
    { id: 'card', name: 'Основная карта', kind: 'card', currency: 'RUB', updatedAt: 1 },
    { id: 'wallet', name: 'Кошелёк для обмена', kind: 'wallet', currency: 'USDT', updatedAt: 1 },
    { id: 'tracker-manual', name: 'Записано вручную', kind: 'cash', currency: 'RUB', updatedAt: 1 },
  ]);
  await db.finRates.put({
    id: 'RUB|2026-08-01',
    currency: 'RUB',
    date: '2026-08-01',
    usd: 0.0125,
    source: 'package',
  });
  await db.settings.bulkPut(
    Object.entries({ moneyStart: { from: null, hidden: [] }, ...settings }).map(([key, value]) => ({
      key,
      value,
    })),
  );
}

export const limits = (list: Record<string, number>) => ({
  moneyBudgets: { currency: 'RUB', limits: list },
});

/** The money screens without the rest of the app. */
export const renderMoney = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <Routes>
          <Route path="money" element={<MoneyPage />} />
          <Route path="money/ops" element={<OpsPage />} />
          <Route path="money/review" element={<ReviewPage />} />
          <Route path="*" element={<p>другой экран</p>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
