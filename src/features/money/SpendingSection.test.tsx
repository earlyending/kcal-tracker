import 'fake-indexeddb/auto';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../lib/db/db';
import { life } from '../../test/moneyLife';
import { fillMoney, limits, renderMoney } from '../../test/renderMoney';

const day = (date: string) => vi.setSystemTime(new Date(`${date}T12:00:00`));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  day('2026-12-23');
});
afterEach(() => {
  cleanup();
  db.close();
  vi.useRealTimers();
});

const short = () => screen.getByRole('region', { name: 'Коротко о месяце' });

describe('«Траты»', () => {
  it('spent of the limit, how much a day, what was dearer', async () => {
    await fillMoney(life(), limits({ '*': 110000 }));
    renderMoney('/money');
    expect(await screen.findByTestId('money-spent')).toHaveTextContent(/^87\s188 ₽/);
    expect(screen.getByText(/^из 110/)).toHaveTextContent(/110\s000 ₽/);
    expect(screen.getByTestId('money-change')).toHaveTextContent(/больше, чем к 22 ноября$/);
    expect(within(short()).getByRole('link', { name: /^Можно\s?тратить/ })).toHaveTextContent(
      /2\s535 ₽\s*в день/,
    );
    expect(within(short()).getByRole('link', { name: /^Разбор трат/ })).toHaveTextContent(
      'доставка',
    );
  });

  it('over the limit: how much is over, no sum for a day', async () => {
    await fillMoney(life(), limits({ '*': 80000 }));
    renderMoney('/money');
    expect(await screen.findByRole('link', { name: /^Сверх лимита/ })).toHaveTextContent(
      /\+7\s188 ₽/,
    );
    expect(screen.queryByText(/в день/)).toBeNull();
  });

  it('no limit: the answer without «из», the budget is one press away', async () => {
    await fillMoney(life());
    renderMoney('/money');
    expect(await screen.findByTestId('money-spent')).toHaveTextContent(/^87\s188 ₽$/);
    expect(screen.queryByText(/^из /)).toBeNull();
    expect(screen.getByRole('link', { name: /^Бюджет.*задать лимит/ })).toHaveAttribute(
      'href',
      '/money?tab=budget&p=2026-12',
    );
  });

  it('the first day of a month: zero and the full limit, the review is about the finished one', async () => {
    day('2027-01-01');
    await fillMoney(life(undefined, 31), limits({ '*': 110000 }));
    renderMoney('/money?p=2027-01');
    expect(await screen.findByTestId('money-spent')).toHaveTextContent(/^0 ₽/);
    expect(screen.getByTestId('money-period')).toHaveTextContent('данных нет');
    expect(screen.queryByTestId('money-change')).toBeNull();
    expect(screen.getByRole('link', { name: /^Можно\s?тратить/ })).toHaveTextContent(/3\s548 ₽/);
    expect(screen.getByRole('link', { name: /^Разбор трат/ })).toHaveTextContent('за декабрь 2026');
    expect(screen.getByText(/Операций за этот период ещё нет/)).toBeInTheDocument();
  });

  it('one month of data: nothing to compare with, no average', async () => {
    await fillMoney(life(['2026-12']));
    renderMoney('/money');
    await screen.findByTestId('money-spent');
    expect(screen.queryByTestId('money-change')).toBeNull();
    expect(screen.getByRole('link', { name: /^Разбор трат/ })).toHaveTextContent(
      'сравнить не с чем',
    );
    expect(screen.queryByRole('button', { name: /^По месяцам/ })).toBeNull();
  });

  it('a cell opens its category, the tray of the title turns to the year', async () => {
    const user = userEvent.setup();
    await fillMoney(life());
    renderMoney('/money');
    await user.click(await screen.findByRole('button', { name: /^Продукты, \d+\s% трат/ }));
    const food = await screen.findByRole('button', { name: /^Продукты14/ });
    expect(food).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Все 10 операций' })).toHaveAttribute(
      'href',
      expect.stringContaining('kind=spending'),
    );
    // six at first, the largest takes the whole width
    const bars = screen.getAllByTestId('category-bar').map((b) => parseFloat(b.style.width));
    expect(bars).toHaveLength(6);
    expect(bars[0]).toBe(100);
    expect(bars).toEqual([...bars].sort((a, b) => b - a));
    expect(screen.getByRole('button', { name: 'Ещё 7 категорий' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Декабрь' }));
    await user.click(screen.getByRole('button', { name: 'Год' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('2026 год'),
    );
    expect(screen.queryByRole('link', { name: /^Можно\s?тратить|^Бюджет/ })).toBeNull();
  });

  it('«Эта неделя»: money from Monday, the week before is one press away', async () => {
    const user = userEvent.setup();
    await fillMoney(life());
    renderMoney('/money');
    await user.click(await screen.findByRole('button', { name: /^Эта неделя/ }));
    const week = screen.getByTestId('money-week');
    expect(week).toHaveTextContent(/21.?–.?27 дек/);
    await user.click(screen.getByRole('button', { name: 'Предыдущая неделя' }));
    expect(week).toHaveTextContent(/14.?–.?20 дек/);
    expect(screen.getByText('Неделей раньше')).toBeInTheDocument();
  });
});
