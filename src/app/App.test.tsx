import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from './App';

// The service worker does not exist in tests.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => undefined],
    offlineReady: [false, () => undefined],
    updateServiceWorker: () => Promise.resolve(),
  }),
}));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App shell', () => {
  it('shows the diary and four bottom tabs', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'Дневник' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Основная навигация' });
    for (const label of ['Дневник', 'Добавить', 'Статистика', 'Профиль']) {
      expect(nav).toHaveTextContent(label);
    }
  });

  it('navigates between tabs and opens diagnostics from the profile', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(screen.getByRole('link', { name: 'Статистика' }));
    expect(screen.getByRole('heading', { name: 'Статистика' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Профиль' }));
    await user.click(screen.getByRole('link', { name: /Диагностика/ }));
    expect(screen.getByRole('heading', { name: 'Диагностика' })).toBeInTheDocument();
  });

  it('redirects unknown addresses to the diary', () => {
    renderAt('/nope');
    expect(screen.getByRole('heading', { name: 'Дневник' })).toBeInTheDocument();
  });
});
