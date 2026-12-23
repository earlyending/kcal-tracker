import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
import { TRAY } from '../ui/useFold';

// Data comes from live queries a moment later; on a busy machine the moment is longer than the usual second.
configure({ asyncUtilTimeout: 4000 });

afterEach(() => {
  cleanup();
});

// jsdom lacks a few browser APIs that Radix UI (menus, dialogs) relies on.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.setPointerCapture = () => undefined;
}
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => undefined;

// The screens are tested with «Уменьшение движения»: numbers do not run (useRolling.test.ts does).
window.matchMedia = (query: string) =>
  ({ matches: query.includes('prefers-reduced-motion') }) as MediaQueryList;

// The tests of the screens press buttons of a tray right after opening it; Fold.test.tsx checks the pause itself.
TRAY.deafMs = 0;
