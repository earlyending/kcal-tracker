// node design/tools/day.mjs: the diary in the hours that matter (day, morning, over the limit, no norm), design/shots/day-390.png and day-320.png
import { audit, bigText, go, openApp, sheet, withApp } from './app-lib.mjs';
const today = "const today = '2026-12-23';";
const STATES = [['Днём', '', '16:40'],
  ['Утром', `${today} await db.log.where('date').equals(today).delete(); await db.water.where('date').equals(today).delete();`, '08:20'],
  ['Перебор', `${today} await db.log.put({ id: 'late', date: today, meal: 'dinner', grams: 1420, snapshot: { name: 'Пицца «Маргарита»', per100g: { kcal: 270, protein: 11, fat: 10, carbs: 33 } }, createdAt: Date.now() });`, '21:10'],
  ['Нет нормы', 'await db.weights.clear();', '16:40']];
await withApp((b) => Promise.all([390, 320].map(async (width) => {
  const imgs = await Promise.all(STATES.map(async ([name, extra, at]) => { const p = await openApp(b, { width, extra, now: `2026-12-23T${at}:00` }); await go(p, '/'); const bad = await audit(p), img = await p.screenshot(); await bigText(p);
    console.log(width, name, bad.join(' | ') || 'ok', '; 125 %:', (await audit(p)).join(' | ') || 'ok', p.errors.join(' ')); await p.context().close(); return img; }));
  await sheet(b, `day-${width}`, imgs, width, STATES.map((s) => s[0]));
})));
