// node design/tools/forms.mjs: the product page, the long forms, an empty search and empty lists, design/shots/forms-<width>-<n>.png
import { audit, bigText, go, history, openApp, sheet, withApp } from './app-lib.mjs';
const extra = history + `const now = Date.now(); const own = await db.foods.toArray(); const ing = (n, grams) => { const f = own.find((x) => x.name.startsWith(n)); return { foodId: f.id, name: f.name, per100g: f.per100g, grams }; };
  await db.recipes.put({ id: 'r1', name: 'Гречка с курицей', ingredients: [ing('Гречка', 300), ing('Куриная', 400), ing('Салат', 200), ing('Орехи', 40)], cookedWeightG: 1200, servingsCount: 4, updatedAt: now });
  await db.sets.put({ id: 's1', name: 'Быстрый ужин', items: [ing('Гречка', 200), ing('Лосось', 150), ing('Салат', 150)].map((i) => ({ foodId: i.foodId, grams: i.grams, snapshot: { name: i.name, per100g: i.per100g } })), createdAt: now, updatedAt: now });`;
const over = extra + `await db.log.put({ id: 'late', date: '2026-12-23', meal: 'dinner', grams: 330, snapshot: { name: 'Пицца «Маргарита»', per100g: { kcal: 270, protein: 11, fat: 10, carbs: 33 } }, createdAt: Date.now() });`;
const empty = `await db.foods.where('source').equals('custom').delete(); await db.sets.clear();`;
const food = '/food/' + encodeURIComponent('hist-Гречка варёная');
const type = (text) => async (p) => { await p.getByLabel('Поиск продукта').fill(text); await p.waitForTimeout(500); };
const SHEETS = [
  [['Продукт', food + '?meal=dinner', extra], ['День сверх нормы', food + '?meal=dinner', over], ['Рецепт', '/recipe/r1/edit', extra], ['Набор', '/set/s1/edit', extra], ['Свой продукт', food + '/edit', extra]],
  [['Не нашлось', '/add?meal=dinner', extra, type('гречишная с изюмом')], ['Нашлось, но не то', '/add?meal=dinner', extra, type('лосось')], ['Мои продукты', '/foods', empty], ['Рецепты', '/recipes', empty], ['Наборы', '/sets', empty]],
];
await withApp((b) => Promise.all([390, 320].map(async (width) => {
  for (const [n, list] of SHEETS.entries()) {
    const imgs = await Promise.all(list.map(async ([title, route, data, act]) => { const p = await openApp(b, { width, extra: data }); await go(p, route); await act?.(p); const bad = await audit(p), img = await p.screenshot(); await bigText(p);
      console.log(width, title, bad.join(' | ') || 'ok', '; 125 %:', (await audit(p)).join(' | ') || 'ok', p.errors.join(' ')); await p.context().close(); return img; }));
    await sheet(b, `forms-${width}-${n + 1}`, imgs, width, list.map((x) => x[0]));
  }
})));
