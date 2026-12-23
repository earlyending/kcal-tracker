// node design/tools/foot.mjs: does the foot of a form rest on the bottom bar at every scroll, and is the last block clear of it?
import { go, history, openApp, withApp } from './app-lib.mjs';
const food = '/food/' + encodeURIComponent('hist-Гречка варёная');
await withApp((b) => Promise.all([[390, 844], [320, 568]].map(async ([width, height]) => {
  for (const route of [food, food + '/edit', '/recipe/new', '/set/new', '/food/new']) {
    const p = await openApp(b, { width, extra: history });
    await p.setViewportSize({ width, height });
    await go(p, route);
    const out = await p.evaluate(async () => {
      const page = document.getElementById('page-scroll'), foot = document.querySelector('[data-foot]'), bar = document.getElementById('bottom-bar');
      const gaps = [];
      for (const part of [0, 0.3, 0.7, 1]) {
        page.scrollTop = (page.scrollHeight - page.clientHeight) * part;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        gaps.push(+(bar.getBoundingClientRect().top - foot.getBoundingClientRect().bottom).toFixed(1));
      }
      const last = foot.previousElementSibling.getBoundingClientRect().bottom;
      return { gaps, foot: foot.offsetHeight, afterLast: +(foot.getBoundingClientRect().top - last).toFixed(1), scroll: page.scrollHeight - page.clientHeight };
    });
    console.log(width, decodeURIComponent(route), JSON.stringify(out));
    await p.context().close();
  }
})));
