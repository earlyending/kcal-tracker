import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from './App';
import { db } from '../lib/db/db';
import { saveProfileWithWeight } from '../lib/db/profileRepo';
import { addDays, formatLongDate, localDateString } from '../lib/date';
import { addQuickEntry } from '../lib/db/diaryRepo';
import { formatGrouped } from '../lib/format';
import { weekDates } from '../lib/nutrition/stats';
import { computeNorms } from '../lib/nutrition/norms';
import type { Profile } from '../lib/nutrition/types';
// Served from public/ as a raw string (Vite `?raw`)
import foodsJson from '../../public/data/foods.ru.json?raw';

// The service worker does not exist in tests.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: () => Promise.resolve(),
  }),
}));

// The app fetches the bundled food base; serve the real file from public/.
// Open Food Facts requests go to `offAnswer`, set per test.
let offAnswer: (url: string) => Promise<Response>;
beforeEach(() => {
  offAnswer = () => Promise.reject(new Error('OFF must not be called in this test'));
  vi.stubGlobal('fetch', (url: string) =>
    url.includes('foods.ru.json')
      ? Promise.resolve(new Response(foodsJson, { status: 200 }))
      : offAnswer(url),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

// OCR runs only in a real browser; tests feed the recognised text directly.
let ocrText = '';
vi.mock('../features/foods/ocr', () => ({
  recognizeImage: () => Promise.resolve(ocrText),
}));

/** Birth date that makes the person exactly `years` old today (birthday 10 days ago). */
function birthDateForAge(years: number): string {
  const now = new Date();
  return localDateString(new Date(now.getFullYear() - years, now.getMonth(), now.getDate() - 10));
}

// NUTRITION_MATH.md example: man, 30 y, 180 cm, 80 kg, moderate, lose 0.5 → 2210 / 144 / 64 / 265
const example: Profile = {
  sex: 'male',
  birthDate: birthDateForAge(30),
  heightCm: 180,
  activity: 'moderate',
  goal: 'lose',
  rateKgPerWeek: 0.5,
};

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

/** The norm of the day stands beside the answer: «Осталось 962 из 2 150». */
const findNorm = (kcal: string) => screen.findAllByText(new RegExp(`^(из|сверх) ${kcal}$`));
/** The tray of the day, of the norm, of the copy opens from its name. */
async function openTray(user: ReturnType<typeof userEvent.setup>, name: string) {
  const heading = await screen.findByRole('heading', { name: new RegExp(`^${name}`) });
  await user.click(within(heading).getByRole('button'));
}
/** «⋯» after the name of a meal, then one of its actions. */
async function mealAction(user: ReturnType<typeof userEvent.setup>, meal: string, action: string) {
  await user.click(await screen.findByRole('button', { name: `${meal}: действия` }));
  await user.click(await screen.findByRole('menuitem', { name: action }));
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

afterEach(() => {
  // Unmount first: live queries of a still-mounted screen would fail on a closed database
  cleanup();
  db.close();
});

describe('first launch (onboarding)', () => {
  it('walks through 3 steps and shows the calculated norm in the diary', async () => {
    const user = userEvent.setup();
    renderAt('/');

    expect(await screen.findByRole('heading', { name: 'О себе' })).toBeInTheDocument();
    expect(screen.getByText(/Добавьте Tracker на экран «Домой»/)).toBeInTheDocument();

    // Step 1: empty form shows errors and does not advance
    await user.click(screen.getByRole('button', { name: 'Дальше' }));
    expect(screen.getByText('Выберите пол')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'О себе' })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Мужской' }));
    fireEvent.change(screen.getByLabelText('Дата рождения'), {
      target: { value: example.birthDate },
    });
    await user.type(screen.getByLabelText('Рост'), '180');
    await user.type(screen.getByLabelText('Вес'), '80');
    await user.click(screen.getByRole('button', { name: 'Дальше' }));

    // Step 2
    expect(screen.getByRole('heading', { name: 'Активность' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Умеренная/ }));
    await user.click(screen.getByRole('button', { name: 'Дальше' }));

    // Step 3
    expect(screen.getByRole('heading', { name: 'Цель' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Похудеть' }));
    expect(screen.getByText(/0,5 кг в неделю/)).toBeInTheDocument();
    expect(screen.getByText(/−550 ккал в день/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Рассчитать норму' }));

    // Saved → main app with the norm
    expect(await screen.findByTestId('balance')).toHaveTextContent('2 210');
    expect(await findNorm('2 210')).toHaveLength(1);
    const macros = screen.getByRole('region', { name: 'Белки, жиры, углеводы' });
    expect(
      within(macros)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Белкиещё 144\u00a0г', 'Жирыещё 64\u00a0г', 'Углеводыещё 265\u00a0г']);
    expect(await db.weights.toArray()).toEqual([{ date: localDateString(), kg: 80 }]);
  });

  it('accepts a comma in the weight', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(await screen.findByRole('radio', { name: 'Женский' }));
    fireEvent.change(screen.getByLabelText('Дата рождения'), {
      target: { value: birthDateForAge(25) },
    });
    await user.type(screen.getByLabelText('Рост'), '165');
    await user.type(screen.getByLabelText('Вес'), '60,5');
    await user.click(screen.getByRole('button', { name: 'Дальше' }));
    expect(screen.getByRole('heading', { name: 'Активность' })).toBeInTheDocument();
  });
});

describe('with a saved profile', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });

  it('shows the five tabs and the norm on the diary', async () => {
    renderAt('/');
    expect(await findNorm('2 210')).toHaveLength(1);
    expect(screen.getByTestId('balance')).toHaveTextContent('2 210');
    const nav = screen.getByRole('navigation', { name: 'Основная навигация' });
    for (const label of ['Дневник', 'Добавить', 'Статистика', 'Деньги', 'Профиль']) {
      expect(nav).toHaveTextContent(label);
    }
  });

  it('profile explains every number', async () => {
    const user = userEvent.setup();
    renderAt('/profile');
    expect(await screen.findByTestId('norm-kcal')).toHaveTextContent('2 210');
    await openTray(user, 'Как посчитана норма');
    expect(
      await screen.findByText('Миффлин — Сан Жеор: 10×80 + 6,25×180 − 5×30 + 5 = 1780 ккал'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('2759 − 550 (0,5 кг/нед × 7700 / 7) = 2209 → округлено до 2210 ккал'),
    ).toBeInTheDocument();
    expect(screen.getByText('1,8 г × 80 кг = 144 г')).toBeInTheDocument();
    expect(screen.getByText('(2210 − 144×4 − 64×9) / 4 = 264,5 → 265 г')).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument(); // no warnings
  });

  it('manual kcal: badge, warning when too low, and «вернуть расчёт»', async () => {
    const user = userEvent.setup();
    renderAt('/profile/norms');
    const kcal = await screen.findByLabelText('Калории');
    expect(kcal).toHaveAttribute('placeholder', '2210');
    await user.type(kcal, '1400');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));

    expect(await screen.findByText('задана вручную')).toBeInTheDocument();
    expect(screen.getByTestId('norm-kcal')).toHaveTextContent('1 400');
    await openTray(user, 'Как посчитана норма');
    expect(screen.getByText('задано вручную (по расчёту было бы 2210 ккал)')).toBeInTheDocument();
    const warning = screen.getByRole('note');
    expect(within(warning).getByText(/ниже 1500 ккал/)).toBeInTheDocument();
    expect(within(warning).getByText(/ниже базового обмена \(1780 ккал\)/)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Настроить норму вручную/ }));
    await user.click(await screen.findByRole('button', { name: 'вернуть расчёт' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByTestId('norm-kcal')).toHaveTextContent('2 210');
    await openTray(user, 'Как посчитана норма');
    expect(screen.queryByText(/^задан[ао] вручную/)).not.toBeInTheDocument();
  });

  it('editing the weight records today’s weight and recalculates', async () => {
    const user = userEvent.setup();
    renderAt('/profile/edit');
    const weight = await screen.findByLabelText('Вес');
    await user.clear(weight);
    await user.type(weight, '90');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    // BMR 1880 × 1.55 = 2914 − 550 = 2364 → 2360; protein 1.8 × 90 = 162
    expect(await screen.findByTestId('norm-kcal')).toHaveTextContent('2 360');
    await openTray(user, 'Как посчитана норма');
    expect(screen.getByText('1,8 г × 90 кг = 162 г')).toBeInTheDocument();
    expect(await db.weights.count()).toBe(1); // same day → replaced
  });

  it('invalid edit is not saved', async () => {
    const user = userEvent.setup();
    renderAt('/profile/edit');
    const height = await screen.findByLabelText('Рост');
    await user.clear(height);
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(screen.getByText('Укажите рост')).toBeInTheDocument();
    expect((await db.profile.get('me'))?.heightCm).toBe(180);
  });

  it('diagnostics shows the storage line', async () => {
    renderAt('/profile/diagnostics');
    expect(await screen.findByText('Постоянное хранилище')).toBeInTheDocument();
  });

  it('redirects unknown addresses to the diary', async () => {
    renderAt('/nope');
    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
  });
});

describe('diary flow', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });

  it('search «гречка» → 150 g for lunch → diary shows kcal and «осталось»; delete + undo', async () => {
    const user = userEvent.setup();
    renderAt('/add?meal=lunch');

    const search = await screen.findByLabelText('Поиск продукта');
    // wait for the base import
    await screen.findByText(/В базе \d+ продуктов/, {}, { timeout: 5000 });
    await user.type(search, 'Гречка');
    // USDA 170685: buckwheat groats, 346 kcal / 100 g
    await user.click(await screen.findByRole('link', { name: /Гречка \(крупа, сухая\)/ }));

    const amount = await screen.findByLabelText('Сколько граммов');
    await user.clear(amount);
    await user.type(amount, '150');
    // 346 × 1.5 = 519
    expect(screen.getByText('519 ккал')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Записать в / }));

    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
    expect(await screen.findByText('Гречка (крупа, сухая)')).toBeInTheDocument();
    expect(screen.getByTestId('balance')).toHaveTextContent('1 691'); // 2210 − 519
    const [entry] = await db.log.toArray();
    expect(entry).toMatchObject({ meal: 'lunch', grams: 150, date: localDateString() });
    expect(entry?.snapshot.per100g.kcal).toBe(346);

    // Search now lists it under «Недавние»
    await user.click(
      screen.getByRole('link', { name: /^Гречка \(крупа, сухая\).*519\s?ккал.*150\sг/ }),
    );
    await user.click(await screen.findByRole('button', { name: 'Удалить' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Удалено: Гречка (крупа, сухая)');
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('2 210'));
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(await screen.findByText('Гречка (крупа, сухая)')).toBeInTheDocument();
    expect(await db.log.count()).toBe(1);
  });

  it('quick entry over the goal shows «Перебор» in red', async () => {
    const user = userEvent.setup();
    renderAt('/quick?meal=dinner');
    await user.click(await screen.findByRole('button', { name: 'Записать в ужин' }));
    expect(screen.getByText('Укажите калории')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Калории'), '2500');
    await user.click(screen.getByRole('button', { name: 'Записать в ужин' }));
    expect(await screen.findByText('Перебор, ккал')).toBeInTheDocument();
    const balance = screen.getByTestId('balance');
    expect(balance).toHaveTextContent('+290');
    expect(await findNorm('2 210')).not.toHaveLength(0);
    expect(balance).toHaveClass('text-danger');
    expect(screen.getByText(/нет данных о БЖУ/)).toBeInTheDocument();
  });

  it('«Как вчера» copies yesterday’s meal into an empty one; arrows change the day', async () => {
    const user = userEvent.setup();
    const today = localDateString();
    await db.log.add({
      id: 'y1',
      date: addDays(today, -1),
      meal: 'breakfast',
      snapshot: { name: 'Овсянка', per100g: { kcal: 370 } },
      grams: 50,
      createdAt: 1,
    });
    renderAt('/');
    const again = async () => {
      await user.click(await screen.findByRole('link', { name: /^Завтрак.*добавить продукт$/ }));
      await user.click(
        await screen.findByRole('button', { name: /^Записать в завтрак как вчера/ }),
      );
      expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
    };
    await again();
    expect(await screen.findByText('Овсянка')).toBeInTheDocument();
    expect(await db.log.where('date').equals(today).count()).toBe(1);

    // a mistaken copy can be undone; yesterday stays as it was
    await user.click(await screen.findByRole('button', { name: 'Отменить' }));
    await waitFor(async () => expect((await db.log.toArray()).map((e) => e.id)).toEqual(['y1']));
    await waitFor(() => expect(screen.queryByText('Овсянка')).not.toBeInTheDocument());
    await again();
    expect(await screen.findByText('Овсянка')).toBeInTheDocument();

    // «Очистить завтрак» empties the meal, «Отменить» brings it back
    await mealAction(user, 'Завтрак', 'Очистить завтрак');
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Очищено: Завтрак (1)'),
    );
    await waitFor(() => expect(screen.queryByText('Овсянка')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(await screen.findByText('Овсянка')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    expect(await screen.findByRole('heading', { name: 'Вчера' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вернуться к сегодня' }));
    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
  });

  it('moving an entry to another meal keeps its exact grams and its label', async () => {
    const user = userEvent.setup();
    const entry = {
      id: 'e1',
      date: localDateString(),
      meal: 'breakfast' as const,
      snapshot: { name: 'Молоко', per100g: { kcal: 60 } },
      grams: 257.55,
      amountLabel: '250 мл',
      createdAt: 1,
    };
    await db.log.add(entry);
    renderAt('/entry/e1');
    expect(await screen.findByLabelText('Граммы')).toHaveValue('257,6');
    await user.click(screen.getByRole('radio', { name: 'Ужин' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => expect(await db.log.get('e1')).toEqual({ ...entry, meal: 'dinner' }));
  });
});

describe('data page', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });

  it('«Сохранить копию» downloads a file and remembers the date', async () => {
    const user = userEvent.setup();
    const created: Blob[] = [];
    URL.createObjectURL = (blob: Blob) => {
      created.push(blob);
      return 'blob:test';
    };
    URL.revokeObjectURL = () => undefined;
    renderAt('/profile/data');
    expect(await screen.findByText(/ещё не было/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сохранить копию' }));
    expect(await screen.findByText(/Файл сохранён: tracker-backup-/)).toBeInTheDocument();
    // the date comes from a live query, a moment after the message
    await waitFor(() => expect(screen.queryByText(/ещё не было/)).not.toBeInTheDocument());
    const text = await (created[0] as Blob).text();
    expect(JSON.parse(text)).toMatchObject({ app: 'kcal-tracker', format: 5 });
  });

  it('restore: broken file is rejected, valid file replaces data after confirmation', async () => {
    const user = userEvent.setup();
    renderAt('/profile/data');
    const input = await screen.findByLabelText('Выбрать файл копии…');

    await user.upload(input, new File(['{oops'], 'bad.json', { type: 'application/json' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('не удалось прочитать JSON');

    const backup = {
      app: 'kcal-tracker',
      format: 1,
      exportedAt: '2026-12-01T10:00:00.000Z',
      data: {
        profile: [{ ...example, id: 'me', updatedAt: 1 }],
        settings: [],
        weights: [{ date: '2026-12-01', kg: 79 }],
        foods: [],
        recipes: [],
        log: [
          {
            id: 'r1',
            date: localDateString(),
            meal: 'lunch',
            snapshot: { name: 'Из копии', per100g: { kcal: 500 } },
            grams: 100,
            createdAt: 1,
          },
        ],
      },
    };
    await user.upload(
      input,
      new File([JSON.stringify(backup)], 'ok.json', { type: 'application/json' }),
    );
    expect(await screen.findByTestId('restore-table')).toHaveTextContent('Записи дневника01');
    await user.click(screen.getByRole('button', { name: 'Заменить данные' }));
    expect(await screen.findByText('Из копии')).toBeInTheDocument();
    expect(await db.weights.toArray()).toEqual([{ date: '2026-12-01', kg: 79 }]);
  });
});

describe('barcode and Open Food Facts', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });
  const json = (body: unknown, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(body), { status }));

  it('typed barcode → OFF product card → diary; second time from the phone without network', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    offAnswer = (url) => {
      calls.push(url);
      return json({
        status: 'success',
        product: {
          code: '3017624010701',
          product_name: 'Nutella',
          brands: 'Ferrero',
          serving_quantity: 15,
          serving_size: '15 g',
          nutriments: {
            'energy-kcal_100g': 539,
            proteins_100g: 6.3,
            fat_100g: 30.9,
            carbohydrates_100g: 57.5,
          },
        },
      });
    };
    renderAt('/scan?meal=breakfast');
    await user.type(await screen.findByLabelText('Ввести цифры под штрихкодом'), '3017624010702');
    await user.click(screen.getByRole('button', { name: 'Найти' }));
    expect(screen.getByText(/Проверьте цифры/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Ввести цифры под штрихкодом'));
    await user.type(screen.getByLabelText('Ввести цифры под штрихкодом'), '3017624010701');
    await user.click(screen.getByRole('button', { name: 'Найти' }));

    expect(await screen.findByRole('heading', { name: 'Nutella' })).toBeInTheDocument();
    expect(screen.getByText(/Open Food Facts \(ODbL\)/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Порции' }));
    expect(screen.getByLabelText('Порция')).toHaveDisplayValue(/порция: 15 g/);
    // 1 × 15 g × 539 / 100 = 80.85 → 81
    expect(screen.getByText('81 ккал')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Записать в / }));
    // the first-run food base import may still hold the foods table: wait for the diary itself
    expect(
      await screen.findByRole('heading', { name: 'Сегодня' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Nutella', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('/api/v3/product/3017624010701');

    // Offline: the product is already on the phone
    offAnswer = () => Promise.reject(new TypeError('Load failed'));
    renderAt('/barcode/3017624010701');
    expect(await screen.findAllByRole('heading', { name: 'Nutella' })).not.toHaveLength(0);
  });

  it('not found → own product with the barcode → found by barcode next time', async () => {
    const user = userEvent.setup();
    offAnswer = () => json({ status: 'failure', result: { id: 'product_not_found' } }, 404);
    renderAt('/barcode/4601674085292');
    expect(await screen.findByText('Товар не найден в Open Food Facts')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Создать свой продукт' }));

    expect(await screen.findByLabelText('Штрихкод (необязательно)')).toHaveValue('4601674085292');
    await user.click(screen.getByRole('button', { name: 'Сохранить продукт' }));
    expect(screen.getByText('Укажите название')).toBeInTheDocument();
    expect(screen.getByText('Укажите калории')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Название'), 'Кетчуп домашний');
    await user.type(screen.getByLabelText('Калории'), '93');
    await user.type(screen.getByLabelText('Углеводы'), '22,5');
    await user.click(screen.getByRole('button', { name: 'Сохранить продукт' }));

    expect(await screen.findByRole('heading', { name: 'Кетчуп домашний' })).toBeInTheDocument();
    expect(screen.getByText('Свой продукт.')).toBeInTheDocument();
    const [food] = await db.foods.where('barcode').equals('4601674085292').toArray();
    expect(food).toMatchObject({ source: 'custom', per100g: { kcal: 93, carbs: 22.5 } });
    expect(food?.per100g.protein).toBeUndefined(); // empty field = no data

    offAnswer = () => Promise.reject(new Error('must not be called'));
    renderAt('/barcode/4601674085292');
    expect(await screen.findAllByRole('heading', { name: 'Кетчуп домашний' })).not.toHaveLength(0);
  });

  it('search button asks OFF only on tap and opens a result', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    offAnswer = (url) => {
      calls.push(url);
      return json({
        count: 42,
        hits: [
          {
            code: '4607001771111',
            product_name: 'Йогурт клубничный',
            brands: ['xx:Простоквашино'],
            nutriments: { 'energy-kcal_100g': 90, proteins_100g: 3 },
          },
          { code: '4607001772222', product_name: 'Йогурт без данных', nutriments: {} },
        ],
      });
    };
    renderAt('/add');
    await screen.findByText(/В базе \d+ продуктов/, {}, { timeout: 5000 });
    await user.type(screen.getByLabelText('Поиск продукта'), 'йогурт клубничный');
    expect(calls).toHaveLength(0); // no search-as-you-type
    await user.click(
      await screen.findByRole('button', { name: /Искать «йогурт клубничный» в Open Food Facts/ }),
    );
    expect(await screen.findByText('Open Food Facts: показано 2 из 42')).toBeInTheDocument();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('search.openfoodfacts.org');
    expect(screen.getByText('нет калорий')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Йогурт клубничный/ }));
    expect(await screen.findByRole('heading', { name: 'Йогурт клубничный' })).toBeInTheDocument();
    expect(screen.getByText(/Простоквашино, штрихкод 4607001771111/)).toBeInTheDocument();
  });

  it('OFF error is shown with «Повторить»', async () => {
    offAnswer = () => Promise.reject(new TypeError('Load failed'));
    renderAt('/barcode/4601674085292');
    expect(await screen.findByRole('alert')).toHaveTextContent('Нет связи с сервером');
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument();
  });
});

describe('own products (phase 5)', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });

  it('screenshot per portion → fields filled → saved per 100 g with «1 порция»', async () => {
    const user = userEvent.setup();
    ocrText = 'На порцию (250 г)\n310 ккал\nБелки 18 г\nЖиры 12 г\nУглеводы 30 г';
    renderAt('/food/new?meal=lunch');
    await user.type(await screen.findByLabelText('Название'), 'Паста с курицей');
    await user.type(screen.getByLabelText('Магазин или марка (необязательно)'), 'ВкусВилл');
    await user.upload(
      screen.getByLabelText('Распознать скриншот или фото'),
      new File(['x'], 'shot.png', { type: 'image/png' }),
    );
    expect(
      await screen.findByText(/Заполнено: калории, белки, жиры, углеводы/),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'На порцию' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByLabelText('Вес порции')).toHaveValue('250');
    expect(screen.getByLabelText('Калории')).toHaveValue('310');
    await user.click(screen.getByRole('button', { name: 'Сохранить продукт' }));

    expect(await screen.findByRole('heading', { name: 'Паста с курицей' })).toBeInTheDocument();
    const [food] = await db.foods.where('source').equals('custom').toArray();
    // 310 × 100 / 250 = 124; 18 × 100 / 250 = 7,2
    expect(food).toMatchObject({
      brand: 'ВкусВилл',
      per100g: { kcal: 124, protein: 7.2, fat: 4.8, carbs: 12 },
      servings: [{ label: '1 порция', grams: 250 }],
    });
  });

  it('pasted text fills the form; nothing found → clear message', async () => {
    const user = userEvent.setup();
    renderAt('/food/new');
    await user.click(await screen.findByRole('button', { name: 'Вставить текст' }));
    await user.type(screen.getByLabelText('Текст с КБЖУ'), 'просто текст');
    await user.click(screen.getByRole('button', { name: 'Заполнить из текста' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Не нашёл чисел КБЖУ');
    await user.clear(screen.getByLabelText('Текст с КБЖУ'));
    await user.type(
      screen.getByLabelText('Текст с КБЖУ'),
      'на 100 г: белки 9 г, жиры 7,1 г, углеводы 18,4 г, 175 ккал',
    );
    await user.click(screen.getByRole('button', { name: 'Заполнить из текста' }));
    expect(screen.getByLabelText('Калории')).toHaveValue('175');
    expect(screen.getByLabelText('Жиры')).toHaveValue('7,1');
  });

  it('edit, delete with undo, «Мои продукты»; diary history keeps its numbers', async () => {
    const user = userEvent.setup();
    await db.foods.put({
      id: 'custom-a',
      source: 'custom',
      name: 'Сырники ВВ',
      brand: 'ВкусВилл',
      per100g: { kcal: 220, protein: 14, fat: 10, carbs: 18 },
      servings: [{ label: '1 упаковка', grams: 300 }],
      updatedAt: 1,
    });
    renderAt('/foods');
    await user.click(await screen.findByRole('link', { name: 'Изменить: Сырники ВВ' }));
    const kcal = await screen.findByLabelText('Калории');
    expect(screen.getByLabelText('Вес упаковки (необязательно)')).toHaveValue('300');
    await user.clear(kcal);
    await user.type(kcal, '230');
    await user.click(screen.getByRole('button', { name: 'Сохранить продукт' }));
    expect(await screen.findByRole('heading', { name: 'Сырники ВВ' })).toBeInTheDocument();
    expect((await db.foods.get('custom-a'))?.per100g.kcal).toBe(230);

    await user.click(screen.getByRole('link', { name: 'Изменить продукт' }));
    await user.click(await screen.findByRole('button', { name: 'Действия с продуктом' }));
    expect(await screen.findByText(/Записи в дневнике не изменятся/)).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Удалить продукт' }));
    expect(await screen.findByRole('heading', { name: 'Мои продукты' })).toBeInTheDocument();
    expect(await db.foods.get('custom-a')).toBeUndefined();
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(await screen.findByText('Сырники ВВ')).toBeInTheDocument();
  });

  it('«Сделать своим» copies a base product into an editable own one', async () => {
    const user = userEvent.setup();
    await db.foods.put({
      // an OFF product (local-base rows would be replaced by the base import running meanwhile)
      id: 'off-1',
      source: 'off',
      name: 'Творог 5%',
      per100g: { kcal: 121, protein: 17.2, fat: 5, carbs: 1.8 },
      servings: [],
      updatedAt: 1,
    });
    renderAt('/food/off-1');
    await user.click(await screen.findByRole('link', { name: 'Сделать свою копию' }));
    expect(await screen.findByLabelText('Название')).toHaveValue('Творог 5% (моё)');
    expect(screen.getByLabelText('Белки')).toHaveValue('17,2');
    await user.click(screen.getByRole('button', { name: 'Сохранить продукт' }));
    expect(await screen.findByRole('heading', { name: 'Творог 5% (моё)' })).toBeInTheDocument();
    expect(await db.foods.where('source').equals('custom').count()).toBe(1);
    expect((await db.foods.get('off-1'))?.name).toBe('Творог 5%'); // original untouched
  });
});

describe('quick delete (swipe and «⋯»)', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });

  function swipeLeft(el: Element) {
    fireEvent.touchStart(el, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(el, { touches: [{ clientX: 250, clientY: 102 }] });
    fireEvent.touchMove(el, { touches: [{ clientX: 180, clientY: 103 }] });
    fireEvent.touchEnd(el, { changedTouches: [{ clientX: 180, clientY: 103 }] });
  }

  it('diary: swipe left on an entry → «Удалить», the day does not change; undo works', async () => {
    const user = userEvent.setup();
    await db.log.add({
      id: 'e1',
      date: localDateString(),
      meal: 'lunch',
      snapshot: { name: 'Борщ', per100g: { kcal: 50 } },
      grams: 300,
      createdAt: 1,
    });
    renderAt('/');
    await screen.findByText('Борщ');
    swipeLeft(screen.getByTestId('swipe-row'));
    expect(screen.getByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Удалить: Борщ' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Удалено: Борщ');
    await waitFor(() => expect(screen.queryByText('Борщ')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(await screen.findByText('Борщ')).toBeInTheDocument();
  });

  it('a short or vertical move does not open the button', async () => {
    await db.log.add({
      id: 'e1',
      date: localDateString(),
      meal: 'lunch',
      snapshot: { name: 'Борщ', per100g: { kcal: 50 } },
      grams: 300,
      createdAt: 1,
    });
    renderAt('/');
    await screen.findByText('Борщ');
    const row = screen.getByTestId('swipe-row');
    fireEvent.touchStart(row, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 296, clientY: 160 }] });
    fireEvent.touchEnd(row, { changedTouches: [{ clientX: 296, clientY: 160 }] });
    expect(screen.queryByRole('button', { name: 'Удалить: Борщ' })).not.toBeInTheDocument();
    swipeLeft(row);
    fireEvent.touchStart(row, { touches: [{ clientX: 180, clientY: 100 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 290, clientY: 100 }] }); // swipe back closes
    fireEvent.touchEnd(row, { changedTouches: [{ clientX: 290, clientY: 100 }] });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Удалить: Борщ' })).not.toBeInTheDocument(),
    );
  });

  it('my products: swipe to delete; product card «⋯» → delete', async () => {
    const user = userEvent.setup();
    const own = (id: string, name: string) => ({
      id,
      source: 'custom' as const,
      name,
      per100g: { kcal: 100 },
      servings: [],
      updatedAt: 1,
    });
    await db.foods.bulkPut([own('custom-a', 'Салат ВВ'), own('custom-b', 'Суп ВВ')]);
    renderAt('/foods');
    await screen.findByText('Салат ВВ');
    swipeLeft(screen.getAllByTestId('swipe-row')[0] as Element);
    await user.click(screen.getByRole('button', { name: 'Удалить: Салат ВВ' }));
    await waitFor(() => expect(screen.queryByText('Салат ВВ')).not.toBeInTheDocument());
    expect(await db.foods.get('custom-a')).toBeUndefined();

    await user.click(screen.getByText('Суп ВВ'));
    await user.click(await screen.findByRole('button', { name: 'Действия с продуктом' }));
    await user.click(screen.getByRole('menuitem', { name: 'Удалить продукт' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Удалён: Суп ВВ');
    expect(await db.foods.get('custom-b')).toBeUndefined();
  });
});

describe('day swipe zones', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });
  const swipe = (el: Element, from: number, to: number, dy = 0) => {
    fireEvent.touchStart(el, { touches: [{ clientX: from, clientY: 100 }] });
    fireEvent.touchMove(el, { touches: [{ clientX: (from + to) / 2, clientY: 100 + dy / 2 }] });
    fireEvent.touchEnd(el, { changedTouches: [{ clientX: to, clientY: 100 + dy }] });
  };

  it('a sloppy diagonal swipe inside a meal card never changes the day', async () => {
    await db.log.add({
      id: 'e1',
      date: localDateString(),
      meal: 'lunch',
      snapshot: { name: 'Борщ', per100g: { kcal: 50 } },
      grams: 300,
      createdAt: 1,
    });
    renderAt('/');
    await screen.findByText('Борщ');
    // first move is more vertical than sideways (row does not take it), still no day change
    swipe(screen.getByText('Борщ'), 300, 200, 30);
    swipe(screen.getByText('Обед'), 300, 150);
    expect(screen.getByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
  });

  it('an empty meal card lets the day swipe through', async () => {
    renderAt('/');
    await screen.findByRole('heading', { name: 'Сегодня' });
    swipe(await screen.findByText('Ужин'), 100, 250);
    expect(await screen.findByRole('heading', { name: 'Вчера' })).toBeInTheDocument();
  });

  it('swiping the top area still changes the day', async () => {
    renderAt('/');
    const title = await screen.findByRole('heading', { name: 'Сегодня' });
    swipe(title, 100, 250); // right → previous day
    expect(await screen.findByRole('heading', { name: 'Вчера' })).toBeInTheDocument();
  });
});

describe('recipes (phase 5)', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });

  it('new recipe: add ingredients, cooked weight, servings → card → diary', async () => {
    const user = userEvent.setup();
    renderAt('/recipe/new?meal=lunch');
    await waitFor(async () => expect(await db.foods.count()).toBeGreaterThan(400), {
      timeout: 5000,
    });
    await user.type(await screen.findByLabelText('Название'), 'Каша с маслом');
    await user.type(screen.getByLabelText('Добавить продукт в рецепт'), 'гречка варёная');
    await user.click(
      await screen.findByRole('button', { name: /Гречка варёная/ }, { timeout: 5000 }),
    );
    const g1 = screen.getByLabelText('Граммы: Гречка варёная');
    await user.clear(g1);
    await user.type(g1, '200');
    await user.type(screen.getByLabelText('Добавить продукт в рецепт'), 'масло сливочное');
    await user.click(await screen.findByRole('button', { name: /^Масло сливочное717/ }));
    const g2 = screen.getByLabelText('Граммы: Масло сливочное');
    await user.clear(g2);
    await user.type(g2, '10');
    await user.type(screen.getByLabelText('Порций'), '2');
    // USDA: buckwheat 92, butter 717 → 255,7 kcal over 210 g → 122 / 100 g, 128 per serving
    const foot = screen.getByTestId('form-foot');
    expect(foot).toHaveTextContent('Порция, 105 г128ккал');
    await user.click(screen.getByRole('button', { name: /^Итого/ }));
    expect(screen.getByText('Всё блюдо, 210 г').closest('tr')).toHaveTextContent('256');
    expect(screen.getByText(/Порция ≈ 105 г/).closest('tr')).toHaveTextContent('128');
    await user.click(screen.getByRole('button', { name: 'Сохранить рецепт' }));

    expect(await screen.findByRole('heading', { name: 'Каша с маслом' })).toBeInTheDocument();
    await user.click(await screen.findByText(/Состав \(2\)/));
    expect(screen.getByText('Гречка варёная')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Порции' }));
    await user.click(screen.getByRole('button', { name: /^Записать в / }));
    await screen.findByRole('heading', { name: 'Сегодня' });
    const [entry] = await db.log.toArray();
    expect(entry?.grams).toBe(105);
    expect(entry?.snapshot.name).toBe('Каша с маслом');
    expect(((entry?.snapshot.per100g.kcal ?? 0) * 105) / 100).toBeCloseTo(127.85, 5);
  });

  it('built-in recipes are searchable, marked, and can be copied', async () => {
    const user = userEvent.setup();
    renderAt('/add');
    await user.type(await screen.findByRole('searchbox'), 'борщ');
    await user.click(await screen.findByText('Борщ с говядиной', {}, { timeout: 5000 }));
    await user.click(await screen.findByText(/Состав \(8\)/));
    expect(screen.getByText(/Усреднённый рецепт/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Действия с продуктом' }));
    await user.click(
      screen.getByRole('menuitem', { name: 'Сделать своим рецептом (копия для правки)' }),
    );
    expect(await screen.findByLabelText('Название')).toHaveValue('Борщ с говядиной (мой)');
    expect(screen.getByLabelText('Граммы: Свёкла сырая')).toHaveValue('300');
    expect(screen.getByLabelText('Вес готового блюда')).toHaveValue('3450');
  });

  it('own recipe: swipe delete in the list, undo', async () => {
    const user = userEvent.setup();
    const { saveRecipe } = await import('../lib/db/recipeRepo');
    const saved = await saveRecipe(db, {
      name: 'Суп мамин',
      ingredients: [{ foodId: 'x', name: 'Картофель', per100g: { kcal: 77 }, grams: 300 }],
    });
    renderAt('/recipes');
    await screen.findByText('Суп мамин');
    const row = screen.getAllByTestId('swipe-row')[0] as Element;
    fireEvent.touchStart(row, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 250, clientY: 101 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 180, clientY: 101 }] });
    fireEvent.touchEnd(row, { changedTouches: [{ clientX: 180, clientY: 101 }] });
    await user.click(screen.getByRole('button', { name: 'Удалить: Суп мамин' }));
    await waitFor(() => expect(screen.queryByText('Суп мамин')).not.toBeInTheDocument());
    expect(await db.recipes.get(saved.sourceId ?? '')).toBeUndefined();
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(await screen.findByText('Суп мамин')).toBeInTheDocument();
  });
});

describe('sets «Наборы» (phase 5)', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });
  const entry = (id: string, name: string, kcal: number, grams: number, createdAt: number) => ({
    id,
    date: localDateString(),
    meal: 'breakfast' as const,
    snapshot: { name, per100g: { kcal } },
    grams,
    createdAt,
  });

  it('meal ⋯ → save as set → add it to lunch from «Добавить» in one tap → undo', async () => {
    const user = userEvent.setup();
    await db.log.bulkAdd([entry('e1', 'Овсянка', 379, 50, 1), entry('e2', 'Банан', 89, 120, 2)]);
    renderAt('/');
    await screen.findByText('Овсянка');
    await mealAction(user, 'Завтрак', 'Сохранить как набор');
    expect(screen.getByLabelText('Название набора')).toHaveValue('Мой завтрак');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Набор сохранён: «Мой завтрак» (2)',
    );
    const [set] = await db.sets.toArray();
    expect(set?.items.map((i) => [i.snapshot.name, i.grams])).toEqual([
      ['Овсянка', 50],
      ['Банан', 120],
    ]);

    cleanup();
    renderAt(`/add?meal=lunch`);
    // 379 × 0,5 + 89 × 1,2 = 189,5 + 106,8 = 296,3
    await user.click(
      await screen.findByRole('button', {
        name: 'Добавить набор «Мой завтрак»: овсянка, банан, 296 ккал',
      }),
    );
    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Добавлен набор «Мой завтрак» в обед: 2 шт.',
    );
    const lunch = (await db.log.toArray())
      .filter((e) => e.meal === 'lunch')
      .sort((a, b) => a.createdAt - b.createdAt);
    expect(lunch.map((e) => e.snapshot.name)).toEqual(['Овсянка', 'Банан']);
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await waitFor(async () => expect(await db.log.count()).toBe(2));
  });

  it('new set from scratch: search, grams, «Сохранить и записать»', async () => {
    const user = userEvent.setup();
    await db.foods.put({
      id: 'custom-k',
      source: 'custom',
      name: 'Кефир мой',
      per100g: { kcal: 40 },
      servings: [],
      updatedAt: 1,
    });
    renderAt('/set/new?meal=snack');
    await user.type(await screen.findByLabelText('Название'), 'Вечер');
    await user.type(screen.getByLabelText('Добавить продукт в набор'), 'кефир мой');
    await user.click(await screen.findByRole('button', { name: /Кефир мой/ }, { timeout: 5000 }));
    const g = screen.getByLabelText('Граммы: Кефир мой');
    await user.clear(g);
    await user.type(g, '250');
    expect(screen.getByTestId('form-foot')).toHaveTextContent('Весь набор100ккал');
    await user.click(screen.getByRole('button', { name: 'Сохранить и записать в перекус' }));
    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
    const [e] = await db.log.toArray();
    expect(e).toMatchObject({ meal: 'snack', grams: 250, foodId: 'custom-k' });
    expect((await db.sets.toArray())[0]?.name).toBe('Вечер');
  });

  it('validation: empty name and 0 g are not saved', async () => {
    const user = userEvent.setup();
    renderAt('/set/new');
    await user.click(await screen.findByRole('button', { name: 'Сохранить набор' }));
    expect(screen.getByText('Укажите название')).toBeInTheDocument();
    expect(screen.getByText('Добавьте продукты')).toBeInTheDocument();
    expect(await db.sets.count()).toBe(0);
  });

  it('sets list: swipe delete + undo; editor delete', async () => {
    const user = userEvent.setup();
    const item = { snapshot: { name: 'Творог', per100g: { kcal: 98 } }, grams: 200 };
    await db.sets.bulkAdd([
      { id: 'a', name: 'Альфа', items: [item], updatedAt: 1 },
      { id: 'b', name: 'Бета', items: [item], updatedAt: 1 },
    ]);
    renderAt('/sets');
    await screen.findByText('Альфа');
    const row = screen.getAllByTestId('swipe-row')[0] as Element;
    fireEvent.touchStart(row, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 250, clientY: 101 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 180, clientY: 101 }] });
    fireEvent.touchEnd(row, { changedTouches: [{ clientX: 180, clientY: 101 }] });
    await user.click(screen.getByRole('button', { name: 'Удалить: Альфа' }));
    await waitFor(() => expect(screen.queryByText('Альфа')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(await screen.findByText('Альфа')).toBeInTheDocument();

    await user.click(screen.getByText('Бета'));
    await user.click(await screen.findByRole('button', { name: 'Действия с набором' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Удалить набор' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Удалён набор: Бета');
    expect(await db.sets.get('b')).toBeUndefined();
  });
});

