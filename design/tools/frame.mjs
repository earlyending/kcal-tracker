// node design/tools/frame.mjs: the published page as the owner sees it, phone and wide window → design/shots/page-phone.png, page-desk.png
import { chromium, serve, ROOT } from './lib.mjs';
await import('./page.mjs');
const { s, base } = await serve(); const b = await chromium.launch(); const errors = [];
const at = async (width, height, mobile, name, act) => { const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, locale: 'ru-RU' }); const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  await p.goto(`${base}/shots/page/index.html`); await p.waitForTimeout(1200); await act?.(p); await p.waitForTimeout(1200);
  const small = await p.evaluate(() => [...document.querySelectorAll('header button')].filter((x) => x.offsetParent).map((x) => x.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
  const at = await p.evaluate(() => [...document.querySelectorAll('iframe')].filter((x) => x.offsetParent).map((x) => `${x.contentWindow.location.hash} scroll ${x.contentWindow.scrollY}`));
  console.log(name, at.join(' | '), small ? `${small} SMALL TARGETS` : '', (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) ? 'HORIZONTAL SCROLL' : ''); await p.screenshot({ path: `${ROOT}/shots/${name}.png` }); await ctx.close(); };
await at(390, 844, true, 'page-phone');
// a screen opened inside must stay when the hour changes, and the page must stand at its top
await at(320, 640, true, 'page-phone-320', async (p) => { const f = p.frameLocator('figure.on iframe'); await f.locator('.bar [data-go=spending]').click(); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('figure.on iframe').contentWindow.scrollTo(0, 500)); await p.click('#hours [data-v="over"]'); });
await at(390, 844, true, 'page-phone-news', async (p) => { await p.click('#more'); }); await at(320, 640, true, 'page-phone-320-news', async (p) => { await p.click('#more'); });
await at(1760, 1400, false, 'page-desk'); await at(1760, 1000, false, 'page-desk-profile', async (p) => { await p.click('#screens [data-v="profile"]'); });
console.log(errors.length ? errors.join('\n') : 'no errors'); await b.close(); s.close();
