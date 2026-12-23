// node design/tools/night.mjs: the diary, «Добавить» and «Профиль» at 00:36, design/shots/night-<width>.png
import { audit, go, history, openApp, sheet, withApp } from './app-lib.mjs';
const LIST = [['«Дневник» в 00:36', '/'], ['«Добавить»', '+'], ['«Профиль»', '/profile'], ['Новый день в 13:00', '/', '2026-12-24T13:00:00']];
await withApp((b) => Promise.all([390, 320].map(async (width) => {
  const imgs = await Promise.all(LIST.map(async ([title, route, now = '2026-12-24T00:36:00']) => {
    const p = await openApp(b, { width, extra: history, now });
    await go(p, route === '+' ? '/' : route);
    if (route === '+') { await p.getByRole('link', { name: 'Добавить', exact: true }).click(); await p.waitForTimeout(500); }
    if (route === '/profile') { await p.getByRole('button', { name: /^День заканчивается/ }).click(); await p.waitForTimeout(400); }
    console.log(width, title, (await audit(p)).join(' | ') || 'ok', p.errors.join(' '));
    const img = await p.screenshot(); await p.context().close(); return img;
  }));
  await sheet(b, `night-${width}`, imgs, width, LIST.map((x) => x[0]));
})));
