import { useRef, useState, type ReactNode, type TouchEvent } from 'react';

const BUTTON_WIDTH = 96;
const OPEN_THRESHOLD = 48;

/**
 * A list row that reveals a red «Удалить» button when swiped left (like iOS lists).
 * A horizontal swipe on the row is not passed to the parent (the diary's day swipe).
 * While open, a tap on the row closes it instead of opening the item.
 */
export function SwipeRow({
  children,
  onDelete,
  label,
  background = 'bg-surface',
}: {
  children: ReactNode;
  onDelete: () => void;
  /** Accessible name of the row, used for the button: «Удалить: Гречка» */
  label: string;
  /** Must match what is behind the row, so the button stays hidden until swiped */
  background?: 'bg-surface' | 'bg-bg';
}) {
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState<number>();
  const start = useRef<{ x: number; y: number; dir?: 'h' | 'v' }>(undefined);

  function onTouchStart(e: TouchEvent) {
    const t = e.touches[0];
    if (t) start.current = { x: t.clientX, y: t.clientY };
  }
  function onTouchMove(e: TouchEvent) {
    const s = start.current;
    const t = e.touches[0];
    if (!s || !t) return;
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (!s.dir && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      // a slightly diagonal swipe still counts as sideways
      s.dir = Math.abs(dx) >= Math.abs(dy) * 0.8 ? 'h' : 'v';
    }
    if (s.dir !== 'h') return;
    e.stopPropagation();
    const base = open ? -BUTTON_WIDTH : 0;
    setDrag(Math.max(-BUTTON_WIDTH * 1.3, Math.min(0, base + dx)));
  }
  function onTouchEnd(e: TouchEvent) {
    const s = start.current;
    start.current = undefined;
    if (s?.dir !== 'h') return;
    e.stopPropagation(); // the diary must not change the day
    setOpen((drag ?? 0) < -OPEN_THRESHOLD);
    setDrag(undefined);
  }

  const offset = drag ?? (open ? -BUTTON_WIDTH : 0);
  const showButton = open || (drag !== undefined && drag < 0);

  return (
    <div
      className="relative touch-pan-y overflow-hidden"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      data-testid="swipe-row"
    >
      {showButton && (
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onDelete();
          }}
          aria-label={`Удалить: ${label}`}
          className="bg-danger text-ink text-body absolute inset-y-0 right-0 font-semibold"
          style={{ width: BUTTON_WIDTH }}
        >
          Удалить
        </button>
      )}
      <div
        className={`${background} relative ${drag === undefined ? 'transition-transform duration-200' : ''}`}
        style={{ transform: `translateX(${offset}px)` }}
        onClickCapture={(e) => {
          if (!open) return;
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
        }}
      >
        {children}
      </div>
    </div>
  );
}
