/** Screens scroll inside <main id="page-scroll"> (see Layout), not the window. */
export const PAGE_SCROLL_ID = 'page-scroll';

export function scrollPageToTop(smooth = true): void {
  document
    .getElementById(PAGE_SCROLL_ID)
    ?.scrollTo?.({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
}
