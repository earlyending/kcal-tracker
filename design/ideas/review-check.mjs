// node design/ideas/review-check.mjs → the tables of spending-review.md, computed with the real functions of src/lib/finance. Invented money only.
import assert from 'node:assert/strict';
import { makeRateBook, paymentsAhead, review, split, usualOf, verdict } from './review.mjs';
import { claudeSummary, openName } from './summary.mjs';
import { random, sum } from './formulas.mjs';

let id = 0;
const op = (date, amount, category, counterparty, x = {}) => ({ id: `t${++id}`, account: 'card', date, amount, currency: 'RUB', kind: amount > 0 ? 'income' : 'expense', category, counterparty, importId: 'i', ...x });
const M = ['2026-09', '2026-10', '2026-11', '2026-12'], d2 = (n) => String(n).padStart(2, '0');
const each = (m, days, amounts, category, name, x) => days.map((d, i) => op(`${m}-${d2(d)}`, -amounts[i % amounts.length], category, name, x));
/** A life with a known answer: in December delivery 4 → 12 times, one big purchase, no pool, one refund for November. */
function life(months = M, upTo = 22) {
  const out = [];
  for (const m of months) {
    const dec = m === '2026-12', last = dec ? upTo : 31, keep = (days) => days.filter((d) => d <= last);
    out.push(op(`${m}-01`, -32000, 'Жильё', 'Хозяин квартиры'), op(`${m}-05`, -690, 'Связь и интернет', 'Мегафон'), op(`${m}-11`, -299, 'Подписки', 'Яндекс Музыка'), op(`${m}-14`, dec ? -499 : -399, 'Подписки', 'Кино Плюс'));
    if (!dec) out.push(op(`${m}-27`, -2500, 'Образование', 'Школа языков'));
    out.push(op(`${m}-10`, 120000, 'Зарплата и работа', 'Работа'));
    out.push(...each(m, keep([2, 4, 6, 9, 11, 13, 16, 18, 20, 22, 24, 26, 28, 30]), [1400, 1600, 1500], 'Продукты', 'Пятёрочка 1234'));
    out.push(...each(m, keep([3, 8, 12, 15, 19, 21, 25, 29]), [450, 500], 'Такси', 'Яндекс Такси', { time: '22:10' }));
    out.push(...each(m, dec ? [2, 3, 5, 6, 8, 9, 11, 13, 15, 17, 19, 21] : [4, 11, 17, 21, 27], dec ? [950] : [900], 'Доставка еды', 'Яндекс Еда'));
    out.push(...each(m, dec ? [3, 4, 7, 9, 10, 14, 16, 18, 21, 22] : [5, 12, 19, 26], [260], 'Кафе и рестораны', 'Кофейня «Угол»'));
    out.push(...each(m, dec ? [12] : [8, 15, 22], [2000], 'Кафе и рестораны', 'Ресторан «Сад»'));
    if (!dec) out.push(...each(m, [3, 10, 17, 21], [1200], 'Спорт', 'Бассейн «Волна»'));
  }
  if (months.includes('2026-11')) out.push(op('2026-11-28', -4700, 'Одежда', 'Магазин «Нитка»'));
  if (months.includes('2026-12')) out.push(op('2026-12-03', 4700, 'Одежда', 'Магазин «Нитка»', { kind: 'refund' }), op('2026-12-08', -12900, 'Техника и электроника', 'Магазин техники'), op('2026-12-19', -3900, 'Подарки', 'Книжный «Полка»'),
    op('2026-12-10', -1000, undefined, 'Обменник', { account: 'wallet', currency: 'USDT', kind: 'exchange', rub: -80000 }), op('2026-12-10', 78900, undefined, 'Обменник', { kind: 'exchange' }), op('2026-12-10', -150, 'Комиссии', 'Пример-Банк', { kind: 'fee' }),
    op('2026-12-12', -5000, 'Переводы людям', 'Мария П.'), op('2026-12-18', -2000, 'Переводы людям', 'Телефон …1234'), op('2026-12-22', -700, 'Прочие покупки', 'Саше за билеты', { account: 'tracker-manual' }));
  return out;
}
const book = makeRateBook([{ currency: 'RUB', date: '2026-09-01', usd: 0.0125 }]);
const run = (txs, x = {}) => review({ txs, month: '2026-12', book, today: '2026-12-23', budgets: { currency: 'RUB', limits: { '*': 110000 } }, ...x });
const f = (v) => (v === undefined ? '—' : Math.round(v).toString().replace('-', '−').replace(/\B(?=(\d{3})+(?!\d))/g, ' '));
const table = (head, rows) => console.log(`\n| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}`);
const W = { many: 'много', few: 'мало', normal: 'нормально', new: 'раньше не было', nodata: 'не хватает данных' }, WHY = { often: 'чаще', check: 'дороже за раз', both: 'и то и другое', whole: '—' };

