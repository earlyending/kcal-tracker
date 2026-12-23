import 'fake-indexeddb/auto';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../lib/db/db';
import { lateCard, life, op } from '../../test/moneyLife';
import { fillMoney, renderMoney } from '../../test/renderMoney';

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

const panel = async (name: string) =>
  (await screen.findByRole('heading', { name })).closest('section') as HTMLElement;

describe('«Разбор трат»', () => {
  it('how much could stay, which category is dearer than ever and why', async () => {
    await fillMoney(life());
    renderMoney('/money/review');
    // delivery: 11 400 ₽ against 3 600 ₽ in the dearest of three months
    expect(await screen.findByTestId('review-saving')).toHaveTextContent(/7\s800 ₽/);
    expect(screen.getByTestId('review-days')).toHaveTextContent(/1.?–.?22 декабря/);
    expect(screen.getByTestId('review-phrase')).toHaveTextContent(
      /^Всего ушло на \d+ % больше, чем к 22 ноября\. Одна категория дороже, чем в те же дни трёх прошлых месяцев\.$/,
    );
    const row = screen.getByRole('button', { name: /^Доставка еды/ });
    expect(row).toHaveTextContent(/\+7\s800 ₽/);
    expect(row).toHaveTextContent(/11\s400 ₽, раньше не больше 3\s600 ₽/);
    expect(row).toHaveTextContent('Чаще: 12 раз вместо 4');
  });

  it('small things, subscriptions, what is unlike the usual', async () => {
    const user = userEvent.setup();
    await fillMoney(life());
    renderMoney('/money/review');
    expect(await panel('Уходит понемногу')).toHaveTextContent(/Кофейня «Угол».*10 раз, обычно 3/);
    const subs = await panel('Подписки');
    expect(subs).toHaveTextContent(/Кино Плюс\s*подорожало: 499 ₽ в месяц, было 399 ₽/);
    await user.click(within(subs).getByRole('button', { name: /^Ещё 2 без изменений/ }));
    expect(subs).toHaveTextContent(/Яндекс Музыка\s*299 ₽ в месяц/);
    expect(subs).toHaveTextContent('Жильё и связь отдельно');
    const unusual = await panel('Не как обычно');
    // «0 ₽» may be a purchase that was not written down: the line leads there
    const pool = within(unusual).getByRole('link', { name: /^Спорт.*обычно.*Всё записано\?/ });
    expect(pool).toHaveAttribute('href', '/money/add');
    expect(unusual).toHaveTextContent('раньше не было');
  });

  it('«Спросить Claude» shows the whole text first, copies it and keeps the names here', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn((_: string) => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await fillMoney(life());
    renderMoney('/money/review');
    await user.click(await screen.findByRole('button', { name: 'Спросить Claude' }));
    const shown = screen.getByLabelText('Текст для Claude').textContent;
    expect(shown).toContain('СВОДКА ДЛЯ РАЗБОРА ТРАТ, версия');
    expect(shown).not.toMatch(/Мария|Хозяин|1234/);
    expect(writeText).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Скопировать' }));
    expect(writeText).toHaveBeenCalledExactlyOnceWith(shown);
    expect(await screen.findByText('Скопировано, вставьте в чат')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Кто есть кто/ }));
    const hidden = screen.getByText('перевод человеку 1').closest('li');
    expect(hidden).toHaveTextContent('Мария П.');
    expect(JSON.stringify(await db.settings.toArray())).not.toContain('Мария');

    // the phone does not let it copy: the text is selected
    writeText.mockRejectedValue(new Error('denied'));
    await user.click(screen.getByRole('button', { name: 'Скопировано, вставьте в чат' }));
    expect(await screen.findByText('Текст выделен, скопируйте его')).toBeInTheDocument();
    expect(window.getSelection()?.toString()).toContain('СВОДКА');
  });

  it('one month of data: no comparison, no invented saving', async () => {
    await fillMoney(life(['2026-12']));
    renderMoney('/money/review');
    expect(await screen.findByText(/нужны два полных месяца.*нет ни одного/)).toBeInTheDocument();
    expect(screen.queryByTestId('review-saving')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Не как обычно' })).toBeNull();
  });

  it('the first days of a month: the finished one is shown, the new one is not judged', async () => {
    const user = userEvent.setup();
    day('2027-01-03');
    await fillMoney([...life(undefined, 31), op('2027-01-02', -900, 'Продукты', 'Рынок')]);
    renderMoney('/money/review');
    expect(await screen.findByTestId('review-days')).toHaveTextContent('за декабрь 2026');
    expect(screen.getByTestId('review-phrase')).toHaveTextContent(/в любом из трёх прошлых/);
    await user.click(screen.getByRole('button', { name: 'Следующий месяц' }));
    expect(await screen.findByText(/Сравнивать рано/)).toHaveTextContent('только по 2-е число');
    expect(screen.queryByTestId('review-saving')).toBeNull();
  });

  it('nothing unusual: said calmly, without a zero saving', async () => {
    const plain = ['2026-09', '2026-10', '2026-11', '2026-12'].flatMap((m) =>
      [2, 5, 9, 12, 16, 19, 22].map((d) =>
        op(`${m}-${String(d).padStart(2, '0')}`, -1500, 'Продукты', 'Рынок'),
      ),
    );
    await fillMoney(plain);
    renderMoney('/money/review');
    expect(await screen.findByTestId('review-spent')).toHaveTextContent(/10\s500 ₽/);
    expect(screen.getByTestId('review-phrase')).toHaveTextContent('лишнего не видно');
    expect(screen.queryByTestId('review-saving')).toBeNull();
  });

  it('a statement that ends earlier and an operation without a rate are named', async () => {
    await fillMoney([
      ...lateCard(),
      op('2026-12-11', -100, 'Кафе и рестораны', 'Кофейня', { currency: 'THB' }),
    ]);
    renderMoney('/money/review');
    expect(await screen.findByText(/данные только по/)).toHaveTextContent('12 декабря');
    expect(screen.getByText(/Без курса и не вошли/)).toHaveTextContent('1 операция');
  });

  it('no operations at all', async () => {
    await fillMoney([]);
    renderMoney('/money/review');
    expect(await screen.findByText(/Разбирать пока нечего/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Спросить Claude' })).toBeNull(),
    );
  });
});
