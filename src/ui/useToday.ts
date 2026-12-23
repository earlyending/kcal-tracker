import { useSyncExternalStore } from 'react';
import { localDateString } from '../lib/date';
import { currentDay, onDayEnd } from '../lib/day';

const TICK_MS = 30_000;

/**
 * Calls `check` whenever the app may have woken up: iOS keeps a home-screen app in memory for days
 * and resumes it without a reload. The timer covers the new day and the cases where Safari fires no event.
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

const MINUTE = 60_000;

/** The clock, up to the next whole minute: a screen left open follows it. */
export function useMinute(): number {
  return useSyncExternalStore(onWake, () => Math.ceil(Date.now() / MINUTE)) * MINUTE;
}

function onNewDay(check: () => void): () => void {
  const stops = [onWake(check), onDayEnd(check)];
  return () => stops.forEach((stop) => stop());
}

/** Today for food, water and weight: it ends in the morning (lib/day.ts). Re-renders when a new day starts. */
export function useToday(): string {
  return useSyncExternalStore(onNewDay, currentDay);
}

/** Today of the calendar: for money, as in the bank. */
export function useCalendarToday(): string {
  return useSyncExternalStore(onWake, () => localDateString());
}
