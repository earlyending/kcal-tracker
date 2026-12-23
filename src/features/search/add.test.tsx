// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import foodsJson from '../../../public/data/foods.ru.json?raw';
import { App } from '../../app/App';
import { db } from '../../lib/db/db';
import { saveProfileWithWeight } from '../../lib/db/profileRepo';
import type { LogEntry, Meal } from '../../lib/db/types';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: () => Promise.resolve(),
  }),
}));

const TODAY = '2026-12-23';

const eaten = (n: number, date: string, meal: Meal, extra: Partial<LogEntry> = {}): LogEntry => ({
  id: `e${n}`,
  date,
  meal,
  foodId: 'own-rice',
  snapshot: { name: 'Рис', per100g: { kcal: 130, protein: 3, fat: 0, carbs: 28 } },
  grams: 200,
  createdAt: n,
  ...extra,
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 23, 19, 40));
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(foodsJson, { status: 200 })));
  await db.delete();
  await db.open();
  await saveProfileWithWeight(
    db,
    {
      sex: 'male',
      birthDate: '1991-05-05',
      heightCm: 180,
      activity: 'light',
      goal: 'maintain',
      rateKgPerWeek: 0,
      overrides: { kcal: 2000, protein: 140, fat: 70, carbs: 240 },
    },
    87.5,
    TODAY,
  );
  await db.foods.put({
    id: 'own-rice',
    source: 'custom',
    name: 'Рис',
    per100g: { kcal: 130, protein: 3, fat: 0, carbs: 28 },
    servings: [],
    updatedAt: 1,
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  db.close();
});

const open = (path: string) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
};
const onDay = (date: string) => db.log.where('date').equals(date).toArray();

it('«Как вчера» writes the whole meal in one press, can be undone, and is not offered twice', async () => {
  await db.log.bulkAdd([
    eaten(1, '2026-12-22', 'dinner'),
    eaten(2, '2026-12-22', 'dinner', { snapshot: { name: 'Рыба', per100g: { kcal: 200 } } }),
    eaten(3, '2026-12-22', 'lunch'),
  ]);
  const user = open('/add?meal=dinner');
  await user.click(
    await screen.findByRole('button', { name: 'Записать в ужин как вчера: рис, рыба, 660 ккал' }),
  );
  expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
  expect((await onDay(TODAY)).map((e) => [e.meal, e.snapshot.name]).sort()).toEqual([
    ['dinner', 'Рис'],
    ['dinner', 'Рыба'],
  ]);
  await user.click(screen.getByRole('link', { name: 'Добавить' }));
  await user.click(await screen.findByRole('radio', { name: 'Ужин' }));
  expect(screen.queryByRole('button', { name: /как вчера/ })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Отменить' }));
  await waitFor(async () => expect(await onDay(TODAY)).toHaveLength(0));
  expect(await onDay('2026-12-22')).toHaveLength(3);
});

it('another amount: kcal and what is left follow, the old label of the portion goes', async () => {
  const label = { amountLabel: '1 тарелка, 200 г' };
  await db.log.bulkAdd([
    eaten(1, '2026-12-20', 'dinner', label),
    eaten(2, '2026-12-21', 'dinner', label),
  ]);
  const user = open('/add?meal=dinner');
  await user.click(await screen.findByRole('button', { name: /^Рис/ }));
  expect(screen.getByTestId('dish-kcal')).toHaveTextContent('260');
  expect(screen.getByTestId('dish-left')).toHaveTextContent('останется 1 740 ккал');
  await user.click(screen.getByRole('button', { name: 'Больше на 10 г' }));
  expect(screen.getByTestId('dish-kcal')).toHaveTextContent('273');

  const grams = screen.getByLabelText('Сколько граммов');
  const save = screen.getByRole('button', { name: /^Записать в ужин, 273\sккал$/ });
  for (const wrong of ['0', 'abc', '5001']) {
    await user.clear(grams);
    await user.type(grams, wrong);
    expect(save).toBeDisabled();
  }
  await user.clear(grams);
  await user.type(grams, '1700');
  expect(screen.getByTestId('dish-left')).toHaveTextContent('перебор 210 ккал');
  await user.clear(grams);
  await user.type(grams, '150');
  await user.click(save);
  await waitFor(async () => expect(await onDay(TODAY)).toHaveLength(1));
  const [entry] = await onDay(TODAY);
  expect(entry).toMatchObject({ meal: 'dinner', grams: 150, foodId: 'own-rice' });
  expect(entry?.amountLabel).toBeUndefined();
});

it('the chosen meal and the open day go along to every way of adding', async () => {
  await db.log.bulkAdd([eaten(1, '2026-12-19', 'lunch'), eaten(2, '2026-12-20', 'lunch')]);
  const user = open('/add?date=2026-12-21&meal=dinner');
  await user.click(await screen.findByRole('radio', { name: 'Обед' }));
  for (const name of ['Быстрая запись', 'Наборы', 'Рецепты', 'Мои продукты', /штрихкод/]) {
    const href = screen.getByRole('link', { name }).getAttribute('href');
    expect(href).toContain('date=2026-12-21');
    expect(href).toContain('meal=lunch');
  }
  await user.click(
    await screen.findByRole('button', { name: /^Записать в обед как накануне: рис, 260 ккал$/ }),
  );
  await waitFor(async () => expect(await onDay('2026-12-21')).toHaveLength(1));
  expect(await onDay(TODAY)).toHaveLength(0);
});

it('the page of a food: millilitres and portions step by their own amounts and are written with their words', async () => {
  await db.foods.put({
    id: 'own-kefir',
    source: 'custom',
    name: 'Кефир',
    per100g: { kcal: 40 },
    servings: [{ label: 'стакан', grams: 200 }],
    densityGPerMl: 1.03,
    updatedAt: 1,
  });
  const user = open('/food/own-kefir?meal=snack');
  expect(await screen.findByLabelText('Сколько граммов')).toHaveValue('100');
  await user.click(screen.getByRole('radio', { name: 'мл' }));
  await user.click(screen.getByRole('button', { name: 'Больше на 50 мл' }));
  expect(screen.getByLabelText('Сколько мл')).toHaveValue('300');
  expect(screen.getByText('≈ 309 г')).toBeInTheDocument();
  expect(screen.getByTestId('dish-kcal')).toHaveTextContent('124');

  await user.click(screen.getByRole('radio', { name: 'Порции' }));
  await user.click(screen.getByRole('button', { name: 'Больше на 1 порцию' }));
  await user.click(screen.getByRole('button', { name: /^Записать в перекус, 160\sккал$/ }));
  await waitFor(async () => expect(await onDay(TODAY)).toHaveLength(1));
  expect((await onDay(TODAY))[0]).toMatchObject({
    meal: 'snack',
    grams: 400,
    amountLabel: '2 × стакан',
  });
});
