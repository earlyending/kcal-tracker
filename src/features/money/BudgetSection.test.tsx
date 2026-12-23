import 'fake-indexeddb/auto';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../lib/db/db';
import { life } from '../../test/moneyLife';
import { fillMoney, limits, renderMoney } from '../../test/renderMoney';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00') });
});
afterEach(() => {
  cleanup();
  db.close();
  vi.useRealTimers();
});

const saved = async () =>
  ((await db.settings.get('moneyBudgets'))?.value as { limits: Record<string, number> } | undefined)
    ?.limits;
const row = (name: RegExp) => screen.findByRole('button', { name });
const LIST = { '*': 110000, Продукты: 27000, 'Доставка еды': 9000 };

describe('«Бюджет»', () => {
  it('what is left of the month, a category over its limit is red in words', async () => {
    await fillMoney(life(), limits(LIST));
    renderMoney('/money?tab=budget');
    // 87 188 ₽ spent of 110 000 ₽, 9 days with today
    expect(await screen.findByTestId('budget-left')).toHaveTextContent(/22\s812 ₽/);
    expect(screen.getByTestId('budget-days')).toHaveTextContent(/2\s535 ₽ в день, ещё 9 дней/);
    expect(await row(/^Доставка.*сверх\s2\s400\s₽/)).toBeInTheDocument();
    expect(await row(/^Продукты.*ещё\s12\s100\s₽/)).toBeInTheDocument();
  });

  it('a removed limit comes back with «Отменить»', async () => {
    const user = userEvent.setup();
    await fillMoney(life(), limits(LIST));
    renderMoney('/money?tab=budget');
    await user.click(await row(/^Доставка/));
    await user.click(screen.getByRole('button', { name: 'Убрать' }));
    await waitFor(async () => expect(await saved()).toEqual({ '*': 110000, Продукты: 27000 }));
    expect(await screen.findByText('Лимит убран: Доставка еды')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await waitFor(async () => expect(await saved()).toEqual(LIST));
    expect(await row(/^Доставка/)).toBeInTheDocument();
  });

  it('a changed and an added limit come back with «Отменить»', async () => {
    const user = userEvent.setup();
    await fillMoney(life(), limits(LIST));
    renderMoney('/money?tab=budget');
    await user.click(await row(/^Продукты/));
    const field = screen.getByLabelText('Лимит на месяц: Продукты');
    await user.clear(field);
    await user.type(field, '30 000{enter}');
    await waitFor(async () => expect((await saved())?.['Продукты']).toBe(30000));
    await user.click(await screen.findByRole('button', { name: 'Отменить' }));
    await waitFor(async () => expect(await saved()).toEqual(LIST));

    await user.click(await row(/^Настроить лимиты/));
    await user.click(screen.getByRole('button', { name: 'Ещё категория' }));
    await user.selectOptions(screen.getByLabelText('Категория'), 'Такси');
    await user.type(screen.getByLabelText('Лимит на месяц'), '4000');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(async () => expect(await saved()).toEqual({ ...LIST, Такси: 4000 }));
    expect(await screen.findByText('Лимит добавлен: Такси')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    await waitFor(async () => expect(await saved()).toEqual(LIST));
  });

  it('«По обычным тратам» keeps the own limits and can be undone', async () => {
    const user = userEvent.setup();
    await fillMoney(life(), limits(LIST));
    renderMoney('/money?tab=budget');
    await user.click(await row(/^Настроить лимиты/));
    await user.click(screen.getByRole('button', { name: 'По обычным тратам' }));
    await waitFor(async () => expect(Object.keys((await saved()) ?? {}).length).toBeGreaterThan(3));
    expect(await saved()).toMatchObject(LIST);
    await user.click(await screen.findByRole('button', { name: 'Отменить' }));
    await waitFor(async () => expect(await saved()).toEqual(LIST));
  });

  it('over the limit of the month: how much is over instead of what is left', async () => {
    await fillMoney(life(), limits({ '*': 80000 }));
    renderMoney('/money?tab=budget');
    expect(await screen.findByTestId('budget-left')).toHaveTextContent(/^\+7\s188 ₽/);
    expect(screen.getByText(/Сверх лимита/)).toHaveTextContent(/80\s000 ₽/);
    expect(screen.queryByText(/в день/)).toBeNull();
  });

  it('no limits yet: two ways to begin, the first ones can be undone too', async () => {
    const user = userEvent.setup();
    await fillMoney(life());
    renderMoney('/money?tab=budget');
    await user.click(await row(/^Предложить по моим тратам/));
    await waitFor(async () => expect((await saved())?.['*']).toBeGreaterThan(0));
    await user.click(await screen.findByRole('button', { name: 'Отменить' }));
    expect(await row(/^Задать самому/)).toBeInTheDocument();
  });
});
