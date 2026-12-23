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
  window.ADDED = [];
  window.applyAdded = (state) => {
    const D = window.DATA, list = window.ADDED.filter((x) => x.state === state);
    for (const x of list) { const m = D.diary.meals.find((y) => y.key === x.meal); m.time = m.time || D.today.now; m.items = [...m.items, x.item]; }
    if (list.length) recount();
  };
  window.applyState = (name) => {
    const D = window.DATA, d = D.diary, b = D.spending.budget, meal = (k) => d.meals.find((m) => m.key === k);
    const fill = (k, time, items) => { const m = meal(k); m.time = m.time || time; m.items = [...m.items, ...items]; };
    if (name === 'morning') { for (const m of d.meals) { m.items = []; m.time = null; } d.water.ml = 0; d.activity.kcal = 0; D.today.now = '07:30'; }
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