// ---- 1. the main example ----
const a = run(life());
console.log('scope', JSON.stringify(a.scope)); console.log('spent', f(a.spent), 'parts', JSON.stringify(Object.fromEntries(Object.entries(a.parts).map(([k, v]) => [k, f(v)]))), 'limits', a.limits, 'usual ordinary', f(a.usualOrdinary));
table(['Категория', 'Сейчас (раз)', 'Обычно за те же дни', 'Оценка', 'Почему', 'из-за числа раз', 'из-за суммы за раз'], a.rows.map((r) => [r.category, `${f(r.sum)} (${r.count})`, r.usual === undefined ? '—' : f(r.usual), W[r.kind] + (r.wide ? ', так бывает' : ''), ['many', 'few'].includes(r.kind) || r.wide ? WHY[r.why] ?? r.why : '', f(r.often), f(r.check)]));
console.log('big', a.bigs.map((b) => `${b.t.counterparty} ${f(b.value)}`), 'small', a.small.map((s) => `${s.name} ${s.count} × = ${f(s.sum)}, обычно ${s.usual?.n} × = ${f(s.usual?.s)}`), 'save', JSON.stringify(a.save), 'unknown share', a.unknownShare.toFixed(2));
console.log('regular home', f(a.regular.home), 'subs', f(a.regular.subs), 'dearer', JSON.stringify(a.regular.dearer), 'ask', JSON.stringify(a.regular.ask)); console.log('fees', f(a.fees), 'exchange', JSON.stringify(a.exchange)); console.log('free', JSON.stringify(a.free));
assert.ok(Math.abs(sum(Object.values(a.parts)) - a.spent) < 1e-6); const del = a.rows.find((r) => r.category === 'Доставка еды');
assert.deepEqual([del.kind, del.why, del.sum, del.usual, del.often, del.check], ['many', 'often', 11400, 3600, 7400, 400]); assert.equal(a.save.total, 7800);
assert.equal(a.rows.find((r) => r.category === 'Спорт').kind, 'few'); assert.equal(a.rows.find((r) => r.category === 'Подарки').kind, 'new'); assert.equal(Math.round(a.free.perDay), Math.round((110000 - a.spent - 2500) / 9));

// ---- 2. «чаще» and «дороже» ----
table(['Было: сумма, раз', 'Стало: сумма, раз', 'из-за числа раз', 'из-за суммы за раз', 'Слово'], [[6400, 8, 11200, 14], [16500, 11, 20900, 11], [6000, 4, 12000, 6], [5000, 10, 5000, 5], [0, 0, 3000, 2], [4000, 2, -500, 1], [3000, 2, 0, 0]].map(([s0, n0, s1, n1]) => { const x = split(s0, n0, s1, n1); if (x.why !== 'whole') assert.ok(Math.abs(x.often + x.check - (s1 - s0)) < 1e-9); return [`${f(s0)}, ${n0}`, `${f(s1)}, ${n1}`, f(x.often), f(x.check), x.why === 'whole' ? 'не делим' : WHY[x.why]]; }));

