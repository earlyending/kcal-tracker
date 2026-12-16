import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from './App';
import { db } from '../lib/db/db';
import { saveProfileWithWeight } from '../lib/db/profileRepo';
import { localDateString } from '../lib/date';
import type { Profile } from '../lib/nutrition/types';

// The service worker does not exist in tests.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: () => Promise.resolve(),
  }),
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

beforeEach(async () => {
  await db.delete();
  await db.open();
});

afterEach(() => {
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
    expect(await screen.findByText('2210 ккал')).toBeInTheDocument();
    expect(screen.getByText('Б 144 · Ж 64 · У 265')).toBeInTheDocument();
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
    expect(await screen.findByText('2210 ккал')).toBeInTheDocument();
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
    expect(await screen.findByRole('heading', { name: 'Дневник' })).toBeInTheDocument();
  });
});
