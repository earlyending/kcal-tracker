// node design/tools/motion.mjs [rounds] [slowdown]: how smooth the built app is, with real motion and a slowed processor (3 rounds, 4 times).
// press: from the tap to the first frame that changed; settled: to the last change of the page; long: tasks over 50 ms; shift: layout shift (0 is still);
// frames: the longest gap between two frames and how many gaps were over 34 ms (two frames of 60 Hz). The middle of all rounds is printed.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { build, createServer, preview } from 'vite'; import { chromium, ROOT } from './lib.mjs'; import { history } from './app-lib.mjs';
const ROUNDS = Number(process.argv[2] ?? 3), SLOW = Number(process.argv[3] ?? 4), PORT = 6100 + (process.pid % 700), base = `http://localhost:${PORT}/kcal-tracker/`;
const root = path.resolve(ROOT, '..'), outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-'));
const seed = fs.readFileSync(path.join(ROOT, 'tools/app.mjs'), 'utf8').match(/page\.evaluate\(async \(\) => \{([\s\S]*?)\n\}\);/)[1];
// a long today: 8 foods more, so the diary scrolls
const long = history + `await db.log.bulkPut(['breakfast', 'lunch', 'snack', 'dinner'].flatMap((meal, m) => [0, 1, 2].map((i) => ({ id: 'long' + m + i, date: '2026-12-23', meal, foodId: 'hist-Гречка варёная', grams: 60 + i * 10, snapshot: { name: 'Гречка варёная', per100g: { kcal: 110, protein: 4.2, fat: 1.1, carbs: 21.3 } }, createdAt: Date.now() + i }))));`;

/** Runs in the page: the clock is moved, not frozen; a frozen one of Playwright replaces the frames too. */
const watch = (now) => {
  const by = new Date(now).getTime() - Date.now(), Real = Date;
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + by); } static now() { return Real.now() + by; } };
  const m = (window.motion = { t0: 0, first: 0, last: 0, tasks: [], shifts: [], gaps: [] });
  let prev = 0; const frame = (t) => { if (prev && m.t0) m.gaps.push(t - prev); prev = t; requestAnimationFrame(frame); }; requestAnimationFrame(frame);
  const start = (e) => { if (!m.t0) m.t0 = e.timeStamp; };
  for (const type of ['click', 'input']) addEventListener(type, start, true);
  new PerformanceObserver((l) => l.getEntries().forEach((e) => m.t0 && m.tasks.push(e.duration))).observe({ type: 'longtask' });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => m.t0 && m.shifts.push({ value: e.value, at: Math.round(e.startTime - m.t0), what: e.sources.slice(0, 2).map((s) => `${(s.node?.textContent ?? '').trim().slice(0, 28)} ${Math.round(s.previousRect.y)}>${Math.round(s.currentRect.y)}`).join('; ') }))).observe({ type: 'layout-shift' });
  document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => { if (!m.t0) return; if (!m.first) { m.first = -1; requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => { m.first = performance.now(); }; c.port2.postMessage(0); }); } m.last = performance.now(); })
    .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'data-state', 'aria-expanded'] }));
};
const middle = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
const rows = new Map();

