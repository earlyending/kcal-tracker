import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createBackup } from '../../lib/backup/backup';
import { addQuickEntry } from '../../lib/db/diaryRepo';
import { db } from '../../lib/db/db';
import { ToastProvider } from '../../ui/Toast';
import { DataPage } from './DataPage';

const open = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <DataPage />
      </ToastProvider>
    </MemoryRouter>,
  );
const jsonFile = (content: unknown) =>
  new File([JSON.stringify(content)], 'copy.json', { type: 'application/json' });

beforeEach(async () => {
  await db.delete();
  await db.open();
  // restoring brings the bundled food base back; the network is not a part of these tests
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  db.close();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('the table for Excel waits in its tray, and the closed line says that it is not a copy', async () => {
  const user = userEvent.setup();
  const made: Blob[] = [];
  URL.createObjectURL = (blob: Blob) => {
    made.push(blob);
    return 'blob:test';
  };
  URL.revokeObjectURL = () => undefined;
  await addQuickEntry(db, { date: '2026-12-01', meal: 'lunch', kcal: 500 });
  open();
  const line = await screen.findByRole('button', { name: /Таблица дневника \(CSV\)/ });
  expect(line).toHaveTextContent('не копия');
  await user.click(line);
  await user.click(screen.getByRole('button', { name: 'Экспорт в CSV' }));
  expect(await screen.findByText(/Файл сохранён: tracker-diary-/)).toBeInTheDocument();
  expect(await (made[0] as Blob).text()).toContain('2026-12-01');
  // a table is not a copy: the reminder must not go away
  expect(screen.getByText(/ещё не было/)).toBeInTheDocument();
});

it('a copy with fewer records is marked and asks once more; «Отмена» keeps the data', async () => {
  const user = userEvent.setup();
  const empty = await createBackup(db, 'test');
  await addQuickEntry(db, { date: '2026-12-01', meal: 'lunch', kcal: 500 });
  await addQuickEntry(db, { date: '2026-12-02', meal: 'lunch', kcal: 600 });
  open();
  await user.upload(await screen.findByLabelText('Выбрать файл копии…'), jsonFile(empty));
  expect(await screen.findByTestId('restore-table')).toHaveTextContent('Записи дневника20');
  expect(screen.getByText(/Красным отмечено то, чего станет меньше/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Заменить данные' }));
  const dialog = await screen.findByRole('alertdialog', { name: 'Данных станет меньше' });
  expect(dialog).toHaveTextContent('Записи дневника: 2 → 0');
  expect(await db.log.count()).toBe(2);
  await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(await db.log.count()).toBe(2);

  await user.click(screen.getByRole('button', { name: 'Заменить данные' }));
  await user.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Заменить' }),
  );
  await waitFor(async () => expect(await db.log.count()).toBe(0));
  // the way back stays in the message
  await user.click(await screen.findByRole('button', { name: 'Вернуть как было' }));
  await waitFor(async () => expect(await db.log.count()).toBe(2));
});

it('nothing in the copy and nothing on the phone: words instead of an empty table', async () => {
  const user = userEvent.setup();
  open();
  const input = await screen.findByLabelText('Выбрать файл копии…');
  await user.upload(input, jsonFile(await createBackup(db, 'test')));
  expect(await screen.findByText('Ни в копии, ни на телефоне записей нет.')).toBeInTheDocument();
  expect(screen.queryByTestId('restore-table')).toBeNull();
});