// ---- 3. verdicts: n equal purchases of c roubles ----
const cell = (n, c) => ({ s: n * c, n, q: n * c * c }), V = [
  ['доставка 12 × 950, было 4 × 900 три месяца', cell(12, 950), [cell(4, 900), cell(4, 900), cell(4, 900)]], ['то же, но прошлых месяцев два', cell(12, 950), [cell(4, 900), cell(4, 900)]], ['то же, прошлый месяц один', cell(12, 950), [cell(4, 900)]], ['то же, прошлых нет', cell(12, 950), []], ['то же, сегодня 9-е число', cell(12, 950), [cell(4, 900), cell(4, 900), cell(4, 900)], { day: 9 }],
  ['мелочь: 3 × 100, было 1 × 100', cell(3, 100), [cell(1, 100), cell(1, 100), cell(1, 100)]], ['+999 ₽: 10 × 299,9, было 10 × 200', cell(10, 299.9), [cell(10, 200), cell(10, 200), cell(10, 200)]], ['+20 %: 24 × 1 000, было 20 × 1 000', cell(24, 1000), [cell(20, 1000), cell(20, 1000), cell(20, 1000)]],
  ['одна покупка 4 700, раньше не было', cell(1, 4700), [cell(0, 0), cell(0, 0), cell(0, 0)]], ['одна покупка 4 900, было по одной 1 000', cell(1, 4900), [cell(1, 1000), cell(1, 1000), cell(1, 1000)]], ['больше обычного, но один прошлый месяц был выше', cell(12, 950), [cell(4, 900), cell(4, 900), cell(13, 950)]],
  ['спорт 0, было 4 × 1 200', cell(0, 0), [cell(4, 1200), cell(4, 1200), cell(4, 1200)]], ['то же, но выписка не полная', cell(0, 0), [cell(4, 1200), cell(4, 1200), cell(4, 1200)], { incomplete: true }], ['возвратов больше покупок: −1 500', { s: -1500, n: 1, q: 9e6 }, [cell(4, 900), cell(4, 900), cell(4, 900)]], ['есть операция без курса', cell(12, 950), [cell(4, 900), cell(4, 900), cell(4, 900)], { unknown: 1 }], ['огромная сумма 1 × 900 000 (не разовая: повторялась)', cell(1, 900000), [cell(1, 850000), cell(1, 900000), cell(1, 910000)]],
];
table(['Вход', 'Обычно', 'Оценка', 'Причина'], V.map(([name, now, cells, x = {}]) => { const r = verdict(now, cells, { min: 1000, day: 22, ...x }); return [name, f(r.usual), W[r.kind] + (r.wide ? ', так бывает' : ''), r.kind === 'nodata' ? r.why : WHY[r.why]]; }));
console.log('usual of 3', usualOf([cell(1, 5), cell(1, 9), cell(1, 7)]).s, 'of 2', usualOf([cell(1, 5), cell(3, 3)]), 'of 0', usualOf([]));

// ---- 4. bad data on the whole review ----
const say = (r) => (r.empty ? 'пусто' : `база ${r.scope.base.map((m) => m.slice(5)).join(', ') || 'нет'}; по ${r.scope.day}; потрачено ${f(r.spent)}; много: ${r.rows.filter((x) => x.kind === 'many').map((x) => x.category).join(', ') || '—'}; мало: ${r.rows.filter((x) => x.kind === 'few').map((x) => x.category).join(', ') || '—'}; разовые: ${r.bigs.map((b) => f(b.value)).join(', ') || '—'}; можно было: ${r.save.total === undefined ? `нет (${r.save.why})` : f(r.save.total)}`), base = life();
const B = [
  ['главный пример', run(base)], ['операций нет', run([])], ['выбран месяц без операций (январь)', run(base, { month: '2027-01' })],
  ['только декабрь', run(life(['2026-12']))], ['ноябрь с 3-го числа и декабрь: так на телефоне сейчас', run(life(['2026-11', '2026-12']).filter((t) => t.date >= '2026-11-03'))], ['два полных месяца', run(life(['2026-10', '2026-11', '2026-12']))],
  ['8 декабря', run(life(M, 8).filter((t) => t.date <= '2026-12-08'))],
  ['в октябре нет операций с 8 по 24', run(base.filter((t) => t.date < '2026-10-08' || t.date > '2026-10-24'))],
  ['в декабре нет операций с 5 по 16', run(base.filter((t) => t.date < '2026-12-05' || t.date > '2026-12-16'))],
  ['карта только по 12 декабря, кошелёк по 22', run([...base.filter((t) => t.account === 'wallet' || t.date <= '2026-12-12'), op('2026-12-22', -10, 'Комиссии', undefined, { account: 'wallet', currency: 'USDT', kind: 'fee', rub: -800 })])],
  ['покупка 900 000 «Автосалон»', run([...base, op('2026-12-15', -900000, 'Прочие покупки', 'Автосалон')])],
  ['возврат 30 000 за август', run([...base, op('2026-12-09', 30000, 'Доставка еды', 'Старый заказ', { kind: 'refund' })])],
  ['доставка в батах без курса', run([...base, op('2026-12-09', -500, 'Доставка еды', 'Grab', { currency: 'THB' })])],
  ['половина трат — «Прочие покупки»', run([...base, ...each('2026-12', [2, 5, 9, 12, 16, 20], [4000], 'Прочие покупки', 'Лавка')])],
  ['ноябрь целиком', run(base.filter((t) => t.date <= '2026-12-02'), { month: '2026-11' })],
];
table(['Данные', 'Что выходит'], B.map(([n, r]) => [n, say(r)])); for (const [, r] of B) if (!r.empty) assert.ok(Math.abs(sum(Object.values(r.parts)) - r.spent) < 1e-6);
assert.equal(B[10][1].save.total, 7800);
console.log('skipped', JSON.stringify(B[7][1].scope.skipped), 'gap', JSON.stringify(B[8][1].scope.gap), 'card', JSON.stringify(B[9][1].scope));

