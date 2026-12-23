// node design/tools/days45.mjs: «Последние 45 дней» in «Итоги» (full row, a chosen day, 9 days, over today), design/shots/last-days-390.png and -320.png
import { audit, bigText, go, history, openApp, sheet, withApp } from './app-lib.mjs';
const few = history + `await db.log.where('date').below('2026-12-15').delete();`;
const over = history + `await db.log.put({ id: 'late', date: '2026-12-23', meal: 'dinner', grams: 600, snapshot: { name: 'Пицца «Маргарита»', per100g: { kcal: 270 } }, createdAt: Date.now() });`;
await withApp((b) => Promise.all([390, 320].map(async (width) => {
  const imgs = await Promise.all([[history], [history, 0.78], [few], [over]].map(async ([extra, at], i) => {
    const p = await openApp(b, { width, extra }); await go(p, '/stats?tab=week'); const row = p.getByTestId('last-days'); await row.scrollIntoViewIfNeeded(); await p.evaluate(() => { document.getElementById('page-scroll').scrollTop = 9999; }); await p.waitForTimeout(200);
    const box = await row.boundingBox(); if (at) await p.touchscreen.tap(box.x + box.width * at, box.y + 20); await p.waitForTimeout(200);
    const bad = await audit(p), img = await p.screenshot(); await bigText(p); console.log(width, i, 'row', Math.round(box.width) + 'x' + Math.round(box.height), bad.join(' | ') || 'ok', '; 125 %:', (await audit(p)).join(' | ') || 'ok', p.errors.join(' ')); return img; }));
  await sheet(b, `last-days-${width}`, imgs, width, ['Сейчас сегодня', 'Выбран день', '9 дней', 'Сегодня перебор']);
})));
