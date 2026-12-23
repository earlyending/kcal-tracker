// node design/tools/meal.mjs: a meal on the diary (rest, «⋯» open, the form of the copy, the empty meals), design/shots/meal-390.png and meal-320.png
import { audit, bigText, go, openApp, sheet, withApp } from './app-lib.mjs';
await withApp((b) => Promise.all([390, 320].map(async (width) => {
  const p = await openApp(b, { width }); await go(p, '/'); const imgs = [];
  const shot = async (name) => { console.log(width, name, (await audit(p)).join(' | ') || 'ok'); imgs.push(await p.screenshot()); };
  const top = () => p.evaluate(() => { const m = document.getElementById('page-scroll'); m.scrollTop += document.querySelector('[aria-label="Завтрак: действия"]').getBoundingClientRect().top - 60; });
  await top(); await p.waitForTimeout(200); await shot('rest');
  await p.getByRole('button', { name: 'Завтрак: действия' }).tap(); await p.waitForTimeout(300); await shot('menu');
  const box = await p.getByRole('menu').boundingBox(); console.log(width, 'menu', JSON.stringify(box));
  await p.getByRole('menuitem', { name: 'Копировать' }).tap(); await p.waitForTimeout(300); await shot('copy');
  await p.getByRole('button', { name: 'Отмена' }).tap(); await p.evaluate(() => { document.getElementById('page-scroll').scrollTop = 9999; }); await p.waitForTimeout(200); await shot('end');
  // the tap that closes the menu never opens a food under it
  await top(); await p.getByRole('button', { name: 'Завтрак: действия' }).tap(); await p.waitForTimeout(200); await p.touchscreen.tap(width - 40, 300); await p.waitForTimeout(300);
  console.log(width, 'closed:', (await p.getByRole('menu').count()) === 0, 'still the diary:', (await p.evaluate(() => location.hash)));
  await bigText(p); console.log(width, '125 %:', (await audit(p)).join(' | ') || 'ok', p.errors.join(' '));
  await sheet(b, `meal-${width}`, imgs, width, ['Приём', '«⋯»', 'Копировать', 'Пустые приёмы']);
})));
