// The diary of the «Пульт» design: water, trays, the day over the limit, an empty day, the day that goes along.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from './App';
import { db } from '../lib/db/db';
import { saveProfileWithWeight } from '../lib/db/profileRepo';
import { addWater } from '../lib/db/waterRepo';
import type { LogEntry, Meal, Nutrients } from '../lib/db/types';
import foodsJson from '../../public/data/foods.ru.json?raw';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: () => Promise.resolve(),
  }),
}));

const TODAY = '2026-12-23';
const YESTERDAY = '2026-12-22';

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 23, 16, 40));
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
      overrides: { kcal: 2150, protein: 140, fat: 70, carbs: 240 },
      waterGoalMl: 2250,
    },
    87.5,
    TODAY,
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

let made = 0;
const food = (
  date: string,
  meal: Meal,
  name: string,
  per100g: Nutrients,
  extra: Partial<LogEntry> = {},
): LogEntry => ({
  id: `f${++made}`,
  date,
  meal,
  snapshot: { name, per100g },
  grams: 100,
  createdAt: new Date(2026, 11, 23, 8, 20).getTime() + made,
  ...extra,
});

const tray = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  const heading = await screen.findByRole('heading', { name: new RegExp(`^${name}`) });
  await user.click(within(heading).getByRole('button'));
};
const namesOn = async (date: string) =>
  (await db.log.where('date').equals(date).sortBy('createdAt')).map((e) => [
    e.meal,
    e.snapshot.name,
  ]);

describe('water row', () => {
  const plus = () => screen.getByRole('button', { name: 'Добавить 250 мл воды' });
  const total = (text: string) =>
    waitFor(() => expect(screen.getByTestId('water-total')).toHaveTextContent(text));

  it('two quick presses are two glasses, no message lies under the finger', async () => {
    renderAt('/');
    await total('0 из 2 250 мл');
    fireEvent.click(plus());
    fireEvent.click(plus());
    await total('500 из 2 250 мл');
    expect((await db.water.toArray()).map((w) => [w.date, w.ml])).toEqual([
      [TODAY, 250],
      [TODAY, 250],
    ]);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Отменить' })).not.toBeInTheDocument();
  });

  it('the arrow back takes back the presses of this visit only, then its place is dead', async () => {
    await addWater(db, TODAY, 500, 1);
    renderAt('/');
    await total('500 из');
    const undo = () => screen.queryByRole('button', { name: /^Убрать последние/ });
    expect(undo()).not.toBeInTheDocument(); // older water: only in the tray

    fireEvent.click(plus());
    const arrow = screen.getByRole('button', { name: 'Убрать последние 250 мл' });
    fireEvent.click(arrow);
    fireEvent.click(arrow); // one press too many takes nothing more
    expect(arrow).toBeInTheDocument();
    expect(undo()).not.toBeInTheDocument();
    await total('500 из');
    await waitFor(async () => expect((await db.water.toArray()).map((w) => w.ml)).toEqual([500]));
    await waitFor(() => expect(arrow).not.toBeInTheDocument());
  });

  it('older water is taken back in the tray, «Отменить» returns it', async () => {
    const user = userEvent.setup();
    await addWater(db, TODAY, 250, 1);
    await addWater(db, TODAY, 330, 2);
    renderAt('/');
    await total('580 из');
    await user.click(screen.getByRole('button', { name: /^Вода/ }));
    expect(screen.getByLabelText('Своё количество воды, мл')).not.toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Убрать последние 330 мл' }));
    await total('250 из');
    expect(screen.queryByLabelText('Своё количество воды, мл')).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Отменить' }));
    await total('580 из');
  });

  it('the goal is met: a check, «+250» stays; another day has its own water', async () => {
    const user = userEvent.setup();
    await addWater(db, TODAY, 2250, 1);
    renderAt('/');
    expect(await screen.findByRole('button', { name: /^Вода.*норма есть/ })).toBeInTheDocument();
    fireEvent.click(plus());
    await total('2 500 из');
    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    await total('0 из');
    // the presses of another day are not this visit
    expect(screen.queryByRole('button', { name: /^Убрать последние/ })).not.toBeInTheDocument();
    fireEvent.click(plus());
    await waitFor(async () =>
      expect((await db.water.where('date').equals(YESTERDAY).toArray()).map((w) => w.ml)).toEqual([
        250,
      ]),
    );
  });
});

