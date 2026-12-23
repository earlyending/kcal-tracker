// Fills a throwaway copy of the app (npm run dev must run on 5173) with the invented data and takes pictures.
// The database lives only in this browser window: the owner's data is never touched.
import fs from 'node:fs'; import path from 'node:path'; import { chromium, ROOT } from './lib.mjs';
const out = `${ROOT}/shots`; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const page = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: 'dark', locale: 'ru-RU' })).newPage();
await page.route(/coingecko|binance|cbr/, (r) => r.abort());
const base = 'http://localhost:5173/kcal-tracker/';
await page.goto(base); await page.waitForTimeout(1500);
await page.addScriptTag({ path: path.join(ROOT, 'mock/data.js') });
const res = await page.evaluate(async () => {
  const D = window.DATA; const { db } = await import('/kcal-tracker/src/lib/db/db.ts');
  const day = '2026-12-23'; const now = Date.now();
  await db.profile.put({ id: 'me', sex: 'male', birthDate: '1995-05-05', heightCm: 180, activity: 'light', goal: 'maintain', rateKgPerWeek: 0,
    overrides: { kcal: 2150, protein: 140, fat: 70, carbs: 240 }, waterGoalMl: 2250, updatedAt: now });
  await db.weights.put({ date: '2026-12-20', kg: 78 });
  let n = 0;
  for (const m of D.diary.meals) for (const i of m.items) {
    const g = parseFloat((i.amount.match(/(\d+) (г|мл)/) || [])[1]); const k = 100 / g;
    await db.log.put({ id: 'e' + n++, date: day, meal: m.key, grams: g, amountLabel: i.amount.replace(/^(\d+) г$/, '$1 г'),
      snapshot: { name: i.name, per100g: { kcal: i.kcal * k, protein: i.p * k, fat: i.f * k, carbs: i.c * k } }, createdAt: now + n });
  }
  for (let i = 0; i < 6; i++) await db.water.put({ id: 'w' + i, date: day, ml: 250, createdAt: now + i });
  const acc = (id, name, kind, currency) => ({ id, name, kind, currency, updatedAt: now });
  await db.finAccounts.bulkPut([acc('card', 'Основная карта', 'card', 'RUB'), acc('save', 'Накопительный счёт', 'savings', 'RUB'), acc('cash', 'Наличные доллары', 'cash', 'USD'),
    acc('hot', 'Кошелёк в телефоне', 'wallet', 'USDT'), acc('cold', 'Холодный кошелёк', 'wallet', 'BTC'), acc('debt', 'Долг вам', 'debt', 'RUB')]);
  const usd = 80; let t = 0; const tx = [];
  const add = (date, amount, kind, category, counterparty) => tx.push({ id: 't' + t++, account: 'card', date, amount, currency: 'RUB', kind, category, counterparty, importId: 'i1' });
  [['2026-08', 94200, 150000], ['2026-09', 88700, 150000], ['2026-10', 112300, 172000], ['2026-11', 97500, 158000]].forEach(([m, s, e], i) => {
    add(m + '-01', -32000, 'expense', 'Жильё', 'Аренда квартиры'); const sub = D.spending.recurring.items.slice(1); let rest = s - 32000 - 3130 - (m === '2026-11' ? 3600 : 0);
    sub.forEach((r) => add(`${m}-${r.next.split(' ')[0].padStart(2, '0')}`, -r.sum, 'expense', 'Связь и подписки', r.name));
    add(m + '-06', -Math.round(rest * 0.4), 'expense', 'Продукты', 'Супермаркет «Берёза»'); add(m + '-15', -Math.round(rest * 0.35), 'expense', 'Кафе и рестораны', 'Ресторан «Сад»');
    add(m + '-21', -(rest - Math.round(rest * 0.4) - Math.round(rest * 0.35)), 'expense', 'Транспорт', 'Такси');
    if (m === '2026-11') add(m + '-27', -3600, 'expense', 'Продукты', 'Супермаркет «Берёза»');
    add(m + '-10', e, 'income', 'Зарплата', 'Зарплата');
  });
  add('2026-12-01', -32000, 'expense', 'Жильё', 'Аренда квартиры');
  D.spending.recurring.items.slice(1).forEach((r) => add('2026-12-' + r.next.split(' ')[0].padStart(2, '0'), -r.sum, 'expense', 'Связь и подписки', r.name));
  const split = (sum, count, fixed, cat, name, days) => { let rest = sum - fixed.reduce((a, b) => a + b[1], 0); const k = count - fixed.length;
    fixed.forEach(([d, v, nm]) => add('2026-12-' + d, -v, 'expense', cat, nm || name)); let left = rest;
    for (let i = 0; i < k; i++) { const v = i === k - 1 ? left : Math.round(rest / k); left -= v; add('2026-12-' + String(days[i % days.length]).padStart(2, '0'), -v, 'expense', cat, name); } };
  split(18650, 11, [['22', 2340], ['12', 3420]], 'Продукты', 'Супермаркет «Берёза»', [2, 4, 6, 8, 10, 14, 15, 17, 18]);
  split(11240, 9, [['20', 3850, 'Ресторан «Сад»'], ['22', 390]], 'Кафе и рестораны', 'Кофейня «Угол»', [3, 5, 7, 9, 11, 13, 16]);
  split(6480, 12, [['21', 620]], 'Транспорт', 'Такси', [2, 3, 5, 6, 8, 9, 11, 13, 15, 16, 18]);
  split(5900, 3, [['21', 1480]], 'Здоровье', 'Аптека «Ромашка»', [7, 11]);
  add('2026-12-14', -4700, 'expense', 'Одежда', 'Магазин «Нитка»'); add('2026-12-19', -4300, 'expense', 'Подарки', 'Книжный «Полка»');
  add('2026-12-10', 120000, 'income', 'Зарплата', 'Зарплата'); add('2026-12-18', 45000, 'income', 'Подработка', 'Подработка');
  await db.finTx.bulkPut(tx);
  const rate = (c, u) => ({ id: `${c}|2026-08-01`, currency: c, date: '2026-08-01', usd: u, source: 'package' });
  await db.finRates.bulkPut([rate('RUB', 1 / usd), rate('BTC', 90000), rate('ETH', 3000)]);
  const bal = (account, asset, amount, date) => ({ id: `${account}|${asset}|${date}`, account, asset, amount, date, importId: 'i1' });
  const rows = [bal('cash', 'USD', 1500, '2026-08-01'), bal('hot', 'USDT', 3200, '2026-08-01'), bal('hot', 'ETH', 0.42, '2026-08-01'), bal('cold', 'BTC', 0.0325, '2026-08-01'), bal('debt', 'RUB', 25000, '2026-08-01'), bal('debt', 'RUB', 25000, '2026-12-22'), bal('save', 'RUB', 420000, '2026-08-01')];
  for (const [d, v] of D.capital.history) rows.push(bal('card', 'RUB', v - 710800 - 420000, d === '2026-12-23' ? '2026-12-22' : d));
  for (const [a, s, v] of [['cash', 'USD', 1500], ['hot', 'USDT', 3200], ['hot', 'ETH', 0.42], ['cold', 'BTC', 0.0325], ['save', 'RUB', 420000]]) rows.push(bal(a, s, v, '2026-12-22'));
  await db.finBalances.bulkPut(rows);
  await db.finImports.put({ id: 'i1', importedAt: now, added: tx.length, removed: 0, kept: 0 });
  await db.settings.bulkPut([{ key: 'moneyStart', value: { from: '2026-08-01', hidden: [] } }, { key: 'moneyPrices', value: { at: now, triedAt: now, failed: [], suspicious: [] } },
    { key: 'moneyRunwayMonths', value: 'own' }, { key: 'moneyRunwayPlan', value: { amount: 90000, currency: 'RUB' } }, { key: 'lastBackupAt', value: now }]);
  return tx.length;
});
console.log('tx', res);
for (const [name, url] of [['diary', '#/?date=2026-12-23'], ['spending', '#/money?p=2026-12'], ['capital', '#/money?tab=capital']]) {
  await page.goto('about:blank'); await page.goto(base + url); await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/app-${name}-fold.png` });
  const h = await page.evaluate(() => { const c = [...document.querySelectorAll('section')].map((e) => e.getBoundingClientRect().height); return Math.ceil(Math.max(...c)) + 130; });
  await page.setViewportSize({ width: 390, height: h }); await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/app-${name}.png` }); console.log(name, h);
  await page.setViewportSize({ width: 390, height: 844 });
}
await b.close();
