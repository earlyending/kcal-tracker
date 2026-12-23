import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router';
import { PAGE_SCROLL_ID } from '../ui/scroll';
import { BottomNav } from './BottomNav';
import { ErrorBoundary } from './ErrorBoundary';

export function Layout() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const mainRef = useRef<HTMLElement>(null);
  // scroll position per history entry, so «Назад» returns to where the user was
  const positions = useRef(new Map<string, number>());
  const keyRef = useRef(location.key);
  useLayoutEffect(() => {
    keyRef.current = location.key;
  }, [location.key]);

  // The page scrolls inside <main>, not the window: reset it on a new screen, restore it on «Назад».
  useLayoutEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const saved = navigationType === 'POP' ? positions.current.get(location.key) : undefined;
    if (saved === undefined) {
      el.scrollTop = 0;
      return;
    }
    // content of live queries appears a moment later: retry for a few frames
    let tries = 0;
    let frame = 0;
    const restore = () => {
      el.scrollTop = saved;
      if (el.scrollTop < saved && tries++ < 10) frame = requestAnimationFrame(restore);
    };
    restore();
    return () => cancelAnimationFrame(frame);
    // only a change of screen matters; the diary changes days via ?date= on the same screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  return (
    <div className="relative h-full">
      <main
        id={PAGE_SCROLL_ID}
        ref={mainRef}
        onScroll={(e) => positions.current.set(keyRef.current, e.currentTarget.scrollTop)}
        // relative: hidden inputs (absolute) stay inside, otherwise they stretch the whole page and
        // it scrolls away together with the tab bar
        className="relative h-full overflow-y-auto"
        style={{
          paddingTop: 'max(env(safe-area-inset-top), 1rem)',
          // landscape: keep clear of the notch on the sides
          paddingLeft: 'max(env(safe-area-inset-left), 1rem)',
          paddingRight: 'max(env(safe-area-inset-right), 1rem)',
          paddingBottom: 'calc(var(--nav-space) + 1.5rem)',
          scrollPaddingBottom: 'calc(var(--nav-space) + var(--foot-h, 0px))',
        }}
      >
        <div className="mx-auto max-w-lg">
          {/* the tab bar stays: another section can still be opened */}
          <ErrorBoundary resetKey={`${location.key}${location.pathname}${location.search}`}>
            <Outlet />
          </ErrorBoundary>
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