async function round(p) {
  const measure = async (name, act, wait = 900) => { await p.waitForTimeout(250);
    await p.evaluate(() => Object.assign(window.motion, { t0: 0, first: 0, last: 0, tasks: [], shifts: [], gaps: [] })); await act(); await p.waitForTimeout(wait);
    const m = await p.evaluate(() => ({ ...window.motion })); if (!rows.has(name)) rows.set(name, []);
    rows.get(name).push({ press: m.first - m.t0, settled: m.last - m.t0, long: m.tasks.reduce((a, b) => a + b, 0), shift: m.shifts.reduce((a, s) => a + s.value, 0), gap: Math.max(0, ...m.gaps), lost: m.gaps.filter((g) => g > 34).length, shifts: m.shifts }); };
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  const scroll = (name) => measure(name, async () => { await p.evaluate(() => { window.motion.t0 = performance.now(); });
    for (const d of [-1500, -1500, 3000]) await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 420, yDistance: d, speed: 2600, gestureSourceType: 'touch' }); }, 100);
  const tab = (name) => p.locator('#bottom-bar').getByText(name, { exact: true }).tap();
  const button = (name, exact = false) => p.getByRole('button', { name, exact }).first();
  const show = (l) => l.evaluate((e) => e.scrollIntoView({ block: 'center' }));

  await p.goto(`${base}#/profile`); await p.waitForTimeout(1500);
  await measure('open «Дневник»', () => tab('Дневник')); await scroll('scroll «Дневник»');
  const menu = button('Обед: действия'); await show(menu); await measure('«⋯» of a meal opens', () => menu.tap()); await measure('«⋯» of a meal closes', () => p.touchscreen.tap(30, 60), 500);
  const day = button('За день'); await show(day); await measure('tray «За день» opens', () => day.tap()); await measure('tray «За день» closes', () => day.tap());
  const water = button('Добавить 250 мл воды'); await show(water); await measure('water «+250»', () => water.tap());
  await p.evaluate(() => { document.getElementById('page-scroll').scrollTop = 0; }); await measure('another day', () => p.locator('[aria-label="Предыдущий день"]').tap());
  await measure('open «Добавить»', () => tab('Добавить')); const field = p.getByRole('searchbox').or(p.getByLabel('Поиск продукта')).first(); await field.tap();
  for (const c of 'молоко') await measure('a letter in the search', () => p.keyboard.type(c), 450);
  await scroll('scroll what is found'); await p.evaluate(() => { document.getElementById('page-scroll').scrollTop = 0; });
  await measure('open «Статистика»', () => tab('Статистика')); await measure('tab «Вес»', () => p.getByRole('radio', { name: 'Вес' }).tap()); await measure('tab «Итоги»', () => p.getByRole('radio', { name: 'Итоги' }).tap()); await scroll('scroll «Итоги»');
  await measure('open «Деньги»', () => tab('Деньги')); await scroll('scroll «Траты»');
  await p.goto(`${base}#/money/ops`); await p.waitForTimeout(700); const op = p.locator('#page-scroll li button').first(); await measure('a sheet opens', () => op.tap()); await measure('a sheet closes', () => button('Закрыть').tap(), 600);
  await p.goto(`${base}#/money`); await p.waitForTimeout(700); await measure('tab «Бюджет»', () => p.getByRole('radio', { name: 'Бюджет' }).tap()); await measure('tab «Капитал»', () => p.getByRole('radio', { name: 'Капитал' }).tap()); await cdp.detach();
}

const b = await chromium.launch(); let server;
try {
  // the invented data goes in through the dev server, the built app then stands at the same address
  server = await createServer({ root, logLevel: 'error', server: { port: PORT, strictPort: true } }); await server.listen();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: 'dark', locale: 'ru-RU', serviceWorkers: 'block' });
  await ctx.addInitScript(watch, '2026-12-23T16:40:00'); await ctx.route(/coingecko|binance|cbr/, (r) => r.abort());
  const p = await ctx.newPage(); await p.goto(base); await p.waitForTimeout(1500); await p.addScriptTag({ path: path.join(ROOT, 'mock/data.js') });
  await p.evaluate(`(async () => {${seed}\n})()`); await p.evaluate(`(async () => { const { db } = await import('/kcal-tracker/src/lib/db/db.ts'); ${long} })()`); await p.waitForTimeout(1500);
  await p.goto('about:blank'); await server.close();
  process.env.NODE_ENV = 'production'; // the dev server leaves «development», React would be built twice as slow
  await build({ root, logLevel: 'error', build: { outDir, emptyOutDir: true } });
  server = await preview({ root, logLevel: 'error', build: { outDir }, preview: { port: PORT, strictPort: true } }); p.setDefaultTimeout(8000);
  for (let i = 0; i < ROUNDS; i++) await round(p);
  const n = (v, w = 7) => String(Math.round(v)).padStart(w); console.log(`processor ${SLOW} times slower, ${ROUNDS} rounds\n${''.padEnd(26)}  press settled   long  shift  gap ms  >34 ms`);
  for (const [name, all] of rows) { const of = (k) => middle(all.map((r) => r[k])); const press = name.startsWith('scroll') ? '      -       -' : n(of('press')) + n(of('settled'), 8);
    console.log(name.padEnd(26) + press + n(of('long')) + of('shift').toFixed(3).padStart(7) + n(of('gap'), 8) + n(of('lost'), 8)); const last = all.at(-1).shifts.filter((s) => s.value > 0.005); if (last.length && !name.startsWith('scroll')) console.log('   ' + last.slice(0, 3).map((s) => `${s.value.toFixed(3)} at ${s.at} ms: ${s.what}`).join('\n   ')); }
} finally { await b.close(); await server?.close(); fs.rmSync(outDir, { recursive: true, force: true }); }
