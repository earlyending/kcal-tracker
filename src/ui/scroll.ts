/** Screens scroll inside <main id="page-scroll"> (see Layout), not the window. */
export const PAGE_SCROLL_ID = 'page-scroll';
/** The bottom bar covers the lower edge of the page. */
export const BOTTOM_BAR_ID = 'bottom-bar';

const page = () => document.getElementById(PAGE_SCROLL_ID);

export function scrollPageToTop(smooth = true): void {
  page()?.scrollTo?.({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
}

/** iPhone «Уменьшение движения» */
export const prefersStill = (): boolean =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const glide = (): ScrollBehavior => (prefersStill() ? 'auto' : 'smooth');

export const pagePosition = () => page()?.scrollTop ?? 0;

export function scrollPageTo(top: number): void {
  page()?.scrollTo?.({ top, behavior: glide() });
}

/** For the box that scrollPageToPanel() brings up: it stays clear of the clock of the iPhone. */
export const SCROLL_TARGET = 'scroll-mt-[calc(env(safe-area-inset-top)+10px)]';

/** Brings a panel to the top edge: a cell of the legend leads to its records. */
export function scrollPageToPanel(id: string): void {
  document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: glide() });
}

/** The button of a long form is always in reach, the wrong field may be far above it: it comes into view. */
export function revealFirstError(): void {
  requestAnimationFrame(() =>
    page()
      ?.querySelector('[aria-invalid="true"], [role="alert"]')
      ?.scrollIntoView({ block: 'center', behavior: glide() }),
  );
}

type Span = { top: number; bottom: number };

/**
 * How far the page slides to show something that has just opened: 0 if it is visible already.
 * Its name never leaves the top edge, and a red button never comes to rest under the finger.
 */
export function revealShift({
  name,
  end,
  visible,
  room,
  red,
  finger,
}: {
  /** Top of the pressed name */
  name: number;
  /** Bottom of what has opened */
  end: number;
  visible: Span;
  /** How far the page can still slide */
  room: number;
  red?: Span;
  /** Height of the finger on the screen; undefined for a keyboard */
  finger?: number;
}): number {
  const shift = Math.min(end - visible.bottom, name - visible.top, room);
  if (shift <= 0) return 0;
  if (!red || finger === undefined) return shift;
  const near = 8;
  const clear = finger <= red.top - shift - near || finger >= red.bottom - shift + near;
  if (clear) return shift;
  // a little further, so that the button passes the finger; at the end of the page stop before it
  const further = red.bottom + near - finger;
  return further <= room ? further : Math.max(0, red.top - near - finger);
}

/** Slides the page only if `opened` lies under the bottom bar or the foot of a form. Buttons that delete are marked with data-red. */
export function revealInPage(name: Element, opened: Element, finger?: number): void {
  const el = page();
  if (!el) return;
  // the foot of a long form rests on the bottom bar
  const edge = el.querySelector('[data-foot]') ?? document.getElementById(BOTTOM_BAR_ID);
  const bar = edge?.getBoundingClientRect().top;
  const by = revealShift({
    name: name.getBoundingClientRect().top,
    end: opened.getBoundingClientRect().bottom,
    visible: {
      top: parseFloat(getComputedStyle(el).paddingTop) || 0, // clear of the clock of the iPhone
      bottom: (bar ?? window.innerHeight) - 10,
    },
    room: el.scrollHeight - el.clientHeight - el.scrollTop,
    red: opened.querySelector('[data-red]')?.getBoundingClientRect(),
    finger,
  });
  if (by > 0) el.scrollBy?.({ top: by, behavior: glide() });
}
