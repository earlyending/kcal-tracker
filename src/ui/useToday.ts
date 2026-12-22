import { useSyncExternalStore } from 'react';
import { localDateString } from '../lib/date';

const TICK_MS = 30_000;

/**
 * Calls `check` whenever the app may have woken up: iOS keeps a home-screen app in memory for days
 * and resumes it without a reload. The timer covers midnight and the cases where Safari fires no event.
 */
export function onWake(check: () => void): () => void {
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  window.addEventListener('pageshow', check);
  const timer = setInterval(check, TICK_MS);
  return () => {
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('focus', check);
    window.removeEventListener('pageshow', check);
    clearInterval(timer);
  };
}

/** Today's local date; the screen re-renders by itself when a new day starts. */
export function useToday(): string {
  return useSyncExternalStore(onWake, () => localDateString());
}
