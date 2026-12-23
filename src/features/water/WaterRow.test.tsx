import 'fake-indexeddb/auto';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WaterRow } from './WaterRow';

const still = window.matchMedia;
const animate = vi.fn();
Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true });

afterEach(() => {
  window.matchMedia = still;
  animate.mockClear();
});

describe('the droplet of «+250»', () => {
  const press = async (times: number) => {
    render(<WaterRow date="2026-12-23" drinks={[]} goalMl={2250} />);
    const plus = screen.getByRole('button', { name: 'Добавить 250 мл воды' });
    for (let i = 0; i < times; i++) await userEvent.click(plus);
  };

  it('answers every press, also a quick second one', async () => {
    window.matchMedia = () => ({ matches: false }) as MediaQueryList;
    await press(2);
    expect(animate).toHaveBeenCalledTimes(2);
  });

  it('stands still with «Уменьшение движения»', async () => {
    await press(1);
    expect(animate).not.toHaveBeenCalled();
  });
});