describe('weight (phase 6)', () => {
  const today = localDateString();

  it('record a weight: list, trend, chart readout, toast with the new norm', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, addDays(today, -3));
    renderAt('/stats?tab=weight');
    await user.click(await screen.findByRole('button', { name: 'Записать вес' }));
    const kg = screen.getByLabelText('Вес');
    expect(kg).toHaveValue('80');
    await user.clear(kg);
    await user.type(kg, '79,4');
    await user.click(screen.getByRole('button', { name: 'Сохранить вес' }));
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Вес записан: 79,4 кг, сегодня');
    expect(status).toHaveTextContent(/Норма: \d+ → \d+ ккал/);
    expect(await db.weights.get(today)).toEqual({ date: today, kg: 79.4 });
    // trend = (80 + 79,4) / 2
    await waitFor(() => expect(screen.getByTestId('trend-now')).toHaveTextContent('79,7 кг'));
    expect(screen.getByTestId('weight-readout')).toHaveTextContent('79,4 кг, тренд 79,7');
    expect(screen.getByRole('img', { name: /График веса/ })).toBeInTheDocument();
    expect(screen.getByTestId('weight-now')).toHaveTextContent('79,4');
    expect(screen.getByText('−0,6 кг за месяц')).toBeInTheDocument();
    // the form is closed again
    expect(screen.queryByLabelText('Вес')).toBeNull();
    await user.click(screen.getByRole('button', { name: /Тренд и цель/ }));
    expect(screen.getByTestId('pace')).toHaveTextContent('—');
  });

  it('bad weight and a future date are not saved', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, today);
    renderAt('/stats?tab=weight');
    await user.click(await screen.findByRole('button', { name: 'Записать вес' }));
    const kg = screen.getByLabelText('Вес');
    await user.clear(kg);
    await user.type(kg, '5');
    await user.click(screen.getByRole('button', { name: 'Сохранить вес' }));
    expect(screen.getByText('Вес от 30 до 300 кг')).toBeInTheDocument();
    await user.clear(kg);
    await user.type(kg, '81');
    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: addDays(today, 2) } });
    await user.click(screen.getByRole('button', { name: 'Сохранить вес' }));
    expect(screen.getByText('Дата не может быть в будущем')).toBeInTheDocument();
    expect(await db.weights.count()).toBe(1);
  });

  it('pace, target and forecast from 5 weeks of weigh-ins; delete + undo; the only one stays', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, { ...example, goal: 'lose', rateKgPerWeek: 0.5 }, 80, today);
    // −0,1 kg a day for 35 days, ending at 80,0 today
    await db.weights.bulkPut(
      Array.from({ length: 35 }, (_, i) => ({ date: addDays(today, -i), kg: 80 + i * 0.1 })),
    );
    renderAt('/stats?tab=weight');
    await user.click(await screen.findByRole('button', { name: /Тренд и цель/ }));
    expect(screen.getByTestId('pace')).toHaveTextContent('−0,7 кг/нед');
    expect(screen.getByText('−0,5 кг/нед')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Задать целевой вес' }));
    await user.type(screen.getByLabelText('Целевой вес (пусто — убрать)'), '77,3');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    // trend today = mean(80,0…80,6) = 80,3 → 3,0 kg at 0,1 kg/day = 30 days
    expect(await screen.findByTestId('forecast')).toHaveTextContent(
      `Осталось 3 кг. При текущем темпе — примерно к ${formatLongDate(addDays(today, 30), today)}.`,
    );
    expect(screen.getByText('цель 77,3 кг')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Вес сегодня' })).toHaveTextContent(
      '80кг, цель 77,3',
    );
    // the last five are in sight, the rest behind one press
    expect(screen.getAllByTestId('swipe-row')).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Все 35 взвешиваний' }));
    expect(screen.getAllByTestId('swipe-row')).toHaveLength(35);

    const rows = screen.getAllByTestId('swipe-row');
    const row = rows[0] as Element;
    fireEvent.touchStart(row, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 250, clientY: 101 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 180, clientY: 101 }] });
    fireEvent.touchEnd(row, { changedTouches: [{ clientX: 180, clientY: 101 }] });
    await user.click(screen.getByRole('button', { name: /Удалить: вес за/ }));
    await waitFor(async () => expect(await db.weights.get(today)).toBeUndefined());
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await waitFor(async () => expect(await db.weights.get(today)).toBeDefined());
  });

  it('the only weigh-in cannot be deleted', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, today);
    renderAt('/stats?tab=weight');
    const row = (await screen.findAllByTestId('swipe-row'))[0] as Element;
    fireEvent.touchStart(row, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 250, clientY: 101 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 180, clientY: 101 }] });
    fireEvent.touchEnd(row, { changedTouches: [{ clientX: 180, clientY: 101 }] });
    await user.click(screen.getByRole('button', { name: /Удалить: вес за/ }));
    expect(await screen.findByRole('status')).toHaveTextContent('единственная запись веса');
    expect(await db.weights.count()).toBe(1);
  });
});

