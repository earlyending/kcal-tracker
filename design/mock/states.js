// Other moments of the same life. index.html#diary-evening applies them to window.DATA; always reset DATA first
{
  const r1 = (v) => Math.round(v * 10) / 10;
  // The sums of the day from its records.
  const recount = () => {
    const d = window.DATA.diary;
    for (const m of d.meals) m.kcal = m.items.reduce((s, i) => s + i.kcal, 0);
    d.eaten = d.meals.reduce((s, m) => s + m.kcal, 0); d.left = d.target - d.eaten; // below zero: «перебор»
    ['p', 'f', 'c'].forEach((k, i) => { d.macros[i].eaten = r1(d.meals.flatMap((m) => m.items).reduce((s, x) => s + x[k], 0)); });
  };
  // Money on the first day of a month: the last file ends with December, nothing has been spent yet. «Разбор трат» opens the finished December against whole months.
  const january = (s, r, c) => {
    const whole = { home: [32000, 1], food: [25100, 15], cafe: [12240, 11], transport: [8150, 15], health: [5900, 3], clothes: [4700, 1], gifts: [8600, 2], subs: [3130, 6] }, mean = (k) => Math.round(s.months.reduce((a, x) => a + x[k], 0) / s.months.length);
    Object.assign(r, { full: true, days: 'за декабрь', until: '2026-12-31', change: { percent: 2, than: 'в ноябре' }, could: 7300, categories: s.categories.map((x) => ({ ...x, sum: whole[x.key][0], count: whole[x.key][1] })), normal: { food: 25200, health: 5600, clothes: 4100 } });
    Object.assign(r.much[0], { now: 12240, count: 11, usual: 5600, was: 5, top: 7400 }); Object.assign(r.much[1], { now: 8150, count: 15, usual: 4700, was: 15, top: 5600 }); Object.assign(r.small[0], { count: 8, sum: 3120, was: 3 });
    Object.assign(s.months.at(-1), { spent: r.categories.reduce((a, x) => a + x.sum, 0), current: false }); s.average = { spent: mean('spent'), earned: mean('earned'), months: s.months.length }; c.runway.usual = s.average.spent;
    for (const c of s.categories) Object.assign(c, { sum: 0, share: 0, count: 0 });
    Object.assign(s, { period: 'Январь 2027', year: '2027', coveredTo: '31 дек', spent: 0, earned: 0, net: 0, savings: 0, change: null, largest: [], recent: [], opsCount: 0, income: [] });
    Object.assign(s.budget, { daysLeft: 31 }); s.weeks = [{ from: '28 дек', to: '3 янв', spent: 0, food: 0, before: 9160 }];
  };
  window.ADDED = [];
  window.applyAdded = (state) => {
    const D = window.DATA, list = window.ADDED.filter((x) => x.state === state);
    for (const x of list) { const m = D.diary.meals.find((y) => y.key === x.meal); m.time = m.time || D.today.now; m.items = [...m.items, ...(x.items ?? [x.item])]; }
    if (list.length) recount();
  };
  window.applyState = (name) => {
    const D = window.DATA, d = D.diary, b = D.spending.budget, meal = (k) => d.meals.find((m) => m.key === k);
    const fill = (k, time, items) => { const m = meal(k); m.time = m.time || time; m.items = [...m.items, ...items]; };
    if (name === 'morning') { for (const m of d.meals) { m.items = []; m.time = null; } d.water.ml = 0; d.activity.kcal = 0; D.today.now = '07:30'; january(D.spending, D.review, D.capital); }
    if (name === 'evening' || name === 'over') {
      fill('dinner', '20:15', [{ name: 'Лосось запечённый', amount: '170 г', kcal: 350, p: 37, f: 22, c: 0 }, { name: 'Рис варёный', amount: '180 г', kcal: 234, p: 4.9, f: 0.5, c: 50.8 }, { name: 'Кефир 1 %', amount: '140 мл', kcal: 56, p: 4.2, f: 1.4, c: 5.6 }]);
      D.today.now = '21:10'; d.water.ml = 2250; b.limit = 90000;
    }
    if (name === 'over') { fill('snack', '21:40', [{ name: 'Шоколад молочный', amount: '90 г', kcal: 490, p: 6.1, f: 30, c: 50 }]); D.today.now = '22:05'; b.limit = 80000; }
    if (name === 'empty') D.review.months = 1; // #review-empty: one full month is not enough to compare
    recount();
    const more = d.eaten / 1188; // vitamins grow with the food of the day
    for (const x of [...D.micros.goals, ...D.micros.limits]) if (x.amount !== null) x.amount = r1(x.amount * more);
    if (!d.eaten) D.micros.coverage = null;
    b.left = b.limit - D.spending.spent; b.perDay = Math.max(0, Math.round(b.left / b.daysLeft));
  };
}
