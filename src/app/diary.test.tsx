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
/** «⋯» after the name of a meal: its rare actions. */
const mealMenu = async (user: ReturnType<typeof userEvent.setup>, title: string) => {
  await user.click(await screen.findByRole('button', { name: `${title}: действия` }));
  return screen.findByRole('menu');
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
    expect(words('Жиры')).toHaveTextContent('на 19 г больше');
    expect(within(words('Жиры')).getByTestId('bar')).toHaveStyle({ width: '100%' });
    expect(words('Углеводы')).toHaveTextContent('ещё 14 г');
    expect(within(answer).getByText(/^съедено/)).toHaveTextContent('съедено 108 %');
    // dinner is written, breakfast too: lunch was left out
    expect(screen.getByRole('link', { name: 'Записать перекус' })).toBeInTheDocument();
    expect(screen.getByText('не записан')).toBeInTheDocument();
  });

  it('an empty day: the whole row of a meal opens «Добавить», no menu, no sums of nothing', async () => {
    renderAt('/');
    expect(await screen.findByTestId('balance')).toHaveTextContent('2 150');
    // by the list, whatever the clock says; the disc of the bar offers the same
    expect(screen.getByRole('link', { name: 'Записать завтрак' })).toHaveAttribute(
      'href',
      `/add?date=${TODAY}&meal=breakfast`,
    );
    expect(screen.queryByText(/^съедено/)).not.toBeInTheDocument();
    expect(screen.queryByText('За день')).not.toBeInTheDocument();
    for (const [name, meal] of [
      ['Добавить', 'breakfast'],
      ['Завтрак: добавить продукт', 'breakfast'],
      ['Перекус: добавить продукт', 'snack'],
      ['Ужин: добавить продукт', 'dinner'],
    ] as const) {
      expect(screen.getByRole('link', { name })).toHaveAttribute(
        'href',
        `/add?date=${TODAY}&meal=${meal}`,
      );
    }
    expect(screen.queryByRole('button', { name: /: действия$/ })).not.toBeInTheDocument();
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

describe('a meal and its menu', () => {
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
    const menu = await mealMenu(user, 'Завтрак');
    expect(within(menu).getByText(/^Записано в 08:20/)).toHaveTextContent(
      'Записано в 08:20. Белка 25 г: хорошая порция',
    );
    await user.click(within(menu).getByRole('menuitem', { name: 'Копировать на другой день' }));
    const date = screen.getByLabelText('Завтрак: копировать на дату');
    expect(date).not.toHaveFocus();
    expect(date).toHaveValue('2026-12-24');
    fireEvent.change(date, { target: { value: '2026-12-26' } });
    await user.click(screen.getByRole('button', { name: 'Копировать' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Скопировано записей: 2');
    expect(await namesOn('2026-12-26')).toEqual([
      ['breakfast', 'Овсянка'],
      ['breakfast', 'Кофе'],
    ]);
    expect(date).not.toBeInTheDocument(); // the form has closed
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await waitFor(async () => expect(await namesOn('2026-12-26')).toEqual([]));
  });

  it('one action in sight; sets and quick entry are on «Добавить» for the same meal', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(
      await screen.findByRole('link', {
        name: (n) => (
          n.includes('продукт') && console.log(JSON.stringify(n)),
          n === 'Добавить продукт в завтрак'
        ),
      }),
    );
    expect(await screen.findByRole('radio', { name: 'Завтрак' })).toBeChecked();
    const at = `?date=${TODAY}&meal=breakfast`;
    expect(screen.getByRole('link', { name: 'Наборы' })).toHaveAttribute('href', `/sets${at}`);
    expect(screen.getByRole('link', { name: 'Быстрая запись' })).toHaveAttribute(
      'href',
      `/quick${at}`,
    );
  });

  it('«Добавить как вчера» adds to a meal that has foods already; says so if there was nothing', async () => {
    const user = userEvent.setup();
    await db.log.add(food(TODAY, 'lunch', 'Суп', { kcal: 210 }));
    renderAt('/');
    await mealMenu(user, 'Завтрак');
    await user.click(screen.getByRole('menuitem', { name: 'Добавить как вчера' }));
    expect(await screen.findByText('Омлет')).toBeInTheDocument();
    expect(await namesOn(TODAY)).toHaveLength(4);
    await mealMenu(user, 'Обед');
    await user.click(screen.getByRole('menuitem', { name: 'Добавить как вчера' }));
    expect(await screen.findByText('Накануне в «Обед» ничего не было')).toBeInTheDocument();
    expect(await namesOn(TODAY)).toHaveLength(4);
  });

  it('a finger that scrolls the page from the name opens nothing; a tap outside only closes the menu', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const name = await screen.findByRole('button', { name: 'Завтрак: действия' });
    fireEvent.pointerDown(name, { button: 0, pointerType: 'touch' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await mealMenu(user, 'Завтрак');
    const sheet = document.querySelector('body > .fixed.inset-0');
    if (!sheet) throw new Error('no sheet under the menu');
    await user.click(sheet);
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
    // from a keyboard
    name.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menu')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(name).toHaveFocus();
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
    await waitFor(() => expect(add()).toHaveAttribute('href', `/add?date=${TODAY}&meal=breakfast`));
    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    expect(await screen.findByRole('heading', { name: 'Вчера' })).toBeInTheDocument();
    await user.click(add());
    expect(await screen.findByRole('radio', { name: 'Завтрак' })).toBeChecked();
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
    await waitFor(() =>
      expect(add()).toHaveAttribute('href', `/add?date=${TODAY}&meal=breakfast`),
    );
  });
});
