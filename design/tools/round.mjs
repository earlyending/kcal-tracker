// node design/tools/round.mjs [sheet ...] → design/shots/round4-*.png: the pictures for the owner, several screens side by side
// one picture: [address, what to press first, height of the window, scroll to]
import { chromium, serve, ROOT } from './lib.mjs';
const H = 844, SHEETS = {
  diary: [['diary-morning'], ['diary'], ['diary-evening'], ['diary-over']],
  money: [['spending'], ['spending-over'], ['review'], ['capital']],
  new: [['add', ['[data-dish="0"]'], 1130], ['portion', [], 1130], ['profile', [], 1130, 9999], ['budget', [], 1130], ['stats', ['[data-sw="1"]'], 1130]],
  // for the designer, not for the owner
  long1: [['add', ['[data-dish="0"]'], 1500], ['portion', [], 1500], ['review', [], 1500], ['review', ['[data-claude]'], 1500, 9999]],
  long2: [['budget', ['[data-open="cafe"]'], 1500], ['stats', ['[data-sw="1"]'], 1500], ['stats', ['[data-stat="weight"]'], 1500], ['stats', ['[data-stat="total"]'], 1500]],
  low: [['diary', [], 1500, 9999], ['diary-over', [], 1500, 9999], ['spending', [], 1500, 700], ['review-empty', [], 1500]],
  narrow: [['diary-over', [], 1100], ['add', ['[data-dish="0"]'], 1100], ['spending-over', [], 1100], ['review', [], 1100], ['stats', ['[data-sw="1"]'], 1100], ['portion', [], 1100], ['budget', [], 1100]],
};
const names = process.argv.slice(2); const { s, base } = await serve(); const b = await chromium.launch();
for (const name of names.length ? names : ['diary', 'money', 'new']) {
  const width = name === 'narrow' ? 320 : 390;
  const pics = await Promise.all(SHEETS[name].map(async ([at, press = [], h = H, y = 0]) => { const ctx = await b.newContext({ viewport: { width, height: h }, deviceScaleFactor: name.startsWith('long') || ['low', 'narrow'].includes(name) ? 1 : 2, isMobile: true, hasTouch: true, locale: 'ru-RU' }); const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log(at, String(e))); await p.goto(`${base}/mock/index.html#${at}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
    for (const q of press) { await p.click(q); await p.waitForTimeout(400); } await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(500); const img = await p.screenshot(); await ctx.close(); return img; }));
  const page = await b.newPage({ viewport: { width: pics.length * (width + 20) + 20, height: 900 } });
  await page.setContent(`<body style="margin:20px 0 0 20px;background:#555;display:flex;align-items:flex-start;gap:20px">${pics.map((x) => `<img width=${width} src="data:image/png;base64,${x.toString('base64')}">`).join('')}`);
  await page.waitForLoadState('load'); await page.screenshot({ path: `${ROOT}/shots/round4-${name}.png`, fullPage: true }); await page.close(); console.log(`round4-${name}.png`);
}
await b.close(); s.close();
