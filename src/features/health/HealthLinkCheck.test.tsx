import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { addDays, localDateString } from '../../lib/date';
import { HealthLinkCheck } from './HealthLinkCheck';

function mockClipboard(readText: () => Promise<string>) {
  Object.defineProperty(navigator, 'clipboard', { value: { readText }, configurable: true });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('HealthLinkCheck', () => {
  it('reads the shortcut text from the clipboard and lists the days', async () => {
    const today = localDateString();
    mockClipboard(() => Promise.resolve(`${addDays(today, -1)};412,4\n${today};640,52`));
    render(<HealthLinkCheck />);
    fireEvent.click(screen.getByRole('button', { name: '2. Вставить' }));
    expect(await screen.findByText(/Связь работает: дней — 2/)).toBeInTheDocument();
    expect(screen.getByText('641 ккал')).toBeInTheDocument();
    expect(screen.getByText('412 ккал')).toBeInTheDocument();
  });

  it('explains wrong text instead of showing zeros', async () => {
    mockClipboard(() => Promise.resolve('Активная энергия'));
    render(<HealthLinkCheck />);
    fireEvent.click(screen.getByRole('button', { name: '2. Вставить' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/нет данных об активности/);
  });

  it('falls back to a manual paste field when the clipboard is blocked', async () => {
    mockClipboard(() => Promise.reject(new Error('NotAllowedError')));
    render(<HealthLinkCheck />);
    fireEvent.click(screen.getByRole('button', { name: '2. Вставить' }));
    const field = await screen.findByLabelText('Текст из команды');
    fireEvent.change(field, { target: { value: `${localDateString()};300` } });
    expect(await screen.findByText(/Связь работает: дней — 1/)).toBeInTheDocument();
  });
});
