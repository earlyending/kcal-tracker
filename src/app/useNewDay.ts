import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { localDateString } from '../lib/date';
import { onWake } from '../ui/useToday';

/** A shorter break is still the same evening: 23:58 → 00:03 must not move the entry to the new day. */
export const AWAY_MS = 30 * 60_000;

/**
 * The address without yesterday's «today». Screens of the diary carry ?date= and ?meal=; after a
 * night they would keep writing to the day when the app was left open.
 * undefined: nothing to change (no date, or the user chose another day on purpose).
 */
export function withoutStaleDay(search: string, sessionDay: string): string | undefined {
  const params = new URLSearchParams(search);
  if (params.get('date') !== sessionDay) return undefined;
  params.delete('date');
  params.delete('meal');
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}

/** Back in the app on another day → the open screen switches to the new day, typed text stays. */
export function useNewDay() {
  const location = useLocation();
  const navigate = useNavigate();
  const current = useRef({ location, navigate });
  useEffect(() => {
    current.current = { location, navigate };
  });

  useEffect(() => {
    let sessionDay = localDateString();
    let seenAt = Date.now();
    return onWake(() => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      const away = now - seenAt >= AWAY_MS;
      seenAt = now;
      if (!away) return;
      const today = localDateString();
      if (today === sessionDay) return;
      const { location: at, navigate: go } = current.current;
      const search = withoutStaleDay(at.search, sessionDay);
      sessionDay = today;
      if (search !== undefined) {
        void go({ pathname: at.pathname, search }, { replace: true, state: at.state as unknown });
      }
    });
  }, []);
}
