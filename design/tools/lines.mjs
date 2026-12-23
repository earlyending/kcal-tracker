// node design/tools/lines.mjs <tag>: every screen that draws a length, within and over its goal, design/shots/lines-<tag>-<width>-<n>.png
import fs from 'node:fs'; import path from 'node:path';
import { audit, full, go, history, openApp, sheet, SHOTS, withApp } from './app-lib.mjs';
const tag = process.argv[2] ?? 'now';
const limits = (list) => `await db.settings.put({ key: 'moneyBudgets', value: { currency: 'RUB', limits: ${JSON.stringify(list)} } });`;
const vitamins = `await db.log.put({ id: "vit", date: "2026-12-23", meal: "snack", grams: 200, snapshot: { name: "Мюсли с молоком", per100g: { kcal: 60, protein: 3, fat: 2, carbs: 8, fiber: 6, sugar: 12, satFat: 14, salt: 1.2, micro: { vitC_mg: 20, vitD_ug: 4, calcium_mg: 260, iron_mg: 4, vitB12_ug: 0.4 } } }, createdAt: Date.now() });`;
const usual = history + vitamins + limits({ '*': 110000, Продукты: 24000, 'Кафе и рестораны': 15000, Транспорт: 7000 });
const over = history + vitamins + `const today = '2026-12-23', now = Date.now(), per100g = { kcal: 270, protein: 11, fat: 10, carbs: 33 };
  await db.log.bulkPut([{ id: 'late', date: today, meal: 'snack', grams: 380, snapshot: { name: 'Пицца «Маргарита»', per100g }, createdAt: now }, { id: 'late2', date: '2026-12-22', meal: 'dinner', grams: 300, snapshot: { name: 'Пицца «Маргарита»', per100g }, createdAt: now }]);
  await db.finTx.bulkPut([5, 12, 20].map((d, i) => ({ id: "big" + i, account: "card", date: "2026-12-" + String(d).padStart(2, "0"), amount: -13000, currency: "RUB", kind: "expense", category: "Продукты", counterparty: "Супермаркет «Берёза»", importId: "i1" })));
  const small = []; for (const m of ["08", "09", "10", "11"]) for (let d = 1; d < 31; d += 3) small.push({ id: "small" + m + d, account: "card", date: "2026-" + m + "-" + String(d).padStart(2, "0"), amount: -300, currency: "RUB", kind: "expense", category: "Продукты", counterparty: "Супермаркет «Берёза»", importId: "i1" }); await db.finTx.bulkPut(small);
  await db.finTx.put({ id: 'big2', account: 'card', date: '2026-08-20', amount: -90000, currency: 'RUB', kind: 'expense', category: 'Здоровье', counterparty: 'Клиника «Липа»', importId: 'i1' });` + limits({ '*': 90000, Продукты: 24000, 'Кафе и рестораны': 10000, Транспорт: 7000 });
// the invented life of the tests: one category is dearer than ever
const LIFE = `(async () => { const { db } = await import('/kcal-tracker/src/lib/db/db.ts'); const { life } = await import('/kcal-tracker/src/test/moneyLife.ts'); await db.finTx.clear(); await db.finTx.bulkPut(life()); await db.settings.put({ key: 'moneyStart', value: { from: null, hidden: [] } }); })()`;
const tap = async (p, b, name) => { if (await b.count()) { await b.first().tap(); await p.waitForTimeout(250); } else console.log('no button', name); };
const SCREENS = [
  ['Траты: по месяцам', '/money', /^По месяцам/], ['Бюджет', '/money?tab=budget'], ['Капитал', '/money?tab=capital', /^Из чего состоит/], ['Разбор', '/money/review'],
  ['Неделя', '/stats', /^Откуда калории/], ['Порция', '/profile/portion'], ['Витамины', '/micros'], ['Добавить', '/add?meal=dinner', /^Гречка/],
];
await withApp((b) => Promise.all([[390, usual], [320, usual], [390, over], [320, over]].map(async ([width, extra]) => {
  const p = await openApp(b, { width, extra }); const imgs = [], titles = [], name = `${width}${extra === over ? '-over' : ''}`;
  for (const [title, route, press] of SCREENS) { if (/review/.test(route)) await p.evaluate(LIFE); await go(p, route); if (press) await tap(p, p.getByRole('button', { name: press }), press); const bad = (await audit(p)).filter((x) => !/^overlap/.test(x)); if (bad.length) console.log(name, title, bad.join(' | '));
    const img = await full(p, 2400); fs.writeFileSync(path.join(SHOTS, `lines-${tag}-${name}-${titles.length}.png`), img); imgs.push(img); titles.push(title); }
  for (let i = 0; i < imgs.length; i += 4) await sheet(b, `lines-${tag}-${name}-sheet${i / 4 + 1}`, imgs.slice(i, i + 4), width, titles.slice(i, i + 4));
  console.log(name, 'done', p.errors.join(' '));
})));
