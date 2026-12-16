import { useCallback, useRef, useState } from 'react';

/**
 * Guards a save button against a double tap: while `run` is working, further taps are ignored.
 * The ref blocks re-entry synchronously (state updates are not instant).
 */
export function useOnce(): [busy: boolean, run: (fn: () => Promise<void>) => Promise<void>] {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await fn();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return [busy, run];
}
