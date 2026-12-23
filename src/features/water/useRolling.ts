import { useEffect, useRef, useState } from 'react';
import { prefersStill } from '../../ui/scroll';

const ROLL_MS = 420;

/** A number that runs to its new value: the answer to a press. The first value stands at once. */
export function useRolling(value: number): number {
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  useEffect(() => {
    const from = last.current;
    if (from === value) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const k = prefersStill() ? 1 : Math.min(1, Math.max(0, (now - start) / ROLL_MS));
      last.current = k === 1 ? value : Math.round((from + (value - from) * k) / 10) * 10;
      setShown(last.current);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}
