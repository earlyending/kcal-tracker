// A broken record or a dead database: the owner must still reach the backup.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from './App';
import { ErrorBoundary } from './ErrorBoundary';
import { createBackup } from '../lib/backup/backup';
import { applyImport } from '../lib/db/financeRepo';
import { db } from '../lib/db/db';
import { saveProfileWithWeight } from '../lib/db/profileRepo';
import { parsePackage } from '../lib/finance/pkg';
import { localDateString } from '../lib/date';
import foodsJson from '../../public/data/foods.ru.json?raw';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: () => Promise.resolve(),
  }),
}));

const today = localDateString();
beforeEach(async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(foodsJson, { status: 200 })));
  vi.spyOn(console, 'error').mockImplementation(() => undefined); // React prints caught errors
  await db.delete();
  await db.open();
  await saveProfileWithWeight(
    db,
    {
      sex: 'male',
      birthDate: '1995-01-10',
      heightCm: 180,
      activity: 'moderate',
      goal: 'lose',
      rateKgPerWeek: 0.5,
    },
    80,
    today,
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  db.close();
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </MemoryRouter>,
  );

function catchDownloads(): Blob[] {
  const files: Blob[] = [];
  URL.createObjectURL = (blob: Blob) => {
    files.push(blob);
    return 'blob:test';
  };
  URL.revokeObjectURL = () => undefined;
  return files;
}

async function loadMoney(count: number) {
  const r = parsePackage(
    JSON.stringify({
      app: 'tracker-finance',
      format: 1,
      accounts: [{ id: 'a', name: 'Карта', kind: 'card', currency: 'RUB' }],
      transactions: Array.from({ length: count }, (_, i) => ({
        account: 'a',
        date: `2026-11-${String((i % 28) + 1).padStart(2, '0')}`,
        amount: -(i + 1),
        kind: 'expense',
      })),
    }),
  );
  if (!r.ok) throw new Error(r.error);
  await applyImport(db, r.pkg);
}

describe('error screen instead of a blank page', () => {
  it('a broken diary entry: the copy can be saved, the other tabs work', async () => {
    const user = userEvent.setup();
    const files = catchDownloads();
    await db.log.put({ id: 'x', date: today, meal: 'lunch', grams: 100, createdAt: 1 } as never);
    renderAt('/');
    expect(await screen.findByText('Этот экран не открылся')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сохранить копию' }));
    expect(await screen.findByText('Копия сохранена.')).toBeInTheDocument();
    expect(JSON.parse(await (files[0] as Blob).text())).toMatchObject({ app: 'kcal-tracker' });

    await user.click(screen.getByRole('link', { name: 'Профиль' }));
    expect(await screen.findByRole('link', { name: /Данные и резервная копия/ })).toBeVisible();
    expect(screen.queryByText('Этот экран не открылся')).toBeNull();
  });

  it('the database does not answer: a readable screen, not an empty one', async () => {
    vi.spyOn(db.profile, 'get').mockRejectedValue(new Error('Connection lost') as never);
    renderAt('/');
    expect(await screen.findByText('Этот экран не открылся')).toBeInTheDocument();
    expect(screen.getByText('Ошибка: Connection lost')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Перезапустить' })).toBeInTheDocument();
  });
});

describe('restoring a copy', () => {
  const upload = async (user: ReturnType<typeof userEvent.setup>, data: unknown) =>
    user.upload(
      await screen.findByLabelText('Выбрать файл копии…'),
      new File([JSON.stringify(data)], 'copy.json', { type: 'application/json' }),
    );

  it('a copy made before «Деньги» leaves the money on the phone', async () => {
    const user = userEvent.setup();
    const { finAccounts, finTx, finBalances, finRates, finImports, ...old } = (
      await createBackup(db, 't')
    ).data;
    expect([finAccounts, finTx, finBalances, finRates, finImports].flat()).toEqual([]);
    await loadMoney(41);
    renderAt('/profile/data');
    await upload(user, {
      app: 'kcal-tracker',
      format: 4,
      exportedAt: '2026-12-01T10:00:00Z',
      data: old,
    });
    expect(await screen.findByTestId('restore-table')).toHaveTextContent('41, без изменений');
    await user.click(screen.getByRole('button', { name: 'Заменить данные' }));
    expect(await screen.findByText('Данные восстановлены из копии')).toBeInTheDocument();
    expect(await db.finTx.count()).toBe(41);
  });

  it('fewer records in the copy: asks by name; «Вернуть как было» brings everything back', async () => {
    const user = userEvent.setup();
    const empty = await createBackup(db, 't');
    await loadMoney(5);
    renderAt('/profile/data');
    await upload(user, empty);
    await screen.findByTestId('restore-table');
    await user.click(screen.getByRole('button', { name: 'Заменить данные' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Деньги: операции: 5 → 0');
    await user.click(screen.getByRole('button', { name: 'Заменить' }));
    await waitFor(async () => expect(await db.finTx.count()).toBe(0));
    await user.click(await screen.findByRole('button', { name: 'Вернуть как было' }));
    await waitFor(async () => expect(await db.finTx.count()).toBe(5));
    expect(await db.finAccounts.count()).toBe(1);
  });
});