describe('nutrition stats (phase 6)', () => {
  const today = localDateString();
  const quick = (id: string, date: string, kcal: number) => ({
    id,
    date,
    meal: 'lunch' as const,
    snapshot: { name: 'x', per100g: { kcal, protein: 10, fat: 10, carbs: 10 } },
    grams: 100,
    createdAt: 1,
  });

  it('week: average of filled days, balance, statuses; month calendar opens a day', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, today);
    const norms = computeNorms(example, 80, today);
    if (!norms.ok) throw new Error('norms');
    const target = norms.norms.values.kcal;
    await db.log.bulkAdd([
      quick('a', today, Math.round(target * 0.6)),
      quick('b', today, Math.round(target * 0.6)), // 120 % → перебор
      quick('c', addDays(today, -7), 1000), // previous week
    ]);
    renderAt('/stats');
    const kcal = Math.round(target * 0.6) * 2;
    const plain = (v: number) => formatGrouped(v).replace(/\s/g, ' ');
    const average = () => screen.findByRole('region', { name: 'В среднем за день, ккал' });
    expect(await average()).toHaveTextContent(`${plain(kcal)}из ${plain(target)}`);
    await user.click(screen.getByRole('button', { name: 'Неделя' }));
    expect(screen.getByTestId('status-counts')).toHaveTextContent(/Заполнено 1 из \d дн\./);
    expect(screen.getByTestId('balance')).toHaveTextContent(`+${plain(kcal - target)} ккал`);
    expect(screen.getByTestId('status-counts')).toHaveTextContent('перебор: 1');
    expect(screen.getByRole('button', { name: 'Следующий период' })).toBeDisabled();
    // the days so far, today with its word; a press opens the diary of the day
    expect(screen.getAllByTestId('kcal-bar')).toHaveLength(
      weekDates(today).filter((d) => d <= today).length,
    );
    expect(screen.getByRole('link', { name: /ккал, перебор$/ })).toHaveTextContent('перебор');

    await user.click(screen.getByRole('button', { name: 'Предыдущий период' }));
    await waitFor(() =>
      expect(screen.getByTestId('status-counts')).toHaveTextContent('Заполнено 1 из 7 дн.'),
    );
    expect(await average()).toHaveTextContent('1 000из');

    await user.click(screen.getByRole('button', { name: 'Месяц' }));
    const cell = await screen.findByRole('link', {
      name: (n) => n.endsWith(`: ${formatGrouped(kcal)} ккал, перебор`),
    });
    await user.click(cell);
    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
  });

  it('usual food in one tap; where the calories come from; the week in numbers', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, today);
    await db.foods.bulkPut(
      ['Овсянка', 'Сыр', 'Хлеб'].map((name) => ({
        id: `own-${name}`,
        source: 'custom' as const,
        name,
        per100g: { kcal: 300, protein: 10, fat: 5, carbs: 50 },
        servings: [],
        updatedAt: 1,
      })),
    );
    const eaten = (name: string, date: string, grams: number) => ({
      ...quick(`${name}-${date}`, date, 300),
      snapshot: { name, per100g: { kcal: 300, protein: 10, fat: 5, carbs: 50 } },
      foodId: `own-${name}`,
      grams,
    });
    await db.log.bulkAdd([
      eaten('Овсянка', addDays(today, -1), 80),
      eaten('Овсянка', addDays(today, -2), 100),
      eaten('Сыр', today, 50),
      eaten('Хлеб', today, 20),
    ]);
    renderAt(`/add?date=${today}&meal=lunch`);
    // the amount of the last time stands ready
    await user.click(await screen.findByRole('button', { name: /^Овсянка.*80\sг/ }));
    expect(screen.getByLabelText('Сколько граммов')).toHaveValue('80');
    await user.click(screen.getByRole('button', { name: /^Записать в обед, / }));
    await waitFor(async () => expect(await db.log.where('date').equals(today).count()).toBe(3));
    // already there: not offered again
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Овсянка/ })).toBeNull());
    cleanup();

    renderAt('/stats');
    await user.click(await screen.findByRole('button', { name: 'Откуда калории' }));
    expect(screen.getByTestId('top-foods')).toHaveTextContent(/^Овсянка/);
    await user.click(screen.getByRole('radio', { name: 'Итоги' }));
    expect(await screen.findByTestId('week-title')).toHaveTextContent(/\d–|\d – /);
    expect(screen.getByRole('region', { name: 'Неделя в числах' })).toHaveTextContent(
      /Вес, тренд80кгДневник без пропусков3дня$/,
    );
    expect(screen.getByRole('button', { name: 'Следующая неделя' })).toBeDisabled();
  });

  it('no entries: clear message, no averages', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, today);
    renderAt('/stats');
    expect(await screen.findByText('За этот период записей нет.')).toBeInTheDocument();
    expect(screen.queryByTestId('avg-kcal')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Неделя' }));
    expect(screen.getByTestId('status-counts')).toHaveTextContent('В норме: 0');
  });
});

