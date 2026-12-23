import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ToastProvider, useToast } from './Toast';

function Presses() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast({ text: 'Записано', done: true })}>Записать</button>
      <button onClick={() => toast({ text: 'Копировать нечего: записей нет' })}>Копировать</button>
    </>
  );
}

describe('Toast', () => {
  it('shows the check only when something was done, a new one for every message', async () => {
    render(
      <ToastProvider>
        <Presses />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Записать' }));
    expect(screen.getByRole('status')).toHaveTextContent(/^Записано$/);
    const first = screen.getByTestId('toast-check');
    await userEvent.click(screen.getByRole('button', { name: 'Записать' }));
    expect(screen.getByTestId('toast-check')).not.toBe(first); // it draws itself again
    await userEvent.click(screen.getByRole('button', { name: 'Копировать' }));
    expect(screen.getByRole('status')).toHaveTextContent('Копировать нечего');
    expect(screen.queryByTestId('toast-check')).not.toBeInTheDocument();
  });
});
