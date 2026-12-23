import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';
import { createBackup, parseBackup } from '../../lib/backup/backup';
import { localDateString } from '../../lib/date';
import { currentDay } from '../../lib/day';
import { db } from '../../lib/db/db';
import { saveProfileWithWeight } from '../../lib/db/profileRepo';
import type { Profile } from '../../lib/nutrition/types';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: () => Promise.resolve(),
  }),
}));

const now = new Date();
// 30 y, 180 cm, 80 kg: 2210 / 144 / 64 / 265, one meal 40 / 20 / 75 (NUTRITION_MATH §4 and §15)
const example: Profile = {
  sex: 'male',
  birthDate: localDateString(new Date(now.getFullYear() - 30, now.getMonth(), now.getDate() - 10)),
  heightCm: 180,
  activity: 'moderate',
  goal: 'lose',
  rateKgPerWeek: 0.5,
};
const today = currentDay();

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
const openTray = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) =>
  user.click(within(await screen.findByRole('heading', { name })).getByRole('button'));
const portions = () =>
  ['protein', 'fat', 'carbs'].map((key) =>
    screen.getByTestId(`portion-${key}`).textContent?.replace(/\D/g, ''),
  );
const stored = async () => (await db.profile.get('me'))?.portion;

beforeEach(async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
  await db.delete();
  await db.open();
});
afterEach(() => {
  cleanup();
  db.close();
  vi.unstubAllGlobals();
});

describe('«Профиль»', () => {
  it('shows the norm, the owner, the version and the way to every screen', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 87.5, today);
    renderAt('/profile');
    const norm = await screen.findByRole('region', { name: 'Норма на день, ккал' });
    for (const name of ['Белки', 'Жиры', 'Углеводы', 'Клетчатка']) {
      expect(norm).toHaveTextContent(name);
    }
    const links = {
      '/profile/edit': 'Обо мне30 лет, 180 см, 87,5 кг',
      '/profile/norms': 'Настроить норму вручную',
      '/profile/portion': 'Порция за один раз',
      '/profile/watch': 'Apple Watch и Здоровье',
      '/profile/data': 'Данные и резервная копия',
      '/profile/about': `О приложенииверсия ${__APP_VERSION__}`,
      '/micros': 'Витамины и минералы',
    };
    const main = screen.getByRole('main');
    const found = within(main).getAllByRole('link');
    expect(found.map((a) => [a.getAttribute('href'), a.textContent])).toEqual(
      Object.entries(links),
    );
    await openTray(user, /^Как посчитана норма/);
    expect(
      screen.getByText('Мужчина, активность: умеренная, цель: похудеть, 0,5 кг/нед'),
    ).toBeInTheDocument();
  });

  it('without a weight: says what is wrong and leads to the data', async () => {
    await saveProfileWithWeight(db, example, 80, today);
    await db.weights.clear();
    renderAt('/profile');
    expect(await screen.findByText(/Нормы пока нет/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Изменить данные' })).toHaveAttribute(
      'href',
      '/profile/edit',
    );
    expect(screen.getByRole('link', { name: /^Обо мне/ })).toHaveTextContent('вес не указан');
    expect(screen.queryByText('Как посчитана норма')).toBeNull();
    cleanup();
    renderAt('/profile/portion');
    expect(await screen.findByText(/для неё не хватает данных/)).toBeInTheDocument();
  });
});

describe('«Порция за один раз»', () => {
  beforeEach(() => saveProfileWithWeight(db, example, 80, today));

  it('three meals and a snack by default; meals and the snack change it at once', async () => {
    const user = userEvent.setup();
    renderAt('/profile/portion');
    await screen.findByRole('heading', { name: 'Порция за один раз' });
    expect(portions()).toEqual(['40', '20', '75']);
    expect(screen.getByText(/Обычно хватает 20–45 г/)).toBeInTheDocument();
    expect(screen.getByTestId('portion-snack')).toHaveTextContent('Б 20, Ж 10, У 40 г');
    expect(screen.getByRole('radio', { name: '3' })).toBeChecked();
    expect(await stored()).toBeUndefined(); // looking writes nothing

    // two presses in a row must not lose each other
    await user.click(screen.getByRole('radio', { name: '1' }));
    await user.click(screen.getByRole('switch', { name: /Перекусываю/ }));
    await waitFor(() => expect(portions()).toEqual(['145', '65', '265']));
    expect(screen.getByTestId('portion-snack')).toHaveTextContent('всё делится на основные приёмы');
    expect(await stored()).toEqual({ meals: 1, snack: false });
  });

  it('own grams: whole numbers, a wrong one keeps the calculation, and the way back', async () => {
    const user = userEvent.setup();
    renderAt('/profile/portion');
    await openTray(user, /^Своя порция/);
    const field = screen.getByLabelText('Белки, г');
    expect(field).toHaveAttribute('placeholder', '40');
    await user.type(field, '49,6');
    await waitFor(() => expect(portions()).toEqual(['50', '20', '75']));
    expect(screen.queryByText(/Обычно хватает/)).toBeNull();
    expect(await stored()).toEqual({ meals: 3, snack: true, protein: 50 });

    await user.clear(field);
    await user.type(field, '501');
    expect(screen.getByText('Введите от 1 до 500 г, пока действует расчёт')).toBeInTheDocument();
    await waitFor(() => expect(portions()).toEqual(['40', '20', '75']));

    await user.click(screen.getByRole('radio', { name: '2' }));
    await user.clear(field);
    await user.type(field, '60');
    await user.click(screen.getByRole('button', { name: 'Вернуть расчёт' }));
    expect(field).toHaveValue('');
    await waitFor(async () => expect(await stored()).toEqual({ meals: 2, snack: true }));
    expect(portions()[0]).toBe('60'); // 144 / 2,5
  });

  it('the diary and the backup use the settings; editing the profile keeps them', async () => {
    const user = userEvent.setup();
    await db.log.put({
      id: 'e1',
      date: today,
      meal: 'lunch',
      snapshot: { name: 'Курица', per100g: { kcal: 200, protein: 31 } },
      grams: 100,
      createdAt: Date.now(),
    });
    renderAt('/');
    await openTray(user, /^Обед/);
    expect(await screen.findByText(/хорошая порция/)).toBeInTheDocument();
    cleanup();

    renderAt('/profile/portion');
    await openTray(user, /^Своя порция/);
    await user.type(screen.getByLabelText('Белки, г'), '60');
    await waitFor(async () => expect((await stored())?.protein).toBe(60));
    cleanup();

    renderAt('/profile/edit');
    await user.click(await screen.findByRole('button', { name: 'Сохранить' }));
    await screen.findByTestId('norm-kcal');
    cleanup();

    renderAt('/');
    await openTray(user, /^Обед/);
    expect(await screen.findByText(/ваша порция 60 г/)).toBeInTheDocument();

    const copy = parseBackup(JSON.stringify(await createBackup(db, __APP_VERSION__)));
    expect(copy.ok && copy.backup.data.profile[0]?.portion).toEqual({
      meals: 3,
      snack: true,
      protein: 60,
    });
  });
});
