// The app left open on the iPhone overnight: iOS resumes it without a reload.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from './App';
import { withoutStaleDay } from './useNewDay';
import { db } from '../lib/db/db';
import { saveProfileWithWeight, setWeight } from '../lib/db/profileRepo';
import foodsJson from '../../public/data/foods.ru.json?raw';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: () => Promise.resolve(),
  }),
}));

const EVENING = new Date(2026, 11, 21, 23, 30);
const MORNING = new Date(2026, 11, 22, 8, 15);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(EVENING);
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(foodsJson, { status: 200 })));
  await db.delete();
  await db.open();
  await setWeight(db, '2026-12-14', 81);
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
    '2026-12-21',
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  db.close();
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

function resumeAt(time: Date) {
  vi.setSystemTime(time);
  fireEvent(document, new Event('visibilitychange'));
}

async function quickAdd(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Калории'), '350');
  await user.click(screen.getByRole('button', { name: /^Записать в / }));
  await waitFor(async () => expect(await db.log.count()).toBe(1));
  return (await db.log.toArray())[0];
}

describe('left open overnight', () => {
  it('the diary shows the new day; food and water go to it', async () => {
    const user = userEvent.setup();
    renderAt('/');
    expect(await screen.findByText('21 декабря')).toBeInTheDocument();
    await screen.findByTestId('water-total');
    resumeAt(MORNING);
    expect(await screen.findByText('22 декабря')).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Добавить 250 мл воды' }));
    await waitFor(async () =>
      expect((await db.water.toArray()).map((w) => w.date)).toEqual(['2026-12-22']),
    );
    const main = screen.getByRole('main');
    // a new day begins with breakfast
    await user.click(await within(main).findByRole('link', { name: 'Записать завтрак' }));
    await user.click(await screen.findByRole('link', { name: 'Быстрая запись' }));
    expect((await quickAdd(user))?.date).toBe('2026-12-22');
    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
  });

  it('a screen opened for «today» in the evening switches too, typed text stays', async () => {
    const user = userEvent.setup();
    renderAt('/quick?date=2026-12-21&meal=snack');
    await user.type(await screen.findByLabelText(/Что это/), 'Кофе');
    resumeAt(MORNING);
    expect(await quickAdd(user)).toMatchObject({ date: '2026-12-22', snapshot: { name: 'Кофе' } });
  });

  it('a day chosen on purpose stays and is named before saving', async () => {
    const user = userEvent.setup();
    renderAt('/quick?date=2026-12-19&meal=lunch');
    expect(await screen.findByTestId('day-note')).toHaveTextContent('суббота, 19 декабря');
    resumeAt(MORNING);
    expect((await quickAdd(user))?.date).toBe('2026-12-19');
  });

  it('after midnight it is still the same day, until six in the morning', async () => {
    const user = userEvent.setup();
    vi.setSystemTime(new Date(2026, 11, 22, 4, 10));
    renderAt('/');
    expect(await screen.findByText('21 декабря')).toBeInTheDocument();
    await user.click(await screen.findByRole('link', { name: 'Перекус: добавить продукт' }));
    await user.click(await screen.findByRole('link', { name: 'Быстрая запись' }));
    expect(screen.queryByTestId('day-note')).toBeNull();
    expect(await quickAdd(user)).toMatchObject({ date: '2026-12-21', meal: 'snack' });
    // written on its own day: no other date is named
    await user.click(await screen.findByRole('button', { name: 'Перекус: действия' }));
    expect(await screen.findByText(/Записано в 04:10/)).toBeInTheDocument();
  });

  it('the hour is chosen in «Профиль»: at midnight the new day comes at once', async () => {
    const user = userEvent.setup();
    vi.setSystemTime(new Date(2026, 11, 22, 1, 0));
    renderAt('/profile');
    await user.click(await screen.findByRole('button', { name: /^День заканчивается/ }));
    const hour = screen.getByRole('combobox', { name: 'День заканчивается' });
    expect(hour).toHaveDisplayValue('в 6:00');
    await user.selectOptions(hour, 'в полночь');
    await waitFor(async () => expect((await db.profile.get('me'))?.dayEndHour).toBe(0));
    await user.click(screen.getByRole('link', { name: 'Дневник' }));
    expect(await screen.findByText('22 декабря')).toBeInTheDocument();
  });

  it('a short break over the end of the day keeps the entry on its day', async () => {
    const user = userEvent.setup();
    vi.setSystemTime(new Date(2026, 11, 22, 5, 58));
    renderAt('/quick?date=2026-12-21&meal=snack');
    await screen.findByLabelText('Калории');
    resumeAt(new Date(2026, 11, 22, 6, 3));
    expect(await screen.findByTestId('day-note')).toHaveTextContent('вчера');
    expect((await quickAdd(user))?.date).toBe('2026-12-21');
  });

  it('morning weight is a new entry; replacing one can be undone', async () => {
    const user = userEvent.setup();
    renderAt('/stats?tab=weight');
    // the form was left open in the evening
    await user.click(await screen.findByRole('button', { name: 'Записать вес' }));
    const kg = screen.getByLabelText('Вес');
    resumeAt(MORNING);
    await waitFor(() => expect(screen.getByLabelText('Дата')).toHaveValue('2026-12-22'));
    await user.clear(kg);
    await user.type(kg, '79,4');
    await user.click(screen.getByRole('button', { name: 'Сохранить вес' }));
    expect(await screen.findByText(/Вес записан: 79,4 кг, сегодня/)).toBeInTheDocument();
    expect(await db.weights.get('2026-12-21')).toEqual({ date: '2026-12-21', kg: 80 });

    await user.click(await screen.findByRole('button', { name: 'Записать вес' }));
    const again = screen.getByLabelText('Вес');
    await user.clear(again);
    await user.type(again, '97,4');
    await user.click(screen.getByRole('button', { name: 'Сохранить вес' }));
    expect(await screen.findByText(/Вес заменён: 79,4 → 97,4 кг, сегодня/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await waitFor(async () =>
      expect(await db.weights.get('2026-12-22')).toEqual({ date: '2026-12-22', kg: 79.4 }),
    );
  });
});

describe('withoutStaleDay', () => {
  it('drops only the date of the session, together with its meal', () => {
    expect(withoutStaleDay('?date=2026-12-21&meal=snack&barcode=1', '2026-12-21')).toBe(
      '?barcode=1',
    );
    expect(withoutStaleDay('?date=2026-12-21', '2026-12-21')).toBe('');
    expect(withoutStaleDay('?date=2026-12-20', '2026-12-21')).toBeUndefined();
    expect(withoutStaleDay('?p=2026-12', '2026-12-21')).toBeUndefined();
  });
});

it('the food base that arrives after the app is closed touches nothing', async () => {
  let arrive: (r: Response) => void = () => undefined;
  const fetched = vi.fn(() => new Promise<Response>((resolve) => (arrive = resolve)));
  vi.stubGlobal('fetch', fetched);
  const { unmount } = renderAt('/');
  await waitFor(() => expect(fetched).toHaveBeenCalled());
  unmount();
  const removed = vi.spyOn(window, 'removeEventListener');
  arrive(new Response(foodsJson, { status: 200 }));
  await waitFor(async () => expect(await db.foods.count()).toBeGreaterThan(0));
  await new Promise((r) => setTimeout(r, 300));
  expect(removed.mock.calls.filter(([type]) => type === 'online')).toEqual([]);
  removed.mockRestore();
});
