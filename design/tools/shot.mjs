// node design/tools/shot.mjs [width] [screen] [state: day|morning|evening|over] → pictures in design/shots (not in git)
// names: diary-fold.png is the first view, diary-1.png, -2 … the whole page; -320, -over follow the screen
import fs from 'node:fs';
import { chromium, serve, open, SCREENS, ROOT } from './lib.mjs';
const [w = '390', only, hour = ''] = process.argv.slice(2), state = hour === 'day' ? '' : hour; fs.mkdirSync(`${ROOT}/shots`, { recursive: true }); const { s, base } = await serve(); const b = await chromium.launch(); const tag = (w === '390' ? '' : `-${w}`) + (state ? '-' + state : '');
await Promise.all((only ? [only] : SCREENS).map(async (screen) => { const { page, errors, ctx } = await open(b, base, screen, +w, 844, 2, state);
  await page.screenshot({ path: `${ROOT}/shots/${screen}${tag}-fold.png` });
  const h = await page.evaluate(() => document.documentElement.scrollHeight); const n = Math.ceil(h / 1000);
  await page.setViewportSize({ width: +w, height: h }); await page.waitForTimeout(300);
  for (let i = 0; i < n; i++) await page.screenshot({ path: `${ROOT}/shots/${screen}${tag}-${i + 1}.png`, clip: { x: 0, y: i * 1000, width: +w, height: Math.min(1000, h - i * 1000) } });
  console.log(`${screen}: ${h}px tall, ${n} pieces`, errors.length ? 'ERRORS ' + errors.join(' | ') : ''); await ctx.close(); }));
await b.close(); s.close();
