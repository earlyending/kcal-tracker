import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { BottomNav } from '../app/BottomNav';
import { Answer } from './Answer';
import { Bar } from './Bar';
import { Cell, Cells, ChoiceCells } from './Cells';
import { cn } from './cn';
import { Segments } from './Segments';

describe('cn', () => {
  it('a text size and a text colour live together', () => {
    expect(cn('text-note text-muted', 'text-danger')).toBe('text-note text-danger');
    expect(cn('text-body', 'text-title')).toBe('text-title');
  });
});

describe('Segments', () => {
  const row = (ui: React.ReactElement) => {
    const { container } = render(ui);
    return [...container.querySelectorAll('i')].map((i) => i.className);
  };

  it('marks the goal and draws the line under the excess only', () => {
    const parts = [{ tint: 'fat', value: 89 } as const];
    const over = row(<Segments parts={parts} goal={70} />);
    expect(over).toHaveLength(45);
    expect(over.filter((c) => c.includes('past'))).toHaveLength(1);
    expect(over.findIndex((c) => c.includes('past'))).toBe(35);
    expect(over.filter((c) => c.includes('more'))).toHaveLength(10);
    // more protein is fine: a gap, no line
    const fine = row(<Segments parts={parts} goal={70} excess="fine" />);
    expect(fine.filter((c) => c.includes('past'))).toHaveLength(1);
    expect(fine.filter((c) => c.includes('more'))).toHaveLength(0);
  });

  it('is hidden from screen readers unless it has a name', () => {
    const { rerender } = render(<Segments parts={[]} goal={1} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    rerender(<Segments parts={[]} goal={1} label="Белки 0 из 140 г" />);
    expect(screen.getByRole('img', { name: 'Белки 0 из 140 г' })).toBeInTheDocument();
  });

  it('only segments added on the screen light up', () => {
    const water = (value: number) => (
      <Segments parts={[{ tint: 'water', value }]} goal={2000} length={32} lightNew />
    );
    const { container, rerender } = render(water(500));
    const fresh = () => container.querySelectorAll('.new').length;
    expect(fresh()).toBe(0);
    rerender(water(750));
    expect(fresh()).toBe(4);
    rerender(water(250)); // undone further than it was
    expect(fresh()).toBe(0);
    rerender(water(500));
    expect(fresh()).toBe(4);
  });
});

it('Bar: its length stays between empty and full, a broken number is empty', () => {
  render(
    <>
      {[0, 55, 140, -3, NaN].map((percent, i) => (
        <Bar key={i} tint="water" percent={percent} />
      ))}
    </>,
  );
  expect(screen.getAllByTestId('bar').map((b) => b.style.width)).toEqual([
    '0%',
    '55%',
    '100%',
    '0%',
    '0%',
  ]);
});

describe('Answer, Cells', () => {
  it('long numbers take smaller type', () => {
    const size = (value: string, sum?: boolean) => {
      const { unmount } = render(<Answer label="Осталось" value={value} sum={sum} testId="v" />);
      const name = /answer-\w+/.exec(screen.getByTestId('v').className)?.[0];
      unmount();
      return name;
    };
    expect(size('2 150')).toBe('answer-day');
    expect(size('86 400 ₽', true)).toBe('answer-sum');
    expect(size('1 279 100 ₽', true)).toBe('answer-long');
  });

  it('a cell is a button, a link or plain text', () => {
    const show = vi.fn();
    render(
      <MemoryRouter>
        <Cells>
          <Cell tint="lunch" value="592" onClick={show} label="Обед, 592 ккал" />
          <Cell tint="dinner" value="0" to="/add" label="Ужин, записей нет" />
          <Cell tint="fat" value="70 г" />
        </Cells>
      </MemoryRouter>,
    );
    screen.getByRole('button', { name: 'Обед, 592 ккал' }).click();
    expect(show).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Ужин, записей нет' })).toHaveTextContent('0');
    expect(screen.getByText('0')).not.toHaveClass('font-semibold');
  });

  it('the choice of a meal is a radio group', () => {
    const change = vi.fn();
    const icon = () => null;
    render(
      <ChoiceCells
        label="Приём пищи"
        value="lunch"
        onChange={change}
        options={[
          { value: 'lunch', title: 'Обед', icon, tint: 'lunch' },
          { value: 'dinner', title: 'Ужин', icon, tint: 'dinner' },
        ]}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Обед' })).toBeChecked();
    screen.getByRole('radio', { name: 'Ужин' }).click();
    expect(change).toHaveBeenCalledWith('dinner');
  });
});

describe('BottomNav', () => {
  it('the label of the open tab is bold, «Добавить» too', () => {
    const at = (path: string) => {
      const { unmount } = render(
        <MemoryRouter initialEntries={[path]}>
          <BottomNav />
        </MemoryRouter>,
      );
      const names = screen.getAllByRole('link').map((a) => a.textContent);
      const bold = screen
        .getAllByRole('link')
        .filter((a) => a.classList.contains('font-semibold'))
        .map((a) => a.textContent);
      unmount();
      return { names, bold };
    };
    expect(at('/')).toEqual({
      names: ['Дневник', 'Добавить', 'Статистика', 'Деньги', 'Профиль'],
      bold: ['Дневник'],
    });
    expect(at('/money').bold).toEqual(['Деньги']);
    expect(at('/add').bold).toEqual(['Добавить']);
    expect(at('/micros').bold).toEqual(['Профиль']); // the vitamins belong to the profile
  });
});
