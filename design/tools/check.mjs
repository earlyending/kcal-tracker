// node design/tools/check.mjs [state]: overflow, contrast, touch targets, small text, the fixed places in the diary at 320, 390 and 430
// without arguments: every screen in every hour. [data-clip] is a name that may end with an ellipsis: one line is worth more there than the whole name
import { chromium, serve, open, SCREENS, STEADY } from './lib.mjs';
const [st] = process.argv.slice(2); const states = st ? [st === 'day' ? '' : st] : ['', 'morning', 'evening', 'over']; const { s, base } = await serve(); const b = await chromium.launch(); let total = 0; const places = {};
const jobs = [320, 390, 430].flatMap((w) => SCREENS.flatMap((screen) => (STEADY.includes(screen) ? [''] : states).map((state) => [w, screen, state])));
const work = async () => { for (let j; (j = jobs.pop()); ) { const [w, screen, state] = j; const { page, errors, ctx } = await open(b, base, screen, w, 844, 1, state);
  const out = await page.evaluate(() => { const out = []; const W = innerWidth; const root = document.getElementById('root');
    if (document.documentElement.scrollWidth > W) out.push(`HORIZONTAL SCROLL ${document.documentElement.scrollWidth} > ${W}`);
    const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const over = (f, g) => [0, 1, 2].map((i) => f[i] * f[3] + g[i] * (1 - f[3])).concat(1);
    const lum = (c) => { const [r, g, bl] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
    const bgOf = (e) => { const st = []; let img = false; for (let n = e; n; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.backgroundImage !== 'none') img = true; const c = rgba(cs.backgroundColor); if (c[3] > 0) { st.push(c); if (c[3] === 1) break; } } let base = [255, 255, 255, 1]; for (const c of st.reverse()) base = over(c, base); return [base, img]; };
    const name = (e) => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40); const seen = new Set(); const push = (m) => { if (!seen.has(m)) { seen.add(m); out.push(m); } };
    for (const e of root.querySelectorAll('*')) { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); if (!r.width || cs.visibility === 'hidden' || cs.opacity === '0') continue;
      const own = !e.closest('[data-clip]') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own) { const fs = parseFloat(cs.fontSize); const svg = e.namespaceURI.includes('svg'); const [bg, img] = bgOf(e); const fg = over(rgba(svg ? cs.fill : cs.color), bg); const [a, c] = [lum(fg), lum(bg)].sort((x, y) => y - x); const ratio = (a + 0.05) / (c + 0.05); const need = fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5;
        if (ratio < need) push(`contrast ${ratio.toFixed(2)} (need ${need})${img ? ' over an image/gradient, check by eye' : ''}${svg ? ' svg text, background guessed' : ''}: "${name(e)}" ${Math.round(fs)}px`);
        if (fs < 12) push(`small text ${fs}px: "${name(e)}"`);
        if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible' && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll') push(`text cut: "${name(e)}"`);
        let sc = false; for (let n = e.parentElement; n; n = n.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(n).overflowX)) sc = true; if (!sc && (r.right > W + 1 || r.left < -1)) push(`off the screen: "${name(e)}"`); 
        // a panel clips what sticks out, so the page does not scroll and the text is silently cut: measure the text itself
        const rg = document.createRange(); rg.selectNodeContents(e); const tr = rg.getBoundingClientRect(); for (let n = e.parentElement; n && n !== root; n = n.parentElement) if (/hidden|clip/.test(getComputedStyle(n).overflowX)) { const q = n.getBoundingClientRect(); if (tr.width && (tr.right > q.right + 0.5 || tr.left < q.left - 0.5)) push(`text clipped by its panel: "${name(e)}"`); break; } }
      if (e.matches('button,a,input,select,[role=button],[role=switch],[role=tab],summary')) { let hh = r.height, ww = r.width; for (const p of ['::before', '::after']) { const q = getComputedStyle(e, p); if (q.content !== 'none' && q.position === 'absolute') { hh = Math.max(hh, parseFloat(q.height) || 0); ww = Math.max(ww, parseFloat(q.width) || 0); } } const lab = e.closest('label')?.getBoundingClientRect(); if (lab) { hh = Math.max(hh, lab.height); ww = Math.max(ww, lab.width); }
        if (hh < 43.5 || ww < 43.5) push(`target ${Math.round(ww)}x${Math.round(hh)}: "${name(e)}"`); if (!name(e) || name(e) === e.tagName) push(`control without a name: ${e.outerHTML.slice(0, 70)}`); if (e.matches('input') && parseFloat(cs.fontSize) < 16) push(`input text ${cs.fontSize}`); } }
    return out; });
  if (screen === 'diary') { const at = await page.evaluate(() => { const y = (q, k) => Math.round(document.querySelector(q).getBoundingClientRect()[k]); return { top: y('.hero', 'height'), water: y('.water', 'top'), end: y('[data-w]', 'bottom'), high: y('.water', 'height') }; });
    const key = `${at.top} ${at.water} ${at.high}`; if ((places[w] ??= key) !== key) out.push(`BLOCKS MOVE between hours: ${places[w]} and ${key}`);
    if (at.end > 844 - 47 - 34 - 62 - 12) out.push(`«+250» ends at ${at.end} px, too low for an iPhone`); // insets 47 and 34, bar 62, 12 to spare
    if (at.high > 60) out.push(`water is ${at.high} px high`); }
  for (const m of [...errors.map((e) => 'ERROR ' + e), ...out]) { console.log(`${w} ${screen}${state ? '-' + state : ''}: ${m}`); total++; } await ctx.close(); } };
await Promise.all(Array.from({ length: 8 }, work));
console.log(total ? `\n${total} findings` : 'clean'); await b.close(); s.close();
