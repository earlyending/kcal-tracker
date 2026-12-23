// node design/tools/walk.mjs: opens every screen of the real app at 390 and 320 px and with text of 125 %, prints what is wrong.
import { audit, bigText, go, openApp, withApp } from './app-lib.mjs';
const extra = `const per100g = { kcal: 124, protein: 7.2, fat: 4.8, carbs: 12, fiber: 2, salt: 0.9 }, now = Date.now(); const name = 'Салат с тунцом, фасолью и печёным перцем «Большая порция»';
  await db.foods.put({ id: 'own-long', source: 'custom', name, brand: 'Магазин у дома', barcode: '4600000000000', per100g, servings: [{ label: '1 упаковка', grams: 250 }], densityGPerMl: 1.03, favorite: true, updatedAt: now });
  await db.log.put({ id: 'walk', date: '2026-12-23', meal: 'dinner', foodId: 'own-long', grams: 250, snapshot: { name, per100g }, createdAt: now });
  await db.sets.put({ id: 's1', name: 'Быстрый ужин', items: [{ foodId: 'own-long', grams: 250, snapshot: { name, per100g } }], createdAt: now, updatedAt: now });`;
const routes = ['/', '/?date=2026-12-21', '/?date=2026-12-24', '/add?meal=dinner', '/quick', '/entry/walk', '/food/own-long', '/food/new', '/food/own-long/edit', '/foods', '/recipes', '/recipe/new', '/sets', '/set/s1/edit', '/set/new', '/scan', '/barcode/4600000000000', '/stats', '/stats?tab=weight', '/stats?tab=week', '/micros', '/profile', '/profile/edit', '/profile/norms', '/profile/portion', '/profile/watch', '/profile/data', '/profile/about', '/profile/diagnostics', '/money', '/money?tab=budget', '/money?tab=capital', '/money/review', '/money/ops', '/money/add', '/money/instruction', '/money/start'];
await withApp((b) => Promise.all([[390, false], [320, false], [390, true]].map(async ([width, big]) => {
  const p = await openApp(b, { width, extra, scale: 1 });
  for (const r of routes) { await go(p, r, 400); if (big) await bigText(p); const bad = await audit(p); if (bad.length) console.log(width, big ? '125 %' : '', r, bad.slice(0, 5).join(' | ')); }
  console.log(width, big ? '125 %' : '', 'done,', routes.length, 'screens, console errors:', [...new Set(p.errors)].slice(0, 3).join(' || ') || 'none');
})));
