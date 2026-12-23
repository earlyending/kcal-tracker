// The real app in a throwaway browser with invented data. Starts its own dev server and stops it: nothing is left running.
// The database lives only in this browser window: the owner's data is never touched.
import fs from 'node:fs'; import path from 'node:path'; import { createServer } from 'vite'; import { chromium, ROOT } from './lib.mjs';
export const SHOTS = path.join(ROOT, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 5200 + (process.pid % 700), base = `http://localhost:${PORT}/kcal-tracker/`;
const seed = fs.readFileSync(path.join(ROOT, 'tools/app.mjs'), 'utf8').match(/page\.evaluate\(async \(\) => \{([\s\S]*?)\n\}\);/)[1];

/** Runs `work(browser)` and always closes the browser and the server. */
export async function withApp(work) {
  const server = await createServer({ root: path.resolve(ROOT, '..'), logLevel: 'error', server: { port: PORT, strictPort: true } });
  await server.listen(); const b = await chromium.launch();
  try { await work(b); } finally { await b.close(); await server.close(); }
}

/** `extra`: code that changes the data, `db` is at hand: "await db.weights.clear();". `big`: page text 125 %. */
export async function openApp(b, { width = 390, height = 844, now = '2026-12-23T16:40:00', extra = '', scale = 1.5 } = {}) {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: true, isMobile: true, colorScheme: 'dark', locale: 'ru-RU', reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && !/ERR_FAILED|Failed to load|camera|getUserMedia/.test(m.text()) && p.errors.push(m.text().slice(0, 160)));
  await p.clock.setFixedTime(new Date(now)); // the day of the invented data
  await p.route(/coingecko|binance|cbr/, (r) => r.abort());
  await p.goto(base); await p.waitForTimeout(900);
  await p.addScriptTag({ path: path.join(ROOT, 'mock/data.js') });
  await p.evaluate(`(async () => {${seed}\n})()`);
  if (extra) await p.evaluate(`(async () => { const { db } = await import('/kcal-tracker/src/lib/db/db.ts'); ${extra} })()`);
  return p;
}
/** go(p, '/money?tab=budget') */
export const go = async (p, route, wait = 600) => { await p.goto(`${base}#${route}`); await p.waitForTimeout(wait); await p.evaluate(() => document.fonts.ready); };
export const bigText = async (p) => { await p.evaluate(() => { document.documentElement.style.fontSize = '20px'; }); await p.waitForTimeout(200); };
/** The whole page, not only what fits the phone. */
export async function full(p, max = 6000) { const { width, height } = p.viewportSize(); const h = await p.evaluate(() => Math.ceil(document.getElementById('page-scroll').scrollHeight));
  await p.setViewportSize({ width, height: Math.min(max, Math.max(500, h)) }); await p.waitForTimeout(250); const img = await p.screenshot(); await p.setViewportSize({ width, height }); return img; }
/** Pictures side by side: design/shots/<name>.png (not in git). */
export async function sheet(b, name, imgs, width, titles = []) { const pg = await b.newPage({ viewport: { width: imgs.length * (width + 20) + 20, height: 900 }, deviceScaleFactor: 1.5 });
  await pg.setContent(`<body style="margin:20px 0 20px 20px;background:#3a3a40;color:#fff;font:600 18px system-ui;display:flex;align-items:flex-start;gap:20px">${imgs.map((x, i) => `<div>${titles[i] ? `<p style="margin:0 0 10px">${titles[i]}</p>` : ''}<img style="display:block" width=${width} src="data:image/png;base64,${x.toString('base64')}"></div>`).join('')}`);
  await pg.waitForLoadState('load'); await pg.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); await pg.close(); }
/** What sticks out of the screen, is cut, lies on other text, or is smaller than 44 px. */
export const audit = (p) => p.evaluate(() => {
  const out = []; const W = innerWidth; const main = document.getElementById('page-scroll'); if (!document.querySelector('h1')) out.push('no title'); if (!main) return ['no page'];
  if (main.scrollWidth > main.clientWidth) out.push('page scrolls sideways ' + main.scrollWidth);
  for (const e of main.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('.sr-only')) continue; const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) continue;
    if (r.right > W - 1 || r.left < 0) out.push('outside: ' + e.textContent.slice(0, 40)); const cs = getComputedStyle(e);
    if (!e.closest('select') && e.scrollWidth > e.clientWidth + 1 && !['visible', 'auto'].includes(cs.overflowX) && cs.display !== 'inline') out.push('cut: ' + e.textContent.slice(0, 50)); }
  for (const e of main.querySelectorAll('button, a, input:not([type=file]), select')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.sr-only') || getComputedStyle(e).display === 'inline') continue; const l = e.tagName === 'INPUT' ? (e.closest('label')?.getBoundingClientRect() ?? r) : r; if (l.height < 43.5 || l.width < 43.5) out.push(`small ${Math.round(l.width)}x${Math.round(l.height)}: ` + (e.getAttribute('aria-label') || e.textContent).slice(0, 40)); }
  for (const e of main.querySelectorAll('p, span, button, a, div')) { if (getComputedStyle(e).display !== 'flex') continue; const k = [...e.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width); for (let i = 1; i < k.length; i++) if (k[i].left < k[i - 1].right - 1 && k[i].top < k[i - 1].bottom - 1 && k[i].bottom > k[i - 1].top + 1) { out.push('overlap in: ' + e.textContent.slice(0, 60)); break; } }
  return [...new Set(out)];
});
/** For `extra`: 52 earlier days of invented food: mostly within the norm, some days over or under it, some without records. */
export const history = `{ const foods = [['breakfast', 'Овсянка на молоке', 102, 3.6, 3.2, 14.6, 250], ['breakfast', 'Кофе с молоком', 26, 1.4, 1.3, 2.2, 200], ['lunch', 'Куриная грудка запечённая', 165, 31, 3.6, 0, 170], ['lunch', 'Гречка варёная', 110, 4.2, 1.1, 21.3, 220], ['snack', 'Творог 5 %', 121, 17.2, 5, 1.8, 180], ['dinner', 'Гречка варёная', 110, 4.2, 1.1, 21.3, 250], ['dinner', 'Лосось запечённый', 206, 22, 13, 0, 160], ['dinner', 'Салат из огурцов и помидоров с маслом', 72, 0.9, 5.4, 4.3, 200], ['snack', 'Орехи грецкие', 654, 15.2, 65.2, 7, 45]];
  const out = [], day = (n) => { const d = new Date(2026, 11, 23 - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  for (let n = 1; n <= 52; n++) { if ([9, 10, 24, 38].includes(n)) continue; const k = [3, 12, 13, 27, 33, 41].includes(n) ? 1.3 : [6, 19, 30].includes(n) ? 0.7 : 1 + ((n * 7) % 9 - 4) / 100;
    foods.forEach(([meal, name, kcal, protein, fat, carbs, grams], i) => out.push({ id: 'h' + n + '-' + i, date: day(n), meal, foodId: 'hist-' + name, grams: Math.round(grams * k), snapshot: { name, per100g: { kcal, protein, fat, carbs } }, createdAt: new Date(2026, 11, 23 - n, 9 + i).getTime() })); }
  await db.log.bulkPut(out); const seen = new Map(foods.map((f) => [f[1], f])); await db.foods.bulkPut([...seen.values()].map(([, name, kcal, protein, fat, carbs]) => ({ id: 'hist-' + name, source: 'custom', name, per100g: { kcal, protein, fat, carbs, fiber: 2.4, sugar: 3, salt: 0.6 }, servings: [], updatedAt: Date.now() }))); }
`;
