// node design/tools/press.mjs: every screen and hour at three widths, every control is pressed
import { chromium, serve, address, SCREENS, STEADY } from './lib.mjs';
const { s, base } = await serve(); const b = await chromium.launch(); const jobs = []; let pressed = 0; const bad = new Set();
SCREENS.push('review-empty'); STEADY.push('review-empty');
for (const w of [320, 390, 430]) for (const x of SCREENS) for (const st of STEADY.includes(x) ? [''] : ['', 'morning', 'evening', 'over']) jobs.push([w, address(x, st)]);
const work = async () => { for (let j; (j = jobs.pop()); ) { const [w, h] = j; const ctx = await b.newContext({ viewport: { width: w, height: 700 }, isMobile: true, hasTouch: true, locale: 'ru-RU' }); const p = await ctx.newPage();
  p.on('pageerror', (e) => bad.add(`${h} ${w}: ${e}`)); await p.goto(`${base}/mock/index.html${h}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
  const r = await p.evaluate(async () => { const out = []; const wide = (m) => { if (document.documentElement.scrollWidth > innerWidth) out.push(`wider than the screen ${m}`); }; wide('at start'); const root = document.querySelector('#root'); let n = 0;
    const tx = document.body.innerText; if (/undefined|NaN|\[object/.test(tx)) out.push('broken text ' + tx.match(/.{0,20}(undefined|NaN|\[object).{0,20}/)[0]);
    for (let i = 0; i < 90; i++) { const q = [...root.querySelectorAll('button:not([data-go]),a:not([data-go]),input,summary')].filter((e) => !e.disabled && e.offsetParent); const e = q[i]; if (!e) break; const name = (e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 30);
      if (e.matches('input[inputmode],input[type=text],input:not([type])')) { e.focus(); e.value = '70000'; e.dispatchEvent(new Event('input', { bubbles: true })); } else e.click(); n++; await new Promise((k) => setTimeout(k, 12)); wide(`after «${name}»`); if (/undefined|NaN/.test(root.innerText)) out.push(`broken text after «${name}»`); }
    return [n, [...new Set(out)]]; });
  pressed += r[0]; r[1].forEach((m) => bad.add(`${h} ${w}: ${m}`)); await ctx.close(); } };
await Promise.all(Array.from({ length: 6 }, work)); console.log('pressed', pressed); console.log(bad.size ? [...bad].join('\n') : 'no errors'); await b.close(); s.close();
