// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { db } from '../lib/db/db';
import { saveProfileWithWeight } from '../lib/db/profileRepo';
import type { Food, ProfileRecord } from '../lib/db/types';
import { App } from './App';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: () => Promise.resolve(),
  }),
}));

const TODAY = '2026-12-23';
const rice: Food = {
  id: 'own-rice',
  source: 'custom',
  name: 'Рис',
  per100g: { kcal: 130, protein: 3, fat: 0, carbs: 28 },
  servings: [],
  updatedAt: 1,
};
/** The answer of the internet; a test may hold it back or make it fail */
let online: () => Promise<Response>;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 23, 19, 40));
  online = () => Promise.resolve(Response.json({ hits: [], products: [], count: 0 }));
  vi.stubGlobal('fetch', (url: string | URL | Request) =>
    String(url instanceof Request ? url.url : url).includes('foods.ru.json')
      ? Promise.resolve(Response.json({ version: 1, foods: [] }))
      : online(),
  );
  await db.delete();
  await db.open();
  await db.foods.put(rice);
  await withNorm();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  db.close();
});

const withNorm = () =>
  saveProfileWithWeight(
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
const open = (path: string) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
};
const foot = () => screen.getByTestId('form-foot');

describe('nothing found', () => {
  it('the typed word goes along to the own product and to the quick entry', async () => {
    const user = open('/add?meal=dinner');
    await user.type(await screen.findByRole('searchbox'), 'сырники  с изюмом');
    expect(await screen.findByText('На телефоне не нашлось')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /^Создать свой продукт/ }));
    expect(await screen.findByLabelText('Название')).toHaveValue('Сырники с изюмом');
    cleanup();

    const again = open('/add?meal=dinner');
    await again.type(await screen.findByRole('searchbox'), 'сырники');
    await again.click(await screen.findByRole('link', { name: /^Быстрая запись/ }));
    expect(await screen.findByDisplayValue('Сырники')).toBeInTheDocument();
  });

  it('a typed barcode is no name', async () => {
    const user = open('/add?meal=dinner');
    await user.type(await screen.findByRole('searchbox'), '4600000000008');
    await user.click(await screen.findByRole('link', { name: /штрихкод уже вписан/ }));
    expect(await screen.findByLabelText('Название')).toHaveValue('');
    expect(screen.getByLabelText('Штрихкод (необязательно)')).toHaveValue('4600000000008');
  });

  it('the internet row stays in its place while it searches and tells why it failed', async () => {
    let answer: (r: Response) => void = () => undefined;
    online = () => new Promise((resolve) => (answer = resolve));
    const user = open('/add?meal=dinner');
    await user.type(await screen.findByRole('searchbox'), 'сырники');
    const row = () => screen.getByRole('button', { name: 'Искать «сырники» в Open Food Facts' });
    await screen.findByText('На телефоне не нашлось');
    await user.click(row());
    expect(row()).toBeDisabled();
    expect(row()).toHaveTextContent('Ищу…');
    answer(new Response('', { status: 429 }));
    await waitFor(() => expect(row()).toBeEnabled());
    expect(row()).toHaveTextContent('Поискать ещё раз');
    expect(row()).toHaveTextContent('Подождите минуту');
  });
});

it('empty lists say what can be done; with the first item the button is back', async () => {
  await db.foods.clear();
  open('/foods');
  expect(await screen.findByText('Своих продуктов пока нет')).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: /Новый продукт/ })).toHaveLength(1);
  expect(screen.getByRole('link', { name: /^Сканировать штрихкод/ })).toBeInTheDocument();
  await db.foods.put(rice);
  expect(await screen.findByText('Рис')).toBeInTheDocument();
  expect(screen.queryByText('Своих продуктов пока нет')).toBeNull();
  expect(screen.getAllByRole('link', { name: /Новый продукт/ })).toHaveLength(1);
});

describe('the page of a food', () => {
  it('says what is left of the day and writes the kcal on the button', async () => {
    const user = open('/food/own-rice?meal=dinner&grams=200');
    expect(await screen.findByLabelText('Сколько граммов')).toHaveValue('200');
    expect(screen.getByTestId('dish-left')).toHaveTextContent('останется 1 740 ккал');
    await user.click(screen.getByRole('radio', { name: 'Обед' }));
    expect(foot()).toHaveTextContent(/Записать в обед, 260\sккал/);
    await user.clear(screen.getByLabelText('Сколько граммов'));
    await user.click(screen.getByRole('button', { name: 'Записать в обед' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Укажите количество больше нуля');
    await user.type(screen.getByLabelText('Сколько граммов'), '1600');
    expect(screen.getByTestId('dish-left')).toHaveTextContent('перебор 80 ккал');
  });

  it('without a norm or without calories nothing is made up', async () => {
    // no weight, no norm of one's own: nothing to compare with
    await db.weights.clear();
    const { overrides: _none, ...profile } = (await db.profile.toArray())[0] as ProfileRecord;
    await db.profile.clear();
    await db.profile.put(profile as ProfileRecord);
    open('/food/own-rice?meal=dinner');
    expect(await screen.findByLabelText('Сколько граммов')).toHaveValue('100');
    expect(screen.queryByText('После этого')).toBeNull();
    cleanup();

    await withNorm();
    await db.foods.put({ ...rice, per100g: { protein: 3 } });
    open('/food/own-rice?meal=dinner');
    expect(await screen.findByText(/остаток дня не посчитать/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Записать в ужин' })).toBeEnabled();
  });
});

describe('the foot of a form', () => {
  it('own product: what is still to fill in, then 100 g made of the portion', async () => {
    const user = open('/food/new');
    await screen.findByLabelText('Название');
    expect(foot()).toHaveTextContent('Осталось вписать название и калории');
    await user.click(screen.getByRole('button', { name: 'Сохранить продукт' }));
    expect(foot()).toHaveTextContent('Не сохранено. Осталось вписать название и калории');
    await user.type(screen.getByLabelText('Название'), 'Каша');
    await user.click(screen.getByRole('radio', { name: 'На порцию' }));
    await user.type(screen.getByLabelText('Вес порции'), '250');
    await user.type(screen.getByLabelText('Калории'), '300');
    expect(foot()).toHaveTextContent(/На 100\sг120ккал/);
  });

  it('recipe: names the wrong food; the sum comes back when it is right', async () => {
    const user = open('/recipe/new');
    await user.type(await screen.findByLabelText('Название'), 'Каша');
    expect(foot()).toHaveTextContent('Добавьте продукты, калории посчитаются сами');
    await user.type(screen.getByLabelText('Добавить продукт в рецепт'), 'рис');
    await user.click(await screen.findByRole('button', { name: /^Рис/ }));
    expect(foot()).toHaveTextContent(/На 100\sг130ккал/);
    await user.clear(screen.getByLabelText('Граммы: Рис'));
    await user.click(screen.getByRole('button', { name: 'Сохранить рецепт' }));
    expect(foot()).toHaveTextContent('Не сохранено. Рис: вес больше 0');
    expect(await db.recipes.where('name').equals('Каша').count()).toBe(0);
    await user.type(screen.getByLabelText('Граммы: Рис'), '200');
    expect(foot()).toHaveTextContent(/На 100\sг130ккал/);
  });
});