describe('actual expenditure (phase 6)', () => {
  const today = localDateString();

  it('not enough data: says what is missing', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, today);
    renderAt('/stats?tab=weight');
    await user.click(await screen.findByRole('button', { name: /Настоящий расход/ }));
    expect(screen.getByTestId('actual-tdee')).toHaveTextContent(
      'Пока мало данных. Нужно минимум 14 дней данных, сейчас 0.',
    );
  });

  it('28 filled days + falling trend → 2480; update the norm only after confirmation', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, addDays(today, -44));
    await db.weights.bulkPut(
      Array.from({ length: 45 }, (_, i) => ({
        date: addDays(today, -1 - i),
        kg: 79 + i / 28,
      })),
    );
    await db.log.bulkAdd(
      Array.from({ length: 28 }, (_, i) => ({
        id: `d${i}`,
        date: addDays(today, -1 - i),
        meal: 'lunch' as const,
        snapshot: { name: 'x', per100g: { kcal: 2200 } },
        grams: 100,
        createdAt: 1,
      })),
    );
    renderAt('/stats?tab=weight');
    expect(await screen.findByTestId('actual-tdee')).toHaveTextContent('2 480');
    await user.click(screen.getByRole('button', { name: /Настоящий расход/ }));
    const plain = (v: number) => formatGrouped(v).replace(/\s/g, ' ');
    const norms = computeNorms(example, 79, today);
    if (!norms.ok) throw new Error('norms');
    const { suggestedKcal } = await import('../lib/nutrition/adaptive');
    const s = suggestedKcal(
      2480,
      example.goal,
      example.rateKgPerWeek,
      79,
      norms.norms.bmr,
      example.sex,
    );
    expect(screen.getByTestId('suggested-kcal')).toHaveTextContent(`${plain(s.kcal)} ккал`);
    await user.click(screen.getByRole('button', { name: /Обновить норму до/ }));
    expect((await db.profile.get('me'))?.overrides?.kcal).toBeUndefined(); // not yet
    await user.click(screen.getByRole('button', { name: 'Да, обновить' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      `Норма обновлена: ${plain(s.kcal)} ккал`,
    );
    expect((await db.profile.get('me'))?.overrides?.kcal).toBe(s.kcal);
    expect(
      await screen.findByText(/Ваша норма уже совпадает с фактическим расходом/),
    ).toBeInTheDocument();
  });
});

