import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useRolling } from './useRolling';

let frames: FrameRequestCallback[] = [];
beforeEach(() => {
  frames = [];
  vi.spyOn(performance, 'now').mockReturnValue(1000);
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const frame = (at: number) => act(() => frames.pop()?.(at));

it('runs to the new value in 420 ms, in tens, and ends exactly there', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const { result, rerender } = renderHook(({ ml }) => useRolling(ml), {
    initialProps: { ml: 333 },
  });
  expect(result.current).toBe(333);
  rerender({ ml: 583 });
  frame(1210);
  expect(result.current).toBe(460); // half of the way
  rerender({ ml: 833 }); // one more press on the way
  frame(1420);
  expect(result.current).toBe(833);
});

it('«Уменьшение движения»: at once', () => {
  const { result, rerender } = renderHook(({ ml }) => useRolling(ml), { initialProps: { ml: 0 } });
  rerender({ ml: 250 });
  frame(1000);
  expect(result.current).toBe(250);
});
