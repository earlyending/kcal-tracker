import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from './App';
import { db } from '../lib/db/db';
import { saveProfileWithWeight } from '../lib/db/profileRepo';
import { addDays, localDateString } from '../lib/date';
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
    expect(await screen.findByTestId('target')).toHaveTextContent('2210');
    expect(screen.getByText('0 / 144')).toBeInTheDocument();
    expect(screen.getByText('0 / 64')).toBeInTheDocument();
    expect(screen.getByText('0 / 265')).toBeInTheDocument();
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

  it('shows the four tabs and the norm on the diary', async () => {
    renderAt('/');
    expect(await screen.findByTestId('target')).toHaveTextContent('2210');
    expect(screen.getByTestId('balance')).toHaveTextContent('2210');
    const nav = screen.getByRole('navigation', { name: 'Основная навигация' });
    for (const label of ['Дневник', 'Добавить', 'Статистика', 'Профиль']) {
      expect(nav).toHaveTextContent(label);
    }
  });

  it('profile explains every number', async () => {
    renderAt('/profile');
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

    expect(await screen.findByText('вручную')).toBeInTheDocument();
    expect(screen.getByText('1400 ккал')).toBeInTheDocument();
    expect(screen.getByText('задано вручную (по расчёту было бы 2210 ккал)')).toBeInTheDocument();
    const warning = screen.getByRole('note');
    expect(within(warning).getByText(/ниже 1500 ккал/)).toBeInTheDocument();
    expect(within(warning).getByText(/ниже базового обмена \(1780 ккал\)/)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Настроить норму вручную/ }));
    await user.click(await screen.findByRole('button', { name: 'вернуть расчёт' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByText('2210 ккал')).toBeInTheDocument();
    expect(screen.queryByText('вручную')).not.toBeInTheDocument();
  });

  it('editing the weight records today’s weight and recalculates', async () => {
    const user = userEvent.setup();
    renderAt('/profile/edit');
    const weight = await screen.findByLabelText('Вес');
    await user.clear(weight);
    await user.type(weight, '90');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    // BMR 1880 × 1.55 = 2914 − 550 = 2364 → 2360; protein 1.8 × 90 = 162
    expect(await screen.findByText('2360 ккал')).toBeInTheDocument();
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
    await user.click(screen.getByRole('button', { name: 'Добавить в дневник' }));

    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
    expect(await screen.findByText('Гречка (крупа, сухая)')).toBeInTheDocument();
    expect(screen.getByTestId('balance')).toHaveTextContent('1691'); // 2210 − 519
    const [entry] = await db.log.toArray();
    expect(entry).toMatchObject({ meal: 'lunch', grams: 150, date: localDateString() });
    expect(entry?.snapshot.per100g.kcal).toBe(346);

    // Search now lists it under «Недавние»
    await user.click(screen.getByRole('link', { name: /^Гречка \(крупа, сухая\)150 г/ }));
    await user.click(await screen.findByRole('button', { name: 'Удалить' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Удалено: Гречка (крупа, сухая)');
    await waitFor(() => expect(screen.getByTestId('balance')).toHaveTextContent('2210'));
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(await screen.findByText('Гречка (крупа, сухая)')).toBeInTheDocument();
    expect(await db.log.count()).toBe(1);
  });

  it('quick entry over the goal shows «Перебор» in red', async () => {
    const user = userEvent.setup();
    renderAt('/quick?meal=dinner');
    await user.click(await screen.findByRole('button', { name: 'Добавить' }));
    expect(screen.getByText('Укажите калории')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Калории'), '2500');
    await user.click(screen.getByRole('button', { name: 'Добавить' }));
    expect(await screen.findByText('Перебор')).toBeInTheDocument();
    const balance = screen.getByTestId('balance');
    expect(balance).toHaveTextContent('290');
    expect(balance).toHaveClass('text-danger');
    expect(screen.getByText(/нет данных о БЖУ/)).toBeInTheDocument();
  });

  it('«Повторить как вчера» copies yesterday’s meal; arrows change the day', async () => {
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
    await user.click(await screen.findByRole('button', { name: 'Действия: Завтрак' }));
    await user.click(screen.getByRole('button', { name: 'Повторить как вчера' }));
    expect(await screen.findByText('Овсянка')).toBeInTheDocument();
    expect(await db.log.where('date').equals(today).count()).toBe(1);

    // «Очистить всё» empties the meal, «Отменить» brings it back
    await user.click(screen.getByRole('button', { name: 'Действия: Завтрак' }));
    await user.click(screen.getByRole('button', { name: 'Очистить всё' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Очищено: Завтрак (1)');
    await waitFor(() => expect(screen.queryByText('Овсянка')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(await screen.findByText('Овсянка')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
    expect(await screen.findByRole('heading', { name: 'Вчера' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сегодня' }));
    expect(await screen.findByRole('heading', { name: 'Сегодня' })).toBeInTheDocument();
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
    expect(screen.queryByText(/ещё не было/)).not.toBeInTheDocument();
    const text = await (created[0] as Blob).text();
    expect(JSON.parse(text)).toMatchObject({ app: 'kcal-tracker', format: 1 });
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
    expect(await screen.findByText(/записей в дневнике — 1/)).toBeInTheDocument();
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
    await user.click(screen.getByRole('button', { name: 'Добавить в дневник' }));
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
    expect(screen.getByText(/Простоквашино · штрихкод 4607001771111/)).toBeInTheDocument();
  });

  it('OFF error is shown with «Повторить»', async () => {
    offAnswer = () => Promise.reject(new TypeError('Load failed'));
    renderAt('/barcode/4601674085292');
    expect(await screen.findByRole('alert')).toHaveTextContent('Нет связи с сервером');
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument();
  });
});
