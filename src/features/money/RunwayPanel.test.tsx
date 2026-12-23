import 'fake-indexeddb/auto';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../lib/db/db';
import { life } from '../../test/moneyLife';
import { fillMoney, renderMoney } from '../../test/renderMoney';

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00') });
  Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
  await fillMoney(life(), {
    moneyRunwayMonths: 'own',
    moneyRunwayPlan: { amount: 90000, currency: 'RUB' },
  });
  await db.finBalances.put({
    id: 'b',
    account: 'card',
    asset: 'RUB',
    amount: 900000,
    date: '2026-12-22',
    importId: 'i',
  });
});
afterEach(() => {
  cleanup();
  db.close();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'onLine');
});

const plan = async () => (await db.settings.get('moneyRunwayPlan'))?.value;
const field = async () => {
  await userEvent.click(await screen.findByRole('button', { name: /^На сколько хватит/ }));
  return screen.getByLabelText(/^Трачу в месяц/);
};
const lasts = () => screen.getByTestId('runway').querySelector('b')?.textContent;

describe('«На сколько хватит»', () => {
  it('no crypto: one row; the sum is remembered', async () => {
    renderMoney('/money?tab=capital');
    expect(await field()).toHaveDisplayValue(/^90\s000$/);
    expect(screen.getAllByRole('listitem').filter((r) => /Крипта/.test(r.textContent))).toEqual([]);
    expect(lasts()).toMatch(/^10\sмесяцев$/);
    expect(screen.getByTestId('runway-until')).toHaveTextContent('хватит до октября 2027');
  });

  it('nothing is saved while typing, only after a pause, and the old sum is one press away', async () => {
    renderMoney('/money?tab=capital');
    const input = await field();
    const puts = vi.spyOn(db.settings, 'put');
    await userEvent.type(input, '45000');
    expect(puts).not.toHaveBeenCalled();
    expect(await plan()).toEqual({ amount: 90000, currency: 'RUB' });
    await act(() => new Promise((r) => setTimeout(r, 1000)));
    expect(puts).toHaveBeenCalledTimes(1);
    expect(await plan()).toEqual({ amount: 45000, currency: 'RUB' });
    await waitFor(() => expect(lasts()).toMatch(/^1\sгод\s8\sмес/));
    await userEvent.click(screen.getByRole('button', { name: /^вернуть 90\s000/ }));
    await waitFor(async () => expect(await plan()).toEqual({ amount: 90000, currency: 'RUB' }));
    puts.mockRestore();
  });

  it('leaving the field saves at once; leaving the screen while typing loses nothing', async () => {
    const { unmount } = renderMoney('/money?tab=capital');
    const input = await field();
    await userEvent.type(input, '60000');
    act(() => input.blur());
    await waitFor(async () => expect(await plan()).toEqual({ amount: 60000, currency: 'RUB' }));
    await userEvent.click(input);
    await userEvent.type(input, '75000');
    unmount();
    await waitFor(async () => expect(await plan()).toEqual({ amount: 75000, currency: 'RUB' }));
  });

  it('an empty field shows the saved sum again', async () => {
    renderMoney('/money?tab=capital');
    const input = await field();
    await userEvent.click(input);
    expect(input).toHaveValue('');
    act(() => input.blur());
    expect(input).toHaveDisplayValue(/^90\s000$/);
    expect(await plan()).toEqual({ amount: 90000, currency: 'RUB' });
  });
});