describe('the day in words', () => {
  it('over the limit: the answer is red, fat says how much more, more protein is fine', async () => {
    await db.log.bulkAdd([
      food(TODAY, 'breakfast', 'Омлет', { kcal: 1318, protein: 151, fat: 30, carbs: 26 }),
      food(TODAY, 'dinner', 'Паста', { kcal: 1000, protein: 0, fat: 59, carbs: 200 }),
    ]);
    renderAt('/');
    const answer = await screen.findByRole('region', { name: 'Перебор, ккал' });
    expect(within(answer).getByTestId('balance')).toHaveTextContent('+168');
    expect(within(answer).getByTestId('balance')).toHaveClass('text-danger');
    expect(within(answer).getByText(/^сверх/)).toHaveTextContent('сверх 2 150');
    const macros = screen.getByRole('region', { name: 'Белки, жиры, углеводы' });
    const words = (t: string) => within(macros).getByText(t).closest('li') as HTMLElement;
    expect(words('Белки')).toHaveTextContent('норма есть, +11 г');
    expect(words('Белки').querySelector('.more')).toBeNull();
    expect(words('Жиры')).toHaveTextContent('на 19 г больше');
    expect(words('Жиры').querySelector('.more')).not.toBeNull();
    expect(words('Углеводы')).toHaveTextContent('ещё 14 г');
    // the numbers of the meals stand in the legend
    expect(screen.getByRole('button', { name: /^Завтрак, 1\s318 ккал/ })).toBeInTheDocument();
    // dinner is written, breakfast too, the time of lunch is over
    expect(screen.getByRole('link', { name: 'Записать перекус' })).toBeInTheDocument();
    expect(screen.getByText('не записан')).toBeInTheDocument();
  });

  it('an empty day: every meal can be added from its cell and from its tray, no sums of nothing', async () => {
    const user = userEvent.setup();
    renderAt('/');
    expect(await screen.findByTestId('balance')).toHaveTextContent('2 150');
    expect(screen.getByRole('link', { name: 'Записать ужин' })).toHaveAttribute(
      'href',
      `/add?date=${TODAY}&meal=dinner`,
    );
    expect(screen.getByRole('link', { name: 'Обед, записей нет. Добавить' })).toHaveAttribute(
      'href',
      `/add?date=${TODAY}&meal=lunch`,
    );
    expect(screen.queryByText('За день')).not.toBeInTheDocument();
    await tray(user, 'Перекус');
    expect(screen.getByRole('link', { name: 'Из набора' })).toHaveAttribute(
      'href',
      `/sets?date=${TODAY}&meal=snack`,
    );
    expect(screen.queryByRole('button', { name: /Очистить/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Повторить как вчера' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Накануне в «Перекус» ничего не было',
    );
  });

  it('no weight, no norm: says what was eaten and where to repair it', async () => {
    await db.weights.clear();
    await db.log.add(food(TODAY, 'lunch', 'Суп', { kcal: 210, protein: 17 }));
    renderAt('/');
    const answer = await screen.findByRole('region', { name: 'Съедено, ккал' });
    expect(within(answer).getByTestId('balance')).toHaveTextContent('210');
    expect(screen.getByRole('link', { name: 'Изменить данные' })).toHaveAttribute(
      'href',
      '/profile/edit',
    );
    expect(screen.queryByText(/^из [\s\d]+$/)).not.toBeInTheDocument();
  });

  it('entries without Б/Ж/У: the sum is not passed off as complete', async () => {
    await db.log.bulkAdd([
      food(TODAY, 'lunch', 'Суп', { kcal: 210, protein: 17, fat: 7, carbs: 19 }),
      food(TODAY, 'lunch', 'Кафе', { kcal: 600 }, { quick: true }),
    ]);
    renderAt('/');
    expect(await screen.findByText(/ещё до 123/)).toBeInTheDocument();
    expect(screen.getByText(/нет данных о БЖУ/)).toBeInTheDocument();
    expect(screen.getByText(/^быстрая/)).toBeInTheDocument();
  });
});

describe('trays', () => {
  beforeEach(async () => {
    await db.log.bulkAdd([
      food(TODAY, 'breakfast', 'Овсянка', { kcal: 255, protein: 22, fat: 8, carbs: 36.5 }),
      food(TODAY, 'breakfast', 'Кофе', { kcal: 52, protein: 2.8, fat: 0.4, carbs: 4.4 }),
      food(YESTERDAY, 'breakfast', 'Омлет', { kcal: 290 }),
    ]);
  });

  it('a meal: time and protein, foods in whole grams, copy to another date with undo', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const coffee = await screen.findByRole('link', { name: /^Кофе/ });
    expect(coffee).toHaveTextContent(/Б3Ж0,4У4$/);
    await tray(user, 'Завтрак');
    expect(screen.getByText(/^Записано в 08:20/)).toHaveTextContent(
      'Записано в 08:20. Белка 25 г: хорошая порция',
    );
    await user.click(screen.getByRole('button', { name: 'Копировать на другую дату' }));
    const date = screen.getByLabelText('Завтрак: копировать на дату');
    expect(date).toHaveValue('2026-12-24');
    fireEvent.change(date, { target: { value: '2026-12-26' } });
    await user.click(screen.getByRole('button', { name: 'Копировать' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Скопировано записей: 2');
    expect(await namesOn('2026-12-26')).toEqual([
      ['breakfast', 'Овсянка'],
      ['breakfast', 'Кофе'],
    ]);
    expect(screen.queryByText(/^Записано в/)).not.toBeInTheDocument(); // the tray has closed
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await waitFor(async () => expect(await namesOn('2026-12-26')).toEqual([]));
  });

  it('«Как вчера» adds to a meal that has foods already; quick entry and sets keep the meal', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await tray(user, 'Завтрак');
    const at = `?date=${TODAY}&meal=breakfast`;
    for (const [name, path] of [
      ['Добавить: Завтрак', '/add'],
      ['Из набора', '/sets'],
      ['Быстрая запись, только калории', '/quick'],
    ]) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', `${path}${at}`);
    }
    await user.click(screen.getByRole('button', { name: 'Повторить как вчера' }));
    expect(await screen.findByText('Омлет')).toBeInTheDocument();
    expect(await namesOn(TODAY)).toHaveLength(3);
  });

  it('«За день»: what was eaten, the norm, copying the whole day', async () => {
    const user = userEvent.setup();
    renderAt('/');
    expect(await screen.findByRole('heading', { name: /^За день.*307 ккал/ })).toBeInTheDocument();
    await tray(user, 'За день');
    expect(screen.getByText(/^Норма: белки 140/)).toHaveTextContent(
      'Норма: белки 140 г, жиры 70 г, углеводы 240 г',
    );
    await user.click(screen.getByRole('button', { name: 'Копировать день' }));
    expect(screen.getByLabelText('Весь день: копировать на дату')).toHaveValue('2026-12-24');
    await user.click(screen.getByRole('button', { name: 'Копировать' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Скопировано записей: 2 → Завтра');
    expect(await namesOn('2026-12-24')).toHaveLength(2);
  });
});

describe('the open day goes along', () => {
  it('«Добавить» in the bar opened from yesterday writes to yesterday', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const bar = await screen.findByRole('navigation', { name: 'Основная навигация' });
    const add = () => within(bar).getByRole('link', { name: 'Добавить' });
    expect(add()).toHaveAttribute('href', '/add'); // today needs no date
    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    expect(await screen.findByRole('heading', { name: 'Вчера' })).toBeInTheDocument();
    await user.click(add());
    expect(await screen.findByRole('radio', { name: 'Ужин' })).toBeChecked();
    expect(screen.getByLabelText('Записать за другой день')).toHaveValue(YESTERDAY);
    await user.click(await screen.findByRole('link', { name: 'Быстрая запись' }));
    expect(await screen.findByTestId('day-note')).toHaveTextContent('Запись на: вчера');
    await user.type(await screen.findByLabelText('Калории'), '350');
    await user.click(screen.getByRole('button', { name: /^Записать в / }));
    await waitFor(async () =>
      expect((await db.log.toArray()).map((e) => e.date)).toEqual([YESTERDAY]),
    );
    expect(await screen.findByRole('heading', { name: 'Вчера' })).toBeInTheDocument();
    // «Дневник» opens today again, and so does «Добавить»
    await user.click(within(bar).getByRole('link', { name: 'Дневник' }));
    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
    expect(add()).toHaveAttribute('href', '/add');
  });
});