describe('vitamins and minerals (phase 7)', () => {
  it('opens from the profile, shows % of NRV, partial data and calorie coverage', async () => {
    const user = userEvent.setup();
    const today = localDateString();
    await saveProfileWithWeight(db, example, 80, today);
    await db.log.bulkAdd([
      {
        id: 'm1',
        date: today,
        meal: 'lunch',
        snapshot: {
          name: 'Шпинат',
          per100g: { kcal: 100, sugar: 45, micro: { iron_mg: 7, vitC_mg: 40 } },
        },
        grams: 200,
        createdAt: 1,
      },
      {
        id: 'm2',
        date: today,
        meal: 'lunch',
        quick: true,
        snapshot: { name: 'Быстрая запись', per100g: { kcal: 300 } },
        grams: 100,
        createdAt: 2,
      },
    ]);
    renderAt('/profile');
    const group = await screen.findByRole('navigation', { name: 'В разработке' });
    await user.click(within(group).getByRole('link', { name: /Витамины и минералы/ }));
    expect(await screen.findByTestId('micro-coverage')).toHaveTextContent(
      '40 %калорий с данными о витаминах. Где «≥», может быть больше.',
    );
    expect(screen.getByTestId('micro-iron_mg')).toHaveTextContent('≥ 14 из 14 мг');
    expect(screen.getByTestId('micro-vitC_mg')).toHaveTextContent('≥ 80 из 80 мг');
    expect(screen.getByTestId('micro-sugar')).toHaveTextContent('≥ 90 из 90 г');
    expect(screen.queryByTestId('micro-zinc_mg')).toBeNull(); // nobody has zinc → «нет данных»
    expect(screen.getAllByText('нет данных').length).toBeGreaterThan(0);

    // the vitamins of another day stay reachable without the entrance from its diary
    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    expect(await screen.findByText(formatLongDate(addDays(today, -1), today))).toBeInTheDocument();
    expect(await screen.findByText('В этот день записей нет.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Следующий день' }));
    expect(await screen.findByTestId('micro-coverage')).toBeInTheDocument();
  });

  it('an empty day says so instead of showing zeros', async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
    renderAt('/micros');
    expect(await screen.findByText('В этот день записей нет.')).toBeInTheDocument();
  });
});

describe('water (phase 7)', () => {
  it('+250, own amount, undo; own goal from the norms page', async () => {
    const user = userEvent.setup();
    const today = localDateString();
    await saveProfileWithWeight(db, example, 80, today);
    renderAt('/');
    const says = (text: string) =>
      waitFor(() => expect(screen.getByTestId('water-total')).toHaveTextContent(text));
    await says('0 из 2 000 мл');

    await user.click(screen.getByRole('button', { name: 'Добавить 250 мл воды' }));
    await says('250 из 2 000 мл');

    await user.click(screen.getByRole('button', { name: /^Вода: 250 из 2\s000\sмл/ }));
    await user.type(screen.getByLabelText('Своё количество воды, мл'), '5000');
    await user.click(screen.getByRole('button', { name: 'Добавить' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Введите от 1 до 3 000 мл');
    await user.clear(screen.getByLabelText('Своё количество воды, мл'));
    await user.type(screen.getByLabelText('Своё количество воды, мл'), '330');
    await user.click(screen.getByRole('button', { name: 'Добавить' }));
    await says('580 из');

    // the arrow in the row takes back the presses of this visit one by one
    await user.click(screen.getByRole('button', { name: 'Убрать последние 330 мл' }));
    await says('250 из');
    await user.click(screen.getByRole('button', { name: 'Убрать последние 250 мл' }));
    await says('0 из');
    expect(await db.water.count()).toBe(0);
    cleanup();

    renderAt('/profile/norms');
    await user.type(await screen.findByLabelText('Вода в день'), '2500');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => expect((await db.profile.get('me'))?.waterGoalMl).toBe(2500));
  });
});

describe('about and backup reminder (phase 7)', () => {
  it('«О приложении» from the profile: version and required attributions', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, localDateString());
    renderAt('/profile');
    await user.click(await screen.findByRole('link', { name: /О приложении/ }));
    expect(await screen.findByTestId('about-version')).toHaveTextContent(
      `Версия ${__APP_VERSION__}`,
    );
    expect(screen.getByText('Данные о продуктах: Open Food Facts (ODbL)')).toBeInTheDocument();
    expect(screen.getByText('USDA FoodData Central')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open Database License/ })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
  });

  it('diary reminds after 14 days without a backup; «Скрыть» snoozes it', async () => {
    const user = userEvent.setup();
    const today = localDateString();
    await saveProfileWithWeight(db, example, 80, today);
    await addQuickEntry(db, { date: addDays(today, -20), meal: 'lunch', kcal: 500 });
    renderAt('/');
    await openTray(user, 'Копия данных');
    expect(screen.getByText(/Копию данных ещё не сохраняли/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Сохранить копию' })).toHaveAttribute(
      'href',
      '/profile/data',
    );
    await user.click(screen.getByRole('button', { name: 'Скрыть напоминание на 3 дня' }));
    await waitFor(() => expect(screen.queryByText(/Копи[яю] данных/)).toBeNull());
    expect(typeof (await db.settings.get('backupReminderSnoozedAt'))?.value).toBe('number');
  });

  it('no reminder with a fresh backup or a new diary', async () => {
    const today = localDateString();
    await saveProfileWithWeight(db, example, 80, today);
    await addQuickEntry(db, { date: addDays(today, -20), meal: 'lunch', kcal: 500 });
    await db.settings.put({ key: 'lastBackupAt', value: Date.now() - 2 * 86_400_000 });
    renderAt('/');
    await screen.findByTestId('water-total');
    expect(screen.queryByText(/Копи[яю]/)).toBeNull();
  });
});

