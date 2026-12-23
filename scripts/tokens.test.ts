import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TINTS } from '../src/ui/tint.ts';

// The colours of src/index.css: every tint exists, and what is written can be read (WCAG AA).
const css = readFileSync('src/index.css', 'utf8');

function token(name: string): string {
  const value = new RegExp(`--color-${name}: (#[0-9a-f]{6})`).exec(css)?.[1];
  if (!value) throw new Error(`no token --color-${name}`);
  return value;
}

function light(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const x = light(token(a));
  const y = light(token(b));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe('design tokens', () => {
  it('every tint has a colour that is seen on a panel, 3:1 or better', () => {
    for (const tint of TINTS) expect(contrast(tint, 'surface'), tint).toBeGreaterThanOrEqual(3);
  });

  it('text has 4.5:1 on every ground', () => {
    for (const ground of ['bg', 'surface', 'pressed', 'raised']) {
      for (const text of ['text', 'muted', 'axis', 'accent', 'ok', 'danger', 'warning']) {
        expect(contrast(text, ground), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const ground of ['accent', 'danger']) {
      expect(contrast('ink', ground), `ink on ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