// ---- 5. dollars give the same words ----
const usd = run(base, { view: 'USD' }); assert.deepEqual(usd.rows.map((r) => [r.category, r.kind]), a.rows.map((r) => [r.category, r.kind])); console.log('\nв долларах можно было', usd.save.total);

// ---- 6. free per day ----
const pay = (last, amount, months = 1) => ({ last: { date: last, amount: -amount, currency: 'RUB' }, months }), F = [
  ['платёж 27-го', '2026-12-22', [pay('2026-11-27', 2500)]], ['платёж 15-го ещё не пришёл, данные по 22-е', '2026-12-22', [pay('2026-11-15', 700)]], ['не пришёл 5-го, данные по 22-е', '2026-12-22', [pay('2026-11-05', 690)]], ['уже был 5 декабря', '2026-12-22', [pay('2026-12-05', 690)]], ['31-го, последний 30 ноября', '2026-12-22', [pay('2026-11-30', 1000)]], ['раз в год, 25 декабря', '2026-12-22', [pay('2025-12-25', 3600, 12)]], ['раз в 3 месяца, следующий в феврале', '2026-12-22', [pay('2026-11-20', 900, 3)]],
];
table(['Платёж', 'Впереди до 31 декабря'], F.map(([n, asOf, r]) => [n, f(-sum(paymentsAhead(r, asOf, '2026-12').map((x) => x.r.last.amount))) + (paymentsAhead(r, asOf, '2026-12')[0] ? `, ${paymentsAhead(r, asOf, '2026-12')[0].due}` : '')]));

// ---- 7. names ----
const N = [['Пятёрочка 12345', 'Продукты'], ['Кофейня «Угол»', 'Кафе и рестораны'], ['Яндекс Такси', 'Такси'], ['М.Видео', 'Техника и электроника'], ['7-Eleven', 'Продукты'], ['Аптека 36,6', 'Прочие покупки'], ['Столовая № 57', 'Кафе и рестораны'], ['Кафе у Ашота', 'Кафе и рестораны'],
  ['Гринберг', 'Кафе и рестораны'], ['Зелёный Лист', 'Продукты'], ['ИП Соколов А. В.', 'Продукты'], ['ИП ЦВЕТОЧНЫЙ РАЙ', 'Подарки'], ['Мария Петрова', 'Прочие покупки'], ['Анна К.', 'Красота'], ['Соколова', 'Красота'], ['Мастер Оля', 'Красота'], ['Иван Сергеевич', 'Кафе и рестораны'], ['IVANOV IVAN', 'Кафе и рестораны'], ['Кафе «Марина»', 'Кафе и рестораны'], ['Мама', 'Продукты'],
  ['Телефон …1234', 'Прочие покупки'], ['+7 900 000-00-01', 'Связь и интернет'], ['Договор 5678', 'Связь и интернет'], ['0000 1111 2222 3333', 'Прочие покупки'], ['Карта *9012', 'Прочие покупки'], ['0x12ab34cd56ef7890', 'Прочие покупки'], ['TQ1abc…9xyz', 'Прочие покупки'], ['shop@example.com', 'Одежда'], ['Пример-Банк', 'Прочие покупки'], ['Перевод по СБП', 'Прочие покупки'],
  ['Клиника «Рассвет»', 'Здоровье и оптика'], ['Хозяин квартиры', 'Жильё'], ['Пятёрочка', 'Долг Сергею'], ['Магазин 1234567890', 'Одежда'], ['Магнит Банк', 'Прочие покупки'], ['Такси Рустем', 'Такси'], ['Apple Pay Анна', 'Прочие покупки'], ['', 'Продукты']];