describe('page scroll (review fix)', () => {
  it('a new screen starts at the top; «Назад» returns to the old position', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, localDateString());
    const { container } = renderAt('/add?meal=lunch');
    const quick = await screen.findByRole('link', { name: 'Быстрая запись' });
    const main = container.querySelector('main');
    if (!main) throw new Error('no main');
    main.scrollTop = 300;
    main.dispatchEvent(new Event('scroll'));
    await user.click(quick);
    await screen.findByLabelText('Калории');
    expect(main.scrollTop).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Назад' }));
    await screen.findByRole('radio', { name: 'Обед' });
    await waitFor(() => expect(main.scrollTop).toBe(300));
  });
});

describe('Apple Watch activity (phase 8)', () => {
  function mockClipboard(text: string) {
    Object.defineProperty(navigator, 'clipboard', {
      value: { readText: () => Promise.resolve(text) },
      configurable: true,
    });
  }

  it('paste from the shortcut → saved by day, setting on, the diary norm uses today’s activity', async () => {
    const user = userEvent.setup();
    const today = localDateString();
    await saveProfileWithWeight(db, example, 80, today);
    mockClipboard(`${addDays(today, -1)};412,4\n${today};640`);

    renderAt('/profile');
    await user.click(await screen.findByRole('link', { name: /Apple Watch и Здоровье/ }));
    expect(await screen.findByText('Данных пока нет. Нажмите «Обновить».')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вставить' }));
    expect(await screen.findByText('Активность обновлена: дней — 2')).toBeInTheDocument();
    // BMR 1780 + 640 − 550 = 1870 (NUTRITION_MATH §13)
    const list = await screen.findByTestId('activity-days');
    expect(within(list).getByText(/640 ккал/)).toHaveTextContent('640 ккал → норма 1870');
    expect(within(list).getByText(/412 ккал/)).toHaveTextContent('412 ккал → норма 1640');
    expect((await db.profile.get('me'))?.watch).toEqual({ enabled: true, trustPercent: 100 });

    // trust 80 % → 1780 + 512 − 550 = 1742 → 1740
    await openTray(user, 'Доверие к часам');
    await user.click(screen.getByRole('radio', { name: '80%' }));
    await waitFor(() =>
      expect(within(screen.getByTestId('activity-days')).getByText(/640 ккал/)).toHaveTextContent(
        'норма 1740',
      ),
    );

    expect(screen.getByTestId('activity-updated')).toHaveTextContent(/^Обновлено сегодня в \d/);

    cleanup();
    await addQuickEntry(db, { date: today, meal: 'lunch', kcal: 500 });
    renderAt('/');
    expect(await screen.findByRole('link', { name: /^Активность.*640/ })).toHaveAttribute(
      'href',
      '/profile/watch',
    );
    expect(await findNorm('1 740')).not.toHaveLength(0);
    await openTray(user, 'За день');
    expect(screen.getByTestId('activity-explain')).toHaveTextContent(
      'Расход: 1780 + 640 × 80% (активность с Apple Watch) = 2292 ккал',
    );
  });

  it('switched off → the profile formula again; a day without data says so', async () => {
    const user = userEvent.setup();
    const today = localDateString();
    await saveProfileWithWeight(
      db,
      { ...example, watch: { enabled: true, trustPercent: 100 } },
      80,
      today,
    );
    await db.activity.put({ date: addDays(today, -1), activeKcal: 300, updatedAt: 1 });

    renderAt('/');
    expect(await screen.findByRole('link', { name: /^Активность/ })).toHaveTextContent(
      'пока пусто',
    );
    expect(await findNorm('2 210')).not.toHaveLength(0);

    cleanup();
    renderAt('/profile/watch');
    const counted = await screen.findByRole('switch', { name: 'Учитывать активность с часов' });
    expect(counted).toBeChecked();
    await user.click(counted);
    await waitFor(async () => expect((await db.profile.get('me'))?.watch?.enabled).toBe(false));
    cleanup();
    renderAt(`/?date=${addDays(today, -1)}`);
    expect(await findNorm('2 210')).not.toHaveLength(0);
    expect(screen.queryByText('Активность')).not.toBeInTheDocument();
  });

  it('review fix: a manual kcal norm wins over the watch and the app says so everywhere', async () => {
    const user = userEvent.setup();
    const today = localDateString();
    await saveProfileWithWeight(
      db,
      { ...example, overrides: { kcal: 2000 }, watch: { enabled: true, trustPercent: 100 } },
      80,
      today,
    );
    await db.activity.put({ date: today, activeKcal: 640, updatedAt: 1 });
    await addQuickEntry(db, { date: today, meal: 'lunch', kcal: 500 });

    renderAt('/');
    expect(await findNorm('2 000')).not.toHaveLength(0);
    await openTray(user, 'За день');
    expect(screen.getByTestId('activity-explain')).toHaveTextContent(
      'Норма калорий задана вручную (2000 ккал), активность с часов на неё не влияет',
    );
    cleanup();
    renderAt('/profile/watch');
    expect(await screen.findByRole('note')).toHaveTextContent('Норма калорий задана вручную');
    expect(await screen.findByTestId('activity-days')).not.toHaveTextContent('норма');
    cleanup();
    renderAt('/profile/norms');
    expect(
      await screen.findByText(/Калории, заданные вручную, главнее Apple Watch/),
    ).toBeInTheDocument();
  });

  it('stats: a training day is judged by its own norm, the average target is marked «≈»', async () => {
    const today = localDateString();
    await saveProfileWithWeight(
      db,
      { ...example, watch: { enabled: true, trustPercent: 100 } },
      80,
      today,
    );
    // 2300 kcal eaten on a 640-kcal day: norm 1870 → 123 % → «перебор»; without the watch 2210 → ok
    await db.log.add({
      id: 'e1',
      date: today,
      meal: 'lunch',
      snapshot: { name: 'x', per100g: { kcal: 2300 } },
      grams: 100,
      createdAt: 1,
    });
    await db.activity.put({ date: today, activeKcal: 640, updatedAt: 1 });
    renderAt('/stats');
    const average = await screen.findByRole('region', { name: 'В среднем за день, ккал' });
    expect(average).toHaveTextContent('2 300из ≈ 1 870');
    await userEvent.click(screen.getByRole('button', { name: 'Неделя' }));
    expect(screen.getByTestId('status-counts')).toHaveTextContent('перебор: 1');
    expect(screen.getByTestId('balance')).toHaveTextContent('+430 ккал');

    // no «≈» when the watch day happens to give the same target as the profile
    await db.profile.update('me', { overrides: { kcal: 2000 } });
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'В среднем за день, ккал' })).toHaveTextContent(
        '2 300из 2 000',
      ),
    );
  });

  it('junk in the clipboard: a clear error, nothing saved', async () => {
    const user = userEvent.setup();
    await saveProfileWithWeight(db, example, 80, localDateString());
    mockClipboard('Активная энергия');
    renderAt('/profile/watch');
    await user.click(await screen.findByRole('button', { name: 'Вставить' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/нет данных об активности/);
    expect(await db.activity.count()).toBe(0);
    expect((await db.profile.get('me'))?.watch).toBeUndefined();
  });
});

