import { expect, it } from 'vitest';
import { waterRowLength } from './waterLength';

it('four segments a glass; two for a large goal, so that they can be told apart', () => {
  expect(waterRowLength(2250)).toBe(36);
  expect(waterRowLength(2000)).toBe(32);
  expect(waterRowLength(500)).toBe(8);
  expect(waterRowLength(2100)).toBe(34);
  expect(waterRowLength(3750)).toBe(60);
  expect(waterRowLength(4000)).toBe(32);
  expect(waterRowLength(6000)).toBe(48);
});
