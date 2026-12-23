/** All segments of the first screen are lit by then: 60 × 9 ms + 200 ms. */
const LIGHT_UP_MS = 900;

let done = false;

/**
 * The segments light up once, when the app opens, not on every tab. The first row that has something to show
 * starts it for the whole page; the CSS does nothing with «Уменьшение движения».
 */
export function lightUpOnce(): void {
  if (done) return;
  done = true;
  const page = document.documentElement;
  page.dataset.opening = '';
  setTimeout(() => delete page.dataset.opening, LIGHT_UP_MS);
}
