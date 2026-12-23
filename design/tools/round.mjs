// node design/tools/round.mjs [sheet ...] → design/shots/round4-*.png: the pictures for the owner, several screens side by side
// one picture: [address, what to press first, height of the window, scroll to]
import { chromium, serve, ROOT } from './lib.mjs';
const H = 844, SHEETS = {
  diary: [['diary-morning'], ['diary'], ['diary-evening'], ['diary-over']],
  money: [['spending'], ['spending-over'], ['review'], ['capital']],
  new: [['add', [], 1020], ['stats', ['[data-sw="1"]'], 1020], ['stats', ['[data-stat="weight"]'], 1020], ['stats', ['[data-stat="total"]'], 1020], ['budget', [], 1020], ['profile', [], 1020], ['portion', [], 1020]],
  // for the designer, not for the owner
  long1: [['add', ['[data-dish="0"]'], 1500], ['portion', [], 1500], ['review', [], 1500], ['review', ['[data-claude]'], 1500, 9999]],
  long2: [['budget', ['[data-open="cafe"]', '[data-fold]'], 1300], ['stats', ['[data-fold]', '[aria-controls="t-foods"]'], 1300], ['stats', ['[data-stat="weight"]', '[aria-controls="t-pace"]', '[aria-controls="t-burn"]'], 1300], ['profile', ['[data-fold]'], 1300], ['portion', ['[aria-controls="t-own"]', '[aria-controls="t-how"]'], 1300], ['add', ['[data-dish="0"]'], 1300]], // everything that hides, open
  hours: [['diary-morning', [], 1600], ['diary', [], 1600], ['diary-evening', [], 1600], ['diary-over', [], 1600]], // the whole diary
  trays: [['diary', ['[data-w]', '[aria-controls="t-water"]'], 1000], ['diary-evening', ['[data-w]', '[aria-controls="t-breakfast"]'], 1000], ['diary-morning', ['[aria-controls="t-lunch"]'], 1000], ['diary-over', ['[aria-controls="t-day"]'], 1000, 9999]],
  low: [['diary', [], 1500, 9999], ['diary-over', [], 1500, 9999], ['spending', [], 1500, 700], ['review-empty', [], 1500]],
  fixes: [['spending', ['[aria-controls="t-income"]'], 1100], ['review', ['[aria-controls="t-subs"]'], 1300, 300], ['budget', ['[data-open="cafe"]', '[data-k="cafe"] [data-red]'], 1100], ['stats', ['[data-fold]'], 1100], ['stats', ['[data-stat="weight"]', '[aria-controls="t-pace"]'], 1100], ['stats', ['[data-stat="total"]'], 1100]], // the last corrections of round 5
  cash: [['spending-morning', [], 1600], ['spending', [], 1600], ['spending-over', [], 1600], ['review', [], 1600], ['capital', [], 1600]], // whole money screens
  cashtrays: [['spending', ['[aria-controls="t-period"]', '[aria-controls="t-regular"]'], 1100], ['spending', ['[data-open="cafe"]'], 1100, 500], ['spending', ['[aria-controls="t-income"]', '[aria-controls="t-week"]', '[aria-controls="t-months"]'], 1100, 9999], ['capital', ['[aria-controls="t-plan"]', '[aria-controls="t-assets"]'], 1500], ['review-empty', [], 1100]],
  repairs: [['add-morning', [], 844], ['add', [], 844], ['add-evening', [], 844], ['diary', [], 1000, 600], ['review', ['[data-fold]'], 1300]],
  narrow5: [['diary-morning', [], 1100], ['diary', ['[data-w]'], 1100], ['diary-evening', ['[data-w]', '[aria-controls="t-lunch"]'], 1100], ['diary-over', ['[aria-controls="t-day"]'], 1100, 9999]],
  narrowcash: [['spending-over', [], 1500], ['spending', ['[aria-controls="t-period"]', '[aria-controls="t-months"]'], 1500, 9999], ['review', [], 1500], ['capital', ['[aria-controls="t-plan"]'], 1500], ['spending-morning', [], 1500]],
  narrow: [['diary-over', [], 1100], ['add', ['[data-dish="0"]'], 1100], ['spending-over', [], 1100], ['review', [], 1100], ['stats', ['[data-sw="1"]'], 1100], ['portion', [], 1100], ['budget-over', [], 1100], ['profile', [], 1100]],
};
const names = process.argv.slice(2); const { s, base } = await serve(); const b = await chromium.launch();
for (const name of names.length ? names : ['diary', 'money', 'new']) {
  const width = name.startsWith('narrow') ? 320 : 390;
  const pics = await Promise.all(SHEETS[name].map(async ([at, press = [], h = H, y = 0]) => { const ctx = await b.newContext({ viewport: { width, height: h }, deviceScaleFactor: ['fixes', 'long1', 'long2', 'low', 'narrow', 'narrow5', 'narrowcash', 'cash', 'cashtrays', 'repairs', 'hours', 'trays'].includes(name) ? 1 : 2, isMobile: true, hasTouch: true, locale: 'ru-RU' }); const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log(at, String(e))); await p.goto(`${base}/mock/index.html#${at}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
    for (const q of press) { await p.click(q); await p.waitForTimeout(400); } await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(500); const img = await p.screenshot(); await ctx.close(); return img; }));
  const page = await b.newPage({ viewport: { width: pics.length * (width + 20) + 20, height: 900 } });
  await page.setContent(`<body style="margin:20px 0 0 20px;background:#555;display:flex;align-items:flex-start;gap:20px">${pics.map((x) => `<img width=${width} src="data:image/png;base64,${x.toString('base64')}">`).join('')}`);
  await page.waitForLoadState('load'); await page.screenshot({ path: `${ROOT}/shots/round4-${name}.png`, fullPage: true }); await page.close(); console.log(`round4-${name}.png`);
}
await b.close(); s.close();