describe('money (phase 9)', () => {
  beforeEach(async () => {
    await saveProfileWithWeight(db, example, 80, localDateString());
  });

  const pkg = {
    app: 'tracker-finance',
    format: 1,
    accounts: [
      { id: 'tb', name: 'Дебетовая карта', kind: 'card', currency: 'RUB' },
      { id: 'bank-b', name: 'Второй банк', kind: 'bank', currency: 'THB' },
    ],
    transactions: [
      {
        account: 'tb',
        date: '2026-11-07',
        amount: -1250,
        kind: 'expense',
        category: 'Продукты',
        counterparty: 'Пятёрочка',
      },
      {
        account: 'tb',
        date: '2026-11-20',
        amount: 50000,
        kind: 'income',
        category: 'Зарплата и работа',
      },
      { account: 'tb', date: '2026-11-21', amount: -10000, kind: 'transfer' },
      {
        account: 'bank-b',
        date: '2026-11-22',
        amount: -100,
        kind: 'expense',
        category: 'Кафе и рестораны',
        counterparty: 'Кофейня',
      },
    ],
    rates: [
      { currency: 'RUB', date: '2026-11-01', usd: 0.0125 },
      { currency: 'THB', date: '2026-11-01', usd: 0.03 },
    ],
  };

  function setClipboard(readText: () => Promise<string>) {
    Object.defineProperty(navigator, 'clipboard', { value: { readText }, configurable: true });
  }

  type User = ReturnType<typeof userEvent.setup>;
  /** The file button of the head: loading, the instruction, the first day that counts, undo */
  async function fileMenu(user: User, name: string | RegExp) {
    await user.click(await screen.findByRole('button', { name: /^Загрузить файл, инструкция/ }));
    await user.click(await screen.findByRole('menuitem', { name }));
  }
  /** «Назад» of the pages behind the file button; the bottom bar has a link with the same name */
  const backToMoney = (user: User) =>
    user.click(screen.getAllByRole('link', { name: 'Деньги' })[0] as HTMLElement);
  /** The empty screen has its own buttons */
  const pasteFirst = async (user: User) =>
    user.click(await screen.findByRole('button', { name: 'Вставить текст' }));

  it('empty → paste a package → preview → save → month totals in ₽ and $ → operations', async () => {
    const user = userEvent.setup();
    setClipboard(() => Promise.resolve('Вот пакет:\n```json\n' + JSON.stringify(pkg) + '\n```'));
    renderAt('/');
    await user.click(
      within(await screen.findByRole('navigation', { name: 'Основная навигация' })).getByRole(
        'link',
        { name: /Деньги/ },
      ),
    );
    expect(await screen.findByText('Здесь будут ваши деньги')).toBeInTheDocument();

    await pasteFirst(user);
    expect(await screen.findByText('Что изменится')).toBeInTheDocument();
    expect(screen.getByTestId('plan-total')).toHaveTextContent(/Новых операций\s*4/);
    expect(await db.finTx.count()).toBe(0); // nothing saved before «Сохранить»

    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByRole('heading', { level: 1, name: /Ноябрь/ })).toBeInTheDocument();
    // 1250 ₽ + 100 ฿ × 0,03 $ / 0,0125 $ = 1250 + 240 = 1490 ₽; the transfer does not count
    const nb = (el: HTMLElement) => (el.textContent ?? '').replace(/[\u00a0\u202f]/g, ' ');
    await waitFor(() => expect(nb(screen.getByTestId('money-spent'))).toBe('1 490 ₽'));
    expect(await db.finTx.count()).toBe(4);

    await user.click(screen.getByRole('button', { name: /Показать в долларах/ }));
    await waitFor(() => expect(nb(screen.getByTestId('money-spent'))).toBe('18,63 $'));

    await user.click(screen.getByRole('button', { name: /Показать в рублях/ }));

    // categories right on the main screen: tap → its operations → tap → details
    const categories = screen.getByRole('heading', { name: 'Категории' }).closest('section');
    if (!categories) throw new Error('no categories card');
    const food = within(categories).getByRole('button', { name: /Продукты/ });
    await waitFor(() => expect(food).toHaveTextContent('1 250 ₽'));
    expect(food).toHaveAttribute('aria-expanded', 'false');
    await user.click(food);
    expect(food).toHaveAttribute('aria-expanded', 'true');
    await user.click(within(categories).getByRole('button', { name: /Пятёрочка/ }));
    const sheet = await screen.findByRole('dialog');
    expect(sheet).toHaveTextContent('Пятёрочка');
    expect(sheet).toHaveTextContent('Дебетовая карта');
    expect(sheet).toHaveTextContent('Трата');
    expect(
      within(sheet).getByRole('link', { name: /Все операции «Пятёрочка»/ }),
    ).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Закрыть' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // the income tray and the previous month: nothing there, arrows move the period
    await user.click(screen.getByRole('button', { name: /^Заработано/ }));
    expect(screen.getByRole('link', { name: /Зарплата и работа.*50\s000\s₽/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Предыдущий месяц' }));
    expect(screen.getByRole('heading', { level: 1, name: /Октябрь/ })).toBeInTheDocument();
    expect(screen.getByTestId('money-period')).toHaveTextContent('данных нет');
    await user.click(screen.getByRole('button', { name: 'Следующий месяц' }));

    await user.click(screen.getByRole('link', { name: 'Все операции' }));
    expect(await screen.findByTestId('ops-found')).toHaveTextContent('Найдено: 4');
    expect(screen.getByTestId('money-period')).toHaveTextContent(/^ноябрь/);
    await user.selectOptions(screen.getByLabelText('Счёт'), 'bank-b');
    expect(screen.getByTestId('ops-found')).toHaveTextContent('Найдено: 1, траты 240 ₽');
    expect(screen.getByText('Кофейня')).toBeInTheDocument();
    expect(screen.queryByText('Пятёрочка')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сбросить' }));
    await user.click(screen.getByRole('radio', { name: 'Доходы' }));
    expect(screen.getByTestId('ops-found')).toHaveTextContent('Найдено: 1');
    await user.type(screen.getByLabelText('Поиск'), 'пятёр');
    expect(screen.getByTestId('ops-found')).toHaveTextContent('Найдено: 0');

    // the typed text survives a filter change, a link from the details replaces it
    await user.click(screen.getByRole('radio', { name: 'Все' }));
    expect(screen.getByLabelText('Поиск')).toHaveValue('пятёр');
    expect(screen.getByTestId('ops-found')).toHaveTextContent('Найдено: 1');
    await user.click(screen.getByRole('button', { name: /Пятёрочка/ }));
    await user.click(await screen.findByRole('link', { name: /Все операции «Пятёрочка»/ }));
    await waitFor(() => expect(screen.getByLabelText('Поиск')).toHaveValue('Пятёрочка'));
    // correcting a letter in the middle leaves the cursor there
    const search = screen.getByLabelText<HTMLInputElement>('Поиск');
    await user.type(search, 'xy', { initialSelectionStart: 2, initialSelectionEnd: 2 });
    expect(search).toHaveValue('Пяxyтёрочка');
    await act(() => new Promise((r) => setTimeout(r, 400))); // the address is written by now
    expect(search).toHaveValue('Пяxyтёрочка');
    expect(search.selectionStart).toBe(4);
    await user.click(screen.getByRole('button', { name: 'Сбросить' }));
    await waitFor(() => expect(search).toHaveValue(''));
    expect(screen.getByTestId('ops-found')).toHaveTextContent('Найдено: 4');
  });

  it('a suspicious package asks once more; balances and the account list are shown', async () => {
    const user = userEvent.setup();
    renderAt('/money');
    const load = async (json: object, first = false) => {
      setClipboard(() => Promise.resolve(JSON.stringify(json)));
      await (first ? pasteFirst(user) : fileMenu(user, 'Вставить текст'));
      await screen.findByText('Что изменится');
    };
    const balances = [
      { account: 'tb', amount: 15300, date: '2026-12-12' },
      { account: 'bank-b', asset: 'THB', amount: 0, date: '2026-12-12' },
    ];
    await load({ ...pkg, balances }, true);
    expect(screen.queryByTestId('plan-risks')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => expect(await db.finTx.count()).toBe(4));
    // the copy of the data is older than what has come: the message leads to it, the menu too
    expect(await screen.findByRole('button', { name: 'Сохранить копию' })).toBeInTheDocument();
    await user.click(await screen.findByRole('radio', { name: 'Капитал' }));
    const accounts = (await screen.findByText('Счета и кошельки')).closest('section');
    await waitFor(() => expect(accounts).toHaveTextContent(/Дебетовая карта\s*15\s300 ₽/));
    expect(screen.getByText('Остатки на 12 дек')).toBeInTheDocument();
    expect(screen.getByTestId('capital-total')).toHaveTextContent(/15\s300 ₽/);
    await user.click(screen.getByRole('radio', { name: 'Траты' }));
    await user.click(screen.getByRole('button', { name: /^Загрузить файл, инструкция/ }));
    expect(await screen.findByRole('menuitem', { name: /^Сохранить копию/ })).toHaveTextContent(
      'ещё не было',
    );
    // the instruction for Claude now carries the ids that must not change
    await user.click(screen.getByRole('menuitem', { name: 'Инструкция для Claude' }));
    expect(await screen.findByText(/- tb — Дебетовая карта, kind card/)).toBeInTheDocument();

    // the own rules stay on the phone and go into the copied text
    const writeText = vi.fn((_: string) => Promise.resolve());
    const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const rules = screen.getByLabelText('Мои правила');
    expect(screen.queryByRole('button', { name: 'Сохранить правила' })).not.toBeInTheDocument();
    await user.type(rules, 'Телефон …1234 — брат ');
    await user.click(screen.getByRole('button', { name: 'Сохранить правила' }));
    await waitFor(async () =>
      expect((await db.settings.get('moneyMyRules'))?.value).toBe('Телефон …1234 — брат'),
    );
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Сохранить правила' })).not.toBeInTheDocument(),
    );
    // copying takes what is typed and saves it; «Отменить» brings the saved rules back
    await user.type(rules, '{enter}Кофе — не спрашивать');
    await user.click(screen.getByRole('button', { name: 'Скопировать инструкцию' }));
    expect(await screen.findByText('Правила сохранены, инструкция скопирована')).toBeVisible();
    expect(writeText.mock.calls[0]?.[0]).toMatch(/брат\nКофе — не спрашивать$/);
    expect((await db.settings.get('moneyMyRules'))?.value).toContain('Кофе');
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await waitFor(() => expect(rules).toHaveValue('Телефон …1234 — брат'));
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
    await backToMoney(user);

    // the next package covers the month but has lost its operations
    await load({
      ...pkg,
      periods: [{ account: 'tb', from: '2026-11-01', to: '2026-11-30' }],
      transactions: [],
      balances,
    });
    expect(screen.getByTestId('plan-risks')).toHaveTextContent('исчезнет операций: 3');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await db.finTx.count()).toBe(4);
    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Сохранить' }),
    );
    await waitFor(async () => expect(await db.finTx.count()).toBe(1));
  });

  it('chart by month, savings, big purchases and subscriptions on the main screen', async () => {
    await db.settings.put({ key: 'moneyStart', value: { from: null, hidden: [] } });
    const user = userEvent.setup();
    const today = localDateString();
    const month = (back: number) => {
      const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - back, 1);
      return localDateString(d).slice(0, 7);
    };
    const op = (date: string, amount: number, extra: object) => ({
      account: 'tb',
      date,
      amount,
      kind: amount > 0 ? 'income' : 'expense',
      ...extra,
    });
    setClipboard(() =>
      Promise.resolve(
        JSON.stringify({
          ...pkg,
          transactions: [4, 3, 2, 1].flatMap((back) => [
            op(`${month(back)}-01`, 100000, { category: 'Зарплата и работа' }),
            op(`${month(back)}-05`, -400, { category: 'Подписки', counterparty: 'Кино' }),
            op(`${month(back)}-28`, -39600, { category: 'Техника', counterparty: `Лавка ${back}` }),
          ]),
        }),
      ),
    );
    renderAt('/money');
    await pasteFirst(user);
    await user.click(await screen.findByRole('button', { name: 'Сохранить' }));
    await user.click(await screen.findByRole('button', { name: /^Заработано/ }));
    expect(screen.getByTestId('money-savings')).toHaveTextContent(
      /Не потрачено 60\s000 ₽, это 60 % дохода/,
    );
    const byMonth = screen.getByRole('button', { name: /^По месяцам/ });
    expect(byMonth).toHaveTextContent(/в среднем\s*40\s000 ₽/);
    await user.click(byMonth);
    expect(screen.getByTestId('months-average')).toHaveTextContent(/40\s000 из 100\s000 ₽/);

    const chart = screen.getByRole('group', { name: 'Траты и доходы по месяцам' });
    const bars = within(chart).getAllByRole('button');
    expect(bars).toHaveLength(4);
    // the newest month stands first
    expect(bars[0]).toHaveAttribute('aria-pressed', 'true');
    await user.click(bars[3] as HTMLElement);
    await waitFor(() => expect(bars[3]).toHaveAttribute('aria-pressed', 'true'));
    expect(await screen.findByRole('button', { name: /Лавка 4/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Платежи/ }));
    expect(screen.getByTestId('recurring-total')).toHaveTextContent(
      /В месяц 400 ₽, за год 4\s800 ₽/,
    );
    await user.click(screen.getByRole('button', { name: /Кино\s*400\s₽/ }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('раз в месяц, следующий');
    await user.click(screen.getByRole('button', { name: 'Это не регулярный платёж' }));
    await waitFor(() => expect(screen.queryByTestId('recurring-total')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Вернуть убранные: 1' }));
    expect(await screen.findByTestId('recurring-total')).toBeInTheDocument();
  });

  it('older money is hidden until the start date is changed, nothing is deleted', async () => {
    const user = userEvent.setup();
    const op = (account: string, date: string, amount: number) => ({
      account,
      date,
      amount,
      kind: 'expense',
      category: 'Продукты',
    });
    setClipboard(() =>
      Promise.resolve(
        JSON.stringify({
          app: 'tracker-finance',
          accounts: [
            { id: 'card', name: 'Карта', kind: 'card', currency: 'RUB' },
            { id: 'abroad', name: 'Старый счёт', kind: 'bank', currency: 'RUB' },
            { id: 'cash', name: 'Копилка', kind: 'savings', currency: 'RUB' },
          ],
          transactions: [
            op('card', '2026-11-02', -700),
            op('card', '2026-11-03', -100),
            op('abroad', '2026-10-05', -5000),
          ],
          balances: [
            { account: 'card', amount: 1000, date: '2026-12-01' },
            { account: 'abroad', amount: 90000, date: '2026-10-09' },
            { account: 'cash', amount: 500, date: '2026-12-01' },
          ],
        }),
      ),
    );
    renderAt('/money');
    await pasteFirst(user);
    await user.click(await screen.findByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(screen.getByTestId('money-spent')).toHaveTextContent(/^100 ₽$/));
    expect(await db.finTx.count()).toBe(3);
    // Claude still gets the id of the hidden account and learns the first day
    await fileMenu(user, 'Инструкция для Claude');
    expect(await screen.findByText(/Считаю деньги с 2026-11-03/)).toHaveTextContent(
      '- abroad — Старый',
    );
    await backToMoney(user);
    await user.click(await screen.findByRole('radio', { name: 'Капитал' }));
    expect(await screen.findByTestId('capital-total')).toHaveTextContent(/^1\s500 ₽$/);
    expect(screen.queryByText('Старый счёт')).not.toBeInTheDocument();

    await fileMenu(user, /^Начало учёта/);
    expect(await screen.findByTestId('money-start')).toHaveTextContent('с 3 ноября');
    expect(screen.getByTestId('money-start')).toHaveTextContent('Скрыто операций: 2');
    expect(screen.queryByRole('switch', { name: 'Старый счёт' })).toBeNull();
    await user.click(screen.getByRole('switch', { name: 'Копилка' }));
    await user.click(screen.getByRole('button', { name: 'Показать всё время' }));
    await waitFor(() =>
      expect(screen.getByTestId('money-start')).toHaveTextContent('за всё время'),
    );
    expect(screen.getByRole('switch', { name: 'Старый счёт' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Копилка' })).not.toBeChecked();
    await backToMoney(user);
    await waitFor(() => expect(screen.getByTestId('money-spent')).toHaveTextContent(/^800 ₽$/));
    await user.click(screen.getByRole('radio', { name: 'Капитал' }));
    expect(await screen.findByTestId('capital-total')).toHaveTextContent(/^91\s000 ₽$/);
    await fileMenu(user, /^Начало учёта/);
    fireEvent.change(await screen.findByLabelText('Считать с даты'), {
      target: { value: '2026-11-03' },
    });
    await waitFor(() => expect(screen.getByTestId('money-start')).toHaveTextContent('с 3 ноября'));
    await backToMoney(user);
    await waitFor(() => expect(screen.getByTestId('money-spent')).toHaveTextContent(/^100 ₽$/));
  });

  it('capital with fresh prices, the debt switch, how long it lasts', async () => {
    await db.settings.put({ key: 'moneyStart', value: { from: null, hidden: [] } });
    const user = userEvent.setup();
    const urls: string[] = [];
    const now = Math.floor(Date.now() / 1000);
    vi.stubGlobal('fetch', (url: string) => {
      urls.push(url);
      if (url.includes('coingecko'))
        return Promise.resolve(
          new Response(JSON.stringify({ bitcoin: { usd: 50000, last_updated_at: now } })),
        );
      if (url.includes('cbr'))
        return Promise.resolve(
          new Response(JSON.stringify({ Valute: { USD: { Nominal: 1, Value: 80 } } })),
        );
      return Promise.resolve(new Response(foodsJson, { status: 200 }));
    });
    setClipboard(() =>
      Promise.resolve(
        JSON.stringify({
          app: 'tracker-finance',
          accounts: [
            { id: 'card', name: 'Карта', kind: 'card', currency: 'RUB' },
            { id: 'w', name: 'Кошелёк', kind: 'wallet', currency: 'BTC' },
            { id: 'd', name: 'Долг друга', kind: 'debt', currency: 'RUB' },
          ],
          transactions: ['2026-10-01', '2026-10-31', '2026-11-30'].map((date) => ({
            account: 'card',
            date,
            amount: -50000,
            kind: 'expense',
          })),
          balances: [
            { account: 'card', amount: 200000, date: '2026-11-30' },
            { account: 'w', amount: 0.1, date: '2026-11-30' },
            { account: 'd', amount: 90000, date: '2026-11-30' },
          ],
          rates: [
            { currency: 'BTC', date: '2026-11-30', usd: 40000 },
            { currency: 'RUB', date: '2026-11-30', usd: 0.0125 },
          ],
        }),
      ),
    );
    renderAt('/money');
    await pasteFirst(user);
    await user.click(await screen.findByRole('button', { name: 'Сохранить' }));
    await user.click(await screen.findByRole('radio', { name: 'Капитал' }));
    // 200 000 ₽ + 0,1 BTC × 50 000 $ × 80 ₽ = 600 000 ₽
    await waitFor(() =>
      expect(screen.getByTestId('capital-total')).toHaveTextContent(/600\s000 ₽/),
    );
    expect(urls.join()).not.toContain('Кошел');
    // 75 000 ₽ a month in October and November → 8 months; without crypto → 2,6
    const rows = within(screen.getByTestId('runway')).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringMatching(/^Весь капитал.*8\sмесяцев/),
      expect.stringMatching(/^Крипта упадёт на 30.*6,4\sмесяца/),
      expect.stringMatching(/^Крипта упадёт на 50.*5,3\sмесяца/),
      expect.stringMatching(/^Без крипты.*2,6\sмесяца/),
    ]);
    // the own sum instead of the average: kept when typing ends, shown in dollars too
    const lasts = () =>
      within(screen.getByTestId('runway'))
        .getAllByRole('listitem')
        .map((r) => r.querySelector('b')?.textContent.replace(/\s/g, ' '));
    const savedPlan = async () => (await db.settings.get('moneyRunwayPlan'))?.value;
    await user.click(screen.getByRole('button', { name: /^На сколько хватит/ }));
    await user.click(screen.getByRole('button', { name: 'Своя сумма' }));
    await waitFor(() => expect(screen.queryByTestId('runway')).toBeNull());
    const plan = () => screen.getByLabelText(/^Трачу в месяц/);
    await user.type(plan(), '100 000{enter}');
    await waitFor(() =>
      expect(lasts()).toEqual(['6 месяцев', '4,8 месяца', '4 месяца', '2 месяца']),
    );
    expect(screen.getByTestId('runway-basis')).toHaveTextContent(/в среднем 75\s000 ₽/);
    expect(await savedPlan()).toEqual({ amount: 100000, currency: 'RUB' });
    await user.click(screen.getByRole('button', { name: /Показать в долларах/ }));
    await waitFor(() => expect(plan()).toHaveDisplayValue(/^1\s?250$/));
    expect(lasts()[0]).toBe('6 месяцев');
    await user.click(screen.getByRole('button', { name: /Показать в рублях/ }));
    await waitFor(() => expect(plan()).toHaveDisplayValue(/^100\s000$/));
    // a wrong sum is explained and changes nothing
    await user.type(plan(), '0{enter}');
    expect(screen.getByText(/Введите сумму больше нуля/)).toBeInTheDocument();
    expect(await savedPlan()).toEqual({ amount: 100000, currency: 'RUB' });
    expect(lasts()[0]).toBe('6 месяцев');
    await user.clear(plan());
    await user.type(plan(), '1200000{enter}');
    await waitFor(() => expect(lasts()[0]).toBe('меньше месяца'));
    await user.click(screen.getByRole('button', { name: /^Среднее за/ }));
    await waitFor(() => expect(lasts()[0]).toBe('8 месяцев'));

    await user.click(screen.getByRole('switch', { name: /Считать долг вам/ }));
    await waitFor(() =>
      expect(screen.getByTestId('capital-total')).toHaveTextContent(/690\s000 ₽/),
    );
  });

  it('a purchase by hand, a corrected category, the repeat in the next package', async () => {
    const user = userEvent.setup();
    renderAt('/money');
    await user.click(await screen.findByRole('link', { name: 'Записать трату вручную' }));
    await user.click(await screen.findByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByText('Укажите сумму больше нуля')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Сумма'), '1250');
    await user.type(screen.getByLabelText(/Где или кому/), 'Пятёрочка');
    await user.selectOptions(screen.getByLabelText('Категория'), 'Подарки');
    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: '2026-11-06' } });
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => expect(await db.finTx.count()).toBe(1));
    expect(await db.finTx.toArray()).toMatchObject([
      { amount: -1250, category: 'Подарки', counterparty: 'Пятёрочка', date: '2026-11-06' },
    ]);
    cleanup();

    setClipboard(() => Promise.resolve(JSON.stringify(pkg)));
    renderAt('/money?p=2026-11');
    await fileMenu(user, 'Вставить текст');
    expect(await screen.findByRole('switch', { name: /Убрать записанное вручную/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => expect(await db.finTx.count()).toBe(4));

    // «Продукты» → «Подарки» for this shop
    const row = (await screen.findAllByRole('button', { name: /Пятёрочка/ }))[0] as HTMLElement;
    await user.click(row);
    await user.click(await screen.findByRole('button', { name: /Исправить категорию или тип/ }));
    await user.selectOptions(screen.getByLabelText('Категория'), 'Подарки');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Сохранить' }));
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /Подарки.*1\s250/ }).length).toBeGreaterThan(0),
    );
    expect(screen.queryByRole('button', { name: /^Продукты/ })).toBeNull();
  });

  it('budget: a limit, over it, change, undo', async () => {
    const user = userEvent.setup();
    setClipboard(() => Promise.resolve(JSON.stringify(pkg)));
    renderAt('/money');
    await pasteFirst(user);
    await user.click(await screen.findByRole('button', { name: 'Сохранить' }));
    await user.click(await screen.findByRole('radio', { name: 'Бюджет' }));
    await user.click(await screen.findByRole('button', { name: 'Задать самому' }));
    await user.selectOptions(screen.getByLabelText('Категория'), 'Продукты');
    await user.type(screen.getByLabelText('Лимит на месяц'), '1000');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await user.click(await screen.findByRole('button', { name: /^Продукты.*сверх\s250\s₽/ }));
    const input = screen.getByLabelText('Лимит на месяц: Продукты');
    await user.clear(input);
    await user.type(input, '2000');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByRole('button', { name: /^Продукты.*ещё\s750\s₽/ })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(await screen.findByRole('button', { name: /^Продукты.*сверх\s250\s₽/ })).toBeVisible();

    // a limit typed in dollars does not turn the others into dollars
    await user.click(screen.getByRole('button', { name: /Показать в долларах/ }));
    await user.click(await screen.findByRole('button', { name: /^Настроить лимиты/ }));
    await user.type(screen.getByLabelText('Лимит на месяц: все траты'), '100');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () =>
      expect((await db.settings.get('moneyBudgets'))?.value).toMatchObject({
        currency: 'RUB',
        limits: { Продукты: 1000, '*': 8000 },
      }),
    );
  });

  it('a broken package is explained; clipboard refused → manual field; undo the last import', async () => {
    const user = userEvent.setup();
    setClipboard(() => Promise.reject(new Error('denied')));
    renderAt('/money');
    await pasteFirst(user);
    const field = await screen.findByLabelText('Текст пакета');
    fireEvent.change(field, {
      target: {
        value: JSON.stringify({
          ...pkg,
          transactions: [{ ...pkg.transactions[0], kind: 'покупка' }],
        }),
      },
    });
    await user.click(screen.getByRole('button', { name: 'Проверить' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('операция № 1');

    fireEvent.change(screen.getByLabelText('Текст пакета'), {
      target: { value: JSON.stringify(pkg) },
    });
    await user.click(screen.getByRole('button', { name: 'Проверить' }));
    await user.click(await screen.findByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => expect(await db.finTx.count()).toBe(4));

    await fileMenu(user, 'Отменить последнюю загрузку');
    await user.click(await screen.findByRole('button', { name: 'Отменить загрузку' }));
    await waitFor(async () => expect(await db.finTx.count()).toBe(0));
    expect(await screen.findByText('Здесь будут ваши деньги')).toBeInTheDocument();
  });
});
