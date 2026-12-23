import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { BottomNav } from '../app/BottomNav';
import { Answer } from './Answer';
import { Bar, PartsBar } from './Bar';
import { Cell, Cells, ChoiceCells } from './Cells';
import { cn } from './cn';

describe('cn', () => {
  it('a text size and a text colour live together', () => {
    expect(cn('text-note text-muted', 'text-danger')).toBe('text-note text-danger');
    expect(cn('text-body', 'text-title')).toBe('text-title');
  });
});

describe('PartsBar', () => {
  const draw = (ui: React.ReactElement) => {
    const { container, unmount } = render(ui);
    const all = (id: string) => [
      ...container.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`),
    ];
    const line = {
      before: all('bar-part').map((e) => e.style.flexBasis),
      past: all('bar-past').map((e) => e.style.flexBasis),
      goal: all('bar-goal').length,
      rest: all('bar-rest').map((e) => e.style.flexBasis),
      colours: [...container.querySelectorAll<HTMLElement>('[style*="background"]')].map(
        (e) => e.style.backgroundColor,
      ),
    };
    unmount();
    return line;
  };
  const RED = 'var(--color-danger)';

  it('within the goal: parts and a dark rest, no mark; one value is the plain line', () => {
    const parts = [{ tint: 'fat', value: 35 } as const, { tint: 'carbs', value: 14 } as const];
    const line = draw(<PartsBar parts={parts} goal={70} />);
    expect(line).toMatchObject({ before: ['50%', '20%'], past: [], goal: 0 });
    expect(line.rest).toHaveLength(1);
    render(<PartsBar parts={parts.slice(0, 1)} goal={70} />);
    expect(screen.getByTestId('bar').style.width).toBe('50%');
    cleanup();
    // no goal, one scale: what is missing to the longest line is not «left»
    expect(draw(<PartsBar parts={parts.slice(0, 1)} full={70} />)).toMatchObject({
      before: ['50%'],
      rest: [],
    });
  });

  it('one value past the goal: a mark and another colour; more protein keeps its own', () => {
    const parts = [{ tint: 'fat', value: 100 } as const];
    const over = draw(<PartsBar parts={parts} goal={75} />);
    expect(over).toMatchObject({ before: ['75%'], past: ['25%'], goal: 1, rest: [] });
    expect(over.colours).toEqual(['var(--color-fat)', RED]);
    const fine = draw(<PartsBar parts={parts} goal={75} excess="fine" />);
    expect(fine.goal).toBe(1);
    expect(fine.colours).toEqual(['var(--color-fat)', 'var(--color-fat)']);
  });

  it('several parts keep their colours, a red line runs under what is past the goal', () => {
    const line = draw(
      <PartsBar
        parts={[
          { tint: 'lunch', value: 60 },
          { tint: 'dinner', value: 40 },
        ]}
        goal={80}
      />,
    );
    expect(line).toMatchObject({ before: ['60%', '20%'], past: ['20%'], goal: 1 });
    expect(line.colours).toEqual([
      'var(--color-lunch)',
      'var(--color-dinner)',
      'var(--color-dinner)',
      RED,
    ]);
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
