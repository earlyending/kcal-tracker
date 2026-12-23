// node design/ideas/portion-check.mjs → the tables of portion.md and the checks of the formula. Invented people only.
import assert from 'node:assert/strict';
import { mealPortion, proteinStatus, proteinText, readPortion, shareStatus } from './portion.mjs';

const A = { protein: 144, fat: 64, carbs: 265 }; // NUTRITION_MATH §4: man, 30 y, 180 cm, 80 kg, losing weight
const P = (over = {}) => ({ norms: A, weightKg: 80, heightCm: 180, ageYears: 30, ...over });
const show = (x) => (x ? `${x.protein ?? '—'} / ${x.fat ?? '—'} / ${x.carbs ?? '—'}` : '—');
const rows = [
  ['1. обычный: 30 лет, 180 см, 80 кг', P()],
  ['2. без перекусов', P({ portion: { snack: false } })],
  ['3. два приёма, без перекусов', P({ portion: { meals: 2, snack: false } })],
  ['4. один приём, без перекусов', P({ portion: { meals: 1, snack: false } })],
  ['5. 64 года', P({ ageYears: 64 })],
  ['6. 65 лет', P({ ageYears: 65 })],
  ['7. 70 лет, норма белка 96', P({ ageYears: 70, norms: { protein: 96, fat: 64, carbs: 250 } })],
  ['8. 17 лет', P({ ageYears: 17 })],
  ['9. ИМТ 37: 120 кг, 180 см, норма белка 216', P({ weightKg: 120, norms: { protein: 216, fat: 96, carbs: 200 } })],
  ['10. 50 кг, 160 см, норма белка 80', P({ weightKg: 50, heightCm: 160, norms: { protein: 80, fat: 40, carbs: 180 } })],
  ['11. углеводы дня 0', P({ norms: { protein: 144, fat: 48, carbs: 0 } })],
  ['12. норма белка вручную 15', P({ norms: { protein: 15, fat: 64, carbs: 265 } })],
  ['13. своя порция белка 50', P({ portion: { protein: 50 } })],
  ['14. своя порция белка 0 и meals 7 (ошибка в данных)', P({ portion: { protein: 0, meals: 7 } })],
  ['15. профиль неполный', P({ norms: undefined })],
];
console.log('| Вход | Приём Б / Ж / У | Белок от–до | Перекус Б / Ж / У |\n|---|---|---|---|');
for (const [name, input] of rows) { const r = mealPortion(input); console.log(`| ${name} | ${show(r?.main)} | ${r?.range ? `${r.range.from}–${r.range.to}` : '—'} | ${show(r?.snack)} |`); }

const p = mealPortion(P()), own = mealPortion(P({ portion: { protein: 50 } })), old = mealPortion(P({ ageYears: 70 }));
const says = [
  ['обед', p, { grams: 59.4, count: 3, meal: 'lunch' }], ['обед', p, { grams: 45.4, count: 3, meal: 'lunch' }], ['обед', p, { grams: 45.5, count: 3, meal: 'lunch' }],
  ['завтрак', p, { grams: 13.1, count: 3, meal: 'breakfast' }], ['завтрак', p, { grams: 19.5, count: 2, meal: 'breakfast' }],
  ['ужин, норма дня уже есть', p, { grams: 12, count: 1, meal: 'dinner', dayDone: true }],
  ['завтрак, у 1 записи нет белка', p, { grams: 13.1, count: 3, missing: 1, meal: 'breakfast' }], ['обед, у 1 записи нет белка', p, { grams: 32, count: 3, missing: 1, meal: 'lunch' }],
  ['перекус', p, { grams: 25.8, count: 1, meal: 'snack' }], ['пустой обед', p, { grams: 0, count: 0, meal: 'lunch' }],
  ['завтрак, только кофе с молоком', p, { grams: 2.8, count: 1, meal: 'breakfast' }], ['завтрак', p, { grams: 4.5, count: 1, meal: 'breakfast' }], ['обед, своя порция 50', own, { grams: 36, count: 2, meal: 'lunch' }], ['обед, своя порция 50', own, { grams: 63, count: 2, meal: 'lunch' }],
  ['обед, 70 лет', old, { grams: 27, count: 2, meal: 'lunch' }], ['нет профиля', undefined, { grams: 40, count: 1, meal: 'lunch' }],
];
console.log('\n| Приём | Белок, г | Вид | Строка |\n|---|---|---|---|');
for (const [name, who, x] of says) { const s = proteinStatus(who, x); console.log(`| ${name} | ${String(x.grams).replace('.', ',')} | ${s?.kind ?? '—'} | ${proteinText(s) ?? 'ничего'} |`); }
console.log('добавляю:', proteinText(proteinStatus(p, { grams: 46, count: 3, meal: 'lunch' }), { adding: true }));
console.log('\n| Что | г | Ровная доля | Сказать |\n|---|---|---|---|');
for (const [k, g, meal] of [['fat', 29, 'lunch'], ['fat', 30, 'lunch'], ['fat', 31, 'lunch'], ['carbs', 112, 'lunch'], ['carbs', 113, 'lunch'], ['fat', 19, 'snack'], ['fat', 20, 'snack'], ['carbs', 71, 'snack']]) { const s = shareStatus(p, k, { grams: g, meal }); console.log(`| ${k}, ${meal} | ${g} | ${meal === 'snack' ? p.snack[k] : p.main[k]} | ${s ? 'да' : 'нет'} |`); }

// what must always hold
for (let i = 0; i < 20000; i++) {
  const r = (a, b) => a + Math.random() * (b - a), n = { protein: r(20, 260), fat: r(30, 150), carbs: r(0, 450) };
  const x = { norms: n, weightKg: r(40, 180), heightCm: r(145, 205), ageYears: Math.floor(r(14, 95)), portion: { meals: 1 + Math.floor(r(0, 3)), snack: Math.random() < .5 } }, y = mealPortion(x);
  for (const v of [...Object.values(y.main), ...Object.values(y.snack ?? {})]) assert.ok(v >= 5 && v % 5 === 0);
  assert.ok(y.main.protein <= n.protein + 2.5);
  if (y.range) { assert.ok(y.range.from < y.range.to); assert.ok(y.main.protein >= y.range.from && y.main.protein <= y.range.to, JSON.stringify([x, y])); }
}
assert.deepEqual(readPortion(null), { meals: 3, snack: true });
console.log('\nall checks passed');
