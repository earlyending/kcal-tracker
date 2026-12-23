import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { addDays } from '../../lib/date';
import { db } from '../../lib/db/db';
import type { Profile } from '../../lib/nutrition/types';
import { LastDays } from './LastDays';

const TODAY = '2026-12-23';
const profile = {
  sex: 'male',
  birthDate: '1995-05-05',
  heightCm: 180,
  activity: 'light',
  goal: 'maintain',
  rateKgPerWeek: 0,
} as Profile;

/** Days back from today → kcal */
const eat = (list: Record<number, number>) =>
  db.log.bulkAdd(
    Object.entries(list).map(([back, kcal]) => ({
      id: `d${back}`,
      date: addDays(TODAY, -Number(back)),
      meal: 'lunch' as const,
      snapshot: { name: 'Обед', per100g: { kcal } },
      grams: 100,
      createdAt: Number(back),
    })),
  );
const show = () =>
  render(
    <MemoryRouter>
      <LastDays target={2000} today={TODAY} profile={profile} weightKg={80} />
    </MemoryRouter>,
  );

beforeEach(async () => {
  await db.delete();
  await db.open();
});
afterEach(() => {
  cleanup();
  db.close();
});

it('starts with the first record, counts what is not as usual, today is not over yet', async () => {
  await eat({ 9: 2000, 8: 2500, 7: 1000, 5: 2000, 4: 2000, 3: 2600, 2: 2050, 1: 2000, 0: 400 });
  show();
  expect(await screen.findByRole('heading', { name: 'Последние 10 дней' })).toBeInTheDocument();
  expect(screen.getByText('в норме').closest('b')).toHaveTextContent('5');
  // the 6th day back has no record; today's 400 kcal are no shortage
  expect(screen.getByText('перебор', { selector: 'span' })).toHaveTextContent('перебор 2');
  expect(screen.getByText('недобор', { selector: 'span' })).toHaveTextContent('недобор 1');
  expect(screen.getByText('нет записей', { selector: 'span' })).toHaveTextContent('нет записей 1');
  const looks = [...screen.getByTestId('last-days').children].map((c) =>
    c.getAttribute('data-look'),
  );
  expect(looks).toEqual(['ok', 'over', 'under', 'none', 'ok', 'ok', 'over', 'ok', 'ok', 'under']);
  const line = screen.getByRole('link');
  expect(line).toHaveTextContent(/^Сегодняещё идёт400ккал$/);
});

it('at most 45 days; the finger and the arrows name a day and the line opens it', async () => {
  await eat({ 60: 2000, 5: 2510, 1: 2000 });
  show();
  const row = await screen.findByRole('slider', { name: 'День' });
  expect(row).toHaveAttribute('aria-valuemax', '45');
  expect(row).toHaveAttribute('aria-valuetext', 'Ср, 23 декабря: нет записей');

  row.getBoundingClientRect = () => ({ left: 0, width: 450 }) as DOMRect;
  fireEvent.pointerDown(row, { clientX: 395, buttons: 1 }); // the 40th of 45
  expect(row).toHaveAttribute('aria-valuetext', 'Пт, 18 декабря: 2\u00a0510 ккал, перебор');
  const line = screen.getByRole('link');
  expect(line).toHaveTextContent(/^Пт, 18 декабряперебор2\s510ккал$/);
  expect(line).toHaveAttribute('href', '/?date=2026-12-18');

  fireEvent.pointerMove(row, { clientX: 9999, buttons: 1 }); // past the edge: the last one
  expect(row).toHaveAttribute('aria-valuenow', '45');
  fireEvent.keyDown(row, { key: 'ArrowLeft' });
  expect(row).toHaveAttribute('aria-valuetext', 'Вт, 22 декабря: 2\u00a0000 ккал, в норме');
  fireEvent.keyDown(row, { key: 'Home' });
  expect(row).toHaveAttribute('aria-valuenow', '1');
  fireEvent.keyDown(row, { key: 'ArrowLeft' });
  expect(row).toHaveAttribute('aria-valuenow', '1');
  expect(screen.getByRole('link')).toHaveTextContent('нет записей');
});

it('nothing written, or only today: no row', async () => {
  const { container } = show();
  await waitFor(() => expect(container).toBeEmptyDOMElement());
  await eat({ 0: 1800 });
  await new Promise((r) => setTimeout(r, 50));
  expect(container).toBeEmptyDOMElement();
  await eat({ 1: 1800 });
  expect(await screen.findByRole('heading', { name: 'Последние 2 дня' })).toBeInTheDocument();
});