const told = (n, c) => { const x = openName(n, c); return x.brand ?? (!n ? 'без названия' : `получатель N${x.trade ? ` (${x.trade})` : ''}`); };
table(['Получатель', 'Категория', 'В сводке'], N.map(([n, c]) => [n || '(пусто)', c, told(n, c)]));
assert.equal(told('Мария', 'Переводы людям'), 'получатель N'); assert.equal(told('Пятёрочка', 'Долг Сергею'), 'получатель N'); assert.equal(told('ОЗОН 1234567', 'Одежда'), 'Озон');

// ---- 8. the summary ----
const s = claudeSummary({ txs: [...base, op('2026-12-20', -400, 'Долг Сергею', 'Сергей')], book, today: '2026-12-23', start: '2026-09-01', budgets: { currency: 'RUB', limits: { '*': 110000, 'Доставка еды': 5000, 'Долг Сергею': 1000 } } });
console.log(`\n${s.text}\n\nдлина ${s.text.length}\nтолько на телефоне: ${s.names.map((x) => `${x.as} = ${x.name}`).join('; ')}`);
for (const secret of ['Мария', 'Саше', '1234', 'Хозяин', 'Сергей', 'Сергею', 'Банк', 'Угол', 'Нитка', 'Кино', 'wallet', 'tracker-manual', 'card']) assert.ok(!s.text.includes(secret), secret);

// ---- 9. random lives: the parts always add up ----
const rnd = random(5); for (let i = 0; i < 300; i++) { const cats = ['Продукты', 'Такси', 'Одежда', 'Жильё', undefined], ops = Array.from({ length: 160 }, () => { const m = M[Math.floor(rnd() * 4)], day = 1 + Math.floor(rnd() * (m === '2026-12' ? 22 : 30)), k = rnd(); return op(`${m}-${d2(day)}`, k > .93 ? 900 * rnd() : -(20 + 9000 * rnd() ** 4), cats[Math.floor(rnd() * 5)], `Место ${'абвгд'[Math.floor(rnd() * 5)]}`, k > .93 ? { kind: 'refund' } : {}); });
  const r = run(ops); assert.ok(Math.abs(sum(Object.values(r.parts)) - r.spent) < 1e-6); assert.ok(Math.abs(sum(r.rows.map((x) => x.sum)) - r.parts.ordinary) < 1e-6); if (r.save.total) assert.ok(r.save.total <= r.parts.ordinary); for (const x of r.rows) if (x.often !== undefined) assert.ok(Math.abs(x.often + x.check - x.diff) < 1e-6); }
// ---- 10. nothing typed or strange can leave: 3 000 random names ----
const junk = ['Мария', 'Гринберг', '0x12ab34cd', '1234567', 'Лесная 5', 'IVAN', 'ИП', 'Такси', 'Магазин', 'Озон', '@nick', 'Банк'], ok = /^(?:без названия|получатель N(?: \([a-zа-я]+\))?|Озон)$/u;
for (let i = 0; i < 3000; i++) { const n = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => junk[Math.floor(rnd() * junk.length)]).join(' '); assert.match(told(n, 'Прочие покупки'), ok); }
// a returned big purchase and a late card do not break the text
const late = claudeSummary({ txs: [...base.filter((t) => t.account === 'wallet' || t.date <= '2026-12-12'), op('2026-12-22', -10, 'Комиссии', undefined, { account: 'wallet', currency: 'USDT', kind: 'fee', rub: -800 })], book, today: '2026-12-23' }).text;
assert.ok(late.includes('2026-12 по 12 число | нет | 65189')); assert.ok(late.includes('данные только по 2026-12-12')); assert.ok(claudeSummary({ txs: life(['2026-12']), book, today: '2026-12-23' }).text.includes('2026-12 по 22 число')); assert.equal(claudeSummary({ txs: [], book, today: '2026-12-23' }), undefined);
console.log('\nall checks passed');
