import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
// playwright-core is not a dependency of the app: npm install --prefix %TEMP% playwright-core (the browser is in %LOCALAPPDATA%/ms-playwright)
const require = createRequire(path.join(os.tmpdir(), 'node_modules', 'x.js'));
export const { chromium } = require('playwright-core');
export const ROOT = path.resolve(import.meta.dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
export const serve = () => new Promise((ok) => { const s = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (T[path.extname(p)] || 'text/plain') + '; charset=utf-8', 'cache-control': 'no-store' }); fs.createReadStream(p).pipe(r); });
  s.listen(0, '127.0.0.1', () => ok({ s, base: `http://127.0.0.1:${s.address().port}` })); });
export const SCREENS = ['diary', 'add', 'stats', 'spending', 'budget', 'capital', 'review', 'profile', 'portion', 'micros'], STEADY = ['stats', 'capital', 'review', 'profile', 'portion']; // the last: they do not change during the day
export const address = (screen, state = '') => `#${screen}${state ? '-' + state : ''}`;
export async function open(browser, base, screen, width, height = 844, scale = 2, state = '') {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, locale: 'ru-RU' }); const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}/mock/index.html${address(screen, state)}`); await page.waitForFunction(() => window.READY, null, { timeout: 8000 }).catch(() => errors.push('did not start'));
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700); return { page, errors, ctx };
}
