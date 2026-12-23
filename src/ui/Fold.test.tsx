import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Fold } from './Fold';
import { Pill, Pills } from './Pills';
import { revealShift } from './scroll';
import { ToastProvider, useToast } from './Toast';
import { TRAY } from './useFold';

function Remove({ onUndo }: { onUndo: () => void }) {
  const toast = useToast();
  return (
    <button onClick={() => toast({ text: 'Убрано', actionLabel: 'Отменить', onAction: onUndo })}>
      Убрать
    </button>
  );
}

describe('Fold', () => {
  let now = 0;
  beforeEach(() => {
    now = 10_000;
    TRAY.deafMs = 600;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    TRAY.deafMs = 0;
    vi.restoreAllMocks();
  });

  it('opens and closes, and says so to screen readers', async () => {
    render(
      <Fold title="Завтрак" answer="414" answerLabel="414 ккал">
        <p>Записано в 08:20</p>
      </Fold>,
    );
    const name = screen.getByRole('button', { name: /Завтрак.*414 ккал/ });
    expect(name).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Записано в 08:20')).not.toBeInTheDocument();
    await userEvent.click(name);
    expect(name).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Записано в 08:20')).toBeVisible();
    expect(document.getElementById(name.getAttribute('aria-controls') ?? '')).toBeVisible();
    await userEvent.click(name);
    expect(screen.queryByText('Записано в 08:20')).not.toBeInTheDocument();
  });

  it('«Отменить» that appears under the finger ignores the second half of a double press', async () => {
    const undo = vi.fn();
    render(
      <ToastProvider>
        <Remove onUndo={undo} />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Убрать' }));
    now += 200;
    await userEvent.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(undo).not.toHaveBeenCalled();
    now += 400;
    await userEvent.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(undo).toHaveBeenCalledOnce();
  });

  it('takes no press and gives no focus for 600 ms after opening', async () => {
    const clear = vi.fn();
    render(
      <Fold title="Завтрак">
        <input aria-label="Своё" />
        <Pills>
          <Pill danger onClick={clear}>
            Очистить
          </Pill>
        </Pills>
      </Fold>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Завтрак' }));
    now += 599;
    await userEvent.click(screen.getByRole('button', { name: 'Очистить' }));
    await userEvent.click(screen.getByLabelText('Своё'));
    expect(clear).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Своё')).not.toHaveFocus();
    now += 1;
    await userEvent.click(screen.getByRole('button', { name: 'Очистить' }));
    expect(clear).toHaveBeenCalledOnce();
  });

  it('closes itself after an action and gives the focus back to the name', async () => {
    render(
      <Fold title="Вода">
        {(close) => (
          <button type="button" onClick={close}>
            Убрать
          </button>
        )}
      </Fold>,
    );
    const name = screen.getByRole('button', { name: 'Вода' });
    await userEvent.click(name);
    now += 700;
    await userEvent.click(screen.getByRole('button', { name: 'Убрать' }));
    expect(name).toHaveAttribute('aria-expanded', 'false');
    expect(name).toHaveFocus();
  });

  it('can be opened from outside and then listens at once', () => {
    const press = vi.fn();
    render(
      <Fold title="Обед" open onOpenChange={() => undefined}>
        <Pill onClick={press}>Добавить</Pill>
      </Fold>,
    );
    act(() => screen.getByRole('button', { name: 'Добавить' }).click());
    expect(press).toHaveBeenCalledOnce();
  });
});

describe('revealShift', () => {
  const visible = { top: 60, bottom: 700 };

  it('does not move the page when the tray is visible', () => {
    expect(revealShift({ name: 300, end: 500, visible, room: 900 })).toBe(0);
  });

  it('slides just enough, and never hides the name', () => {
    expect(revealShift({ name: 600, end: 780, visible, room: 900 })).toBe(80);
    expect(revealShift({ name: 600, end: 2000, visible, room: 900 })).toBe(540);
    expect(revealShift({ name: 600, end: 780, visible, room: 30 })).toBe(30);
  });

  it('a red button never comes to rest under the finger', () => {
    const red = { top: 680, bottom: 724 };
    // 80 px would bring it to 600–644, right under the finger at 620
    const by = revealShift({ name: 600, end: 780, visible, room: 900, red, finger: 620 });
    expect(red.bottom - by).toBeLessThan(620);
    // at the end of the page it stays below the finger instead
    const less = revealShift({ name: 600, end: 780, visible, room: 90, red, finger: 620 });
    expect(red.top - less).toBeGreaterThan(620);
    // far from the finger, or pressed from a keyboard: the usual way
    expect(revealShift({ name: 600, end: 780, visible, room: 900, red, finger: 560 })).toBe(80);
    expect(revealShift({ name: 600, end: 780, visible, room: 900, red })).toBe(80);
  });
});
