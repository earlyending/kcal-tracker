import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type SyntheticEvent,
} from 'react';
import { pagePosition, revealInPage, scrollPageTo } from './scroll';

/**
 * A tray that opens near the bottom bar slides up under the finger, so for a moment it takes no press:
 * the second half of a double press never hits a button inside. A message (Toast) does the same. The tests of the screens switch this off (src/test/setup.ts).
 */
export const TRAY = { deafMs: 600 };

/**
 * A name that opens a tray under itself. Spread `toggle` on the button and `tray` on the box;
 * use it directly where the name is not a plain strip (water, a category), otherwise take <Fold>.
 */
export function useFold({
  open: controlled,
  onOpenChange,
  defaultOpen = false,
}: { open?: boolean; onOpenChange?: (open: boolean) => void; defaultOpen?: boolean } = {}) {
  const id = useId();
  const [own, setOwn] = useState(defaultOpen);
  const open = controlled ?? own;
  const press = useRef<{ time: number; finger?: number; from: number }>(undefined);

  const set = (next: boolean) => {
    if (controlled === undefined) setOwn(next);
    onOpenChange?.(next);
  };

  useLayoutEffect(() => {
    if (!open || !press.current) return;
    const name = document.getElementById(`${id}name`);
    const tray = document.getElementById(`${id}tray`);
    if (name && tray) revealInPage(name, tray, press.current.finger);
  }, [open, id]);

  const deaf = (e: SyntheticEvent) => {
    if (!press.current || performance.now() - press.current.time >= TRAY.deafMs) return;
    e.preventDefault();
    e.stopPropagation();
  };

  return {
    open,
    toggle: {
      id: `${id}name`,
      'aria-expanded': open,
      'aria-controls': `${id}tray`,
      onClick: (e: MouseEvent) => {
        press.current = open
          ? undefined
          : {
              time: performance.now(),
              finger: e.detail > 0 ? e.clientY : undefined, // 0: pressed from a keyboard
              from: pagePosition(),
            };
        set(!open);
      },
    },
    tray: {
      id: `${id}tray`,
      hidden: !open,
      onClickCapture: deaf,
      onMouseDownCapture: deaf, // a field must not take the focus either
    },
    /** After an action inside: the tray closes, the page returns to where it stood before. */
    close: () => {
      const from = press.current?.from;
      press.current = undefined;
      set(false);
      document.getElementById(`${id}name`)?.focus({ preventScroll: true });
      if (from !== undefined) scrollPageTo(from);
    },
  };
}

export type FoldState = ReturnType<typeof useFold>;
