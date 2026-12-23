// The text for Claude: names are hidden, everything else is counted (design/ideas/spending-review.md §10). An idea only.
import { R, FIXED, SPENDING_KINDS, categoryOf, coverage, lastFullMonths, longestGap, recipientKey, review, valueIn, TOTAL } from './review.mjs';
import { sum } from './formulas.mjs';

/** Categories of the app (EXPENSE_CATEGORIES of claudePrompt.ts): the only names of categories that may leave the phone. */
export const CATEGORIES = new Set(['Продукты', 'Кафе и рестораны', 'Доставка еды', 'Такси', 'Транспорт', 'Жильё', 'Связь и интернет', 'Подписки', 'Здоровье и оптика', 'Питомцы', 'Спорт', 'Красота', 'Одежда', 'Дом и быт', 'Техника и электроника', 'Развлечения', 'Путешествия', 'Подарки', 'Образование', 'Переводы людям', 'Наличные', 'Налоги и госплатежи', 'Комиссии', 'Прочие покупки', 'Без категории']);
/** Here nothing at all is said about a recipient: a landlord, a clinic, a tax office, a bank, a person */
const NEVER = new Set(['Жильё', 'Здоровье и оптика', 'Налоги и госплатежи', 'Наличные', 'Комиссии', 'Переводы людям', 'Без категории']);

/** The only brands that may be named, exactly as they are written here. A longer name wins: «Яндекс Такси» before «Яндекс». */
const BRANDS = 'Пятёрочка,Магнит,Перекрёсток,Лента,Дикси,Ашан,ВкусВилл,Окей,Азбука вкуса,Светофор,Чижик,Красное и белое,Яндекс Такси,Яндекс Плюс,Яндекс Еда,Яндекс Лавка,Яндекс Маркет,Яндекс Go,Яндекс Музыка,Яндекс,Кинопоиск,Самокат,Купер,Додо Пицца,Вкусно и точка,Бургер Кинг,Ozon,Озон,Wildberries,Вайлдберриз,М.Видео,МВидео,DNS,ДНС,Эльдорадо,Ситилинк,Спортмастер,Детский мир,Золотое яблоко,Лэтуаль,Леруа Мерлен,Лемана Про,IKEA,Hoff,Мегафон,МТС,Билайн,Теле2,Ростелеком,Аэрофлот,РЖД,Steam,Spotify,Netflix,Apple,Google,YouTube,Telegram Premium,Grab,Foodpanda,Bolt,Uber,Starbucks,McDonald’s,KFC,Burger King,7-Eleven,Big C,Lotus’s,Lazada,Shopee,Airbnb,Booking,Agoda'
  .split(',').map((name) => [recipientKey(name), name]).sort((a, b) => b[0].length - a[0].length);
/** The only words of trade that may be told about the others */
const TRADE = new Set('магазин,супермаркет,гипермаркет,маркет,market,mart,shop,store,кафе,cafe,кофе,coffee,кофейня,ресторан,restaurant,бар,bar,столовая,пекарня,bakery,булочная,пиццерия,pizza,суши,sushi,аптека,цветы,зоомагазин,ветклиника,такси,taxi,азс,заправка,парковка,parking,кинотеатр,кино,cinema,театр,музей,бассейн,спортзал,фитнес,fitness,gym,салон,барбершоп,прачечная,химчистка,ателье,ремонт,книжный,одежда,обувь,мебель,хозтовары,отель,hotel,хостел,hostel,билеты,школа,курсы,доставка,delivery'.split(','));
const BANK = /банк|bank|кошел|wallet|(?:^| )(?:карт\p{L}*|card|сч[её]т\p{L}*|account|pay|кредит\p{L}*)(?: |$)/u;

/**
 * What may be told about a recipient: { brand }, { trade } or nothing. Every letter comes from the two lists above and never
 * from the operation itself, so a name, a number or an address cannot leak whatever the operation holds.
 */
export function openName(counterparty, category) {
  if (!counterparty || NEVER.has(category) || !CATEGORIES.has(category)) return {};
  const key = recipientKey(counterparty);
  if (BANK.test(key)) return {};
  const brand = BRANDS.find(([k]) => key === k || key.startsWith(`${k} `));
  if (brand) return { brand: brand[1] };
  const trade = key.split(' ').find((w) => TRADE.has(w));
  return trade ? { trade } : {};
}

/** Gives every hidden recipient one number in the whole text, so that Claude sees «the same one again». */
export function namer() {
  const numbers = new Map(), cats = new Map(), names = [], count = { person: 0, other: 0 };
  const category = (c) => { if (CATEGORIES.has(c)) return c; if (!cats.has(c)) { cats.set(c, `своя категория ${cats.size + 1}`); names.push({ as: cats.get(c), name: c }); } return cats.get(c); };
  const recipient = (t) => {
    if (!t.counterparty) return 'без названия';
    const c = categoryOf(t), key = recipientKey(t.counterparty), person = c === 'Переводы людям';
    const { brand, trade } = t.account === 'tracker-manual' ? {} : openName(t.counterparty, c);
    if (brand) return brand;
    const id = `${person}|${key}`;
    if (!numbers.has(id)) { numbers.set(id, person ? `перевод человеку ${++count.person}` : `получатель ${++count.other}${trade ? ` (${trade})` : ''}`); names.push({ as: numbers.get(id), name: t.counterparty }); }
    return numbers.get(id);
  };
  return { recipient, category, names };
}

const n0 = (v) => String(Math.round(v)).replace('-0', '0');
const dm = (d) => `${d.slice(8)}.${d.slice(5, 7)}`;
const WEEK = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

/** Always in roubles. Returns the text and the list «who is who», which stays on the phone. */
export function claudeSummary({ txs, book, nowBook = book, hidden = [], budgets = { currency: 'RUB', limits: {} }, today, start }) {
  const { oldest, newest } = coverage(txs);
  if (!oldest) return undefined;
  const month = newest.slice(0, 7), v = review({ txs, month, view: 'RUB', book, nowBook, hidden, budgets, today }), who = namer(), rub = (t) => { const x = valueIn(t, 'RUB', book); return x === undefined ? undefined : -x; };
  const spend = txs.filter((t) => SPENDING_KINDS.has(t.kind)), full = lastFullMonths(oldest, newest, month, 6), months = [...full, month], asOf = v.scope.asOf;
  const D = +asOf.slice(8), inMonth = (m, to = m === month && !v.scope.full ? D : 31) => spend.filter((t) => t.date.startsWith(m) && +t.date.slice(8) <= to), total = (ops) => sum(ops.map((t) => rub(t) ?? 0)), bought = (ops) => ops.filter((t) => t.kind !== 'refund' && rub(t) > 0);
  const L = [], out = (...x) => L.push(...x), cell = (ops) => (ops.length ? `${n0(total(ops))} (${bought(ops).length})` : '0');
  const partial = !v.scope.full, title = (m) => (m === month && partial ? `${m} по ${+asOf.slice(8)} число` : m);
  out('СВОДКА ДЛЯ РАЗБОРА ТРАТ, версия 1', `Составлена ${today}. Данные с ${oldest} по ${newest}${start ? `, учёт начат ${start}` : ''}. Всё в рублях по курсу дня операции, до целых.`,
    'Потрачено = покупки + комиссии − возвраты. Переводы между своими счетами и обмены не входят. Исправления владельца уже учтены.', 'Названы только известные сети. Остальные получатели — номера: один номер — один получатель. Число в скобках после суммы — сколько покупок.');
  out('', 'МЕСЯЦЫ', 'месяц | полный | потрачено | заработано | покупок');
  for (const m of months) out(`${title(m)} | ${m === month && partial ? 'нет' : 'да'} | ${n0(total(inMonth(m)))} | ${n0(sum(txs.filter((t) => t.kind === 'income' && t.date.startsWith(m)).map((t) => -(rub(t) ?? 0))))} | ${bought(inMonth(m)).length}`);
  const gaps = months.map((m) => [m, longestGap(txs, m, oldest.startsWith(m) ? +oldest.slice(8) : 1, newest.startsWith(m) ? +newest.slice(8) : new Date(+m.slice(0, 4), +m.slice(5), 0).getDate())]).filter(([, g]) => g.days >= R.GAP_DAYS);
  out('', 'ДНИ БЕЗ ОПЕРАЦИЙ (10 и больше подряд, возможно, нет выписки)', gaps.length ? gaps.map(([m, g]) => `${m}: ${g.from}–${g.to} число`).join('; ') : 'нет');
  if (v.scope.late) out(`У счёта, с которого обычно много трат, данные только по ${asOf}`);
  if (v.scope.missing.length) out('У счёта, с которого обычно много трат, в этом месяце данных нет');
  const cats = [...new Set(months.flatMap((m) => inMonth(m).map(categoryOf)))].sort((a, b) => total(spend.filter((t) => categoryOf(t) === b)) - total(spend.filter((t) => categoryOf(t) === a)) || a.localeCompare(b, 'ru'));
  out('', 'КАТЕГОРИИ ПО МЕСЯЦАМ: сумма (покупок)', ['категория', ...months.map(title)].join(' | '));
  for (const c of cats) out([who.category(c), ...months.map((m) => cell(inMonth(m).filter((t) => categoryOf(t) === c)))].join(' | '));
  if (partial && full.length) { out('', `ТЕ ЖЕ ДНИ, 1–${D} число: сумма (покупок)`, ['категория', ...months.slice(-4)].join(' | ')); for (const c of cats) out([who.category(c), ...months.slice(-4).map((m) => cell(inMonth(m, D).filter((t) => categoryOf(t) === c)))].join(' | ')); }
  const WORD = { many: 'много', few: 'мало', normal: 'нормально', new: 'раньше не было', nodata: 'не хватает данных' };
  if (v.rows?.length) out('', 'ОЦЕНКА ТРЕКЕРА (без регулярных, разовых крупных и возвращённых)', 'категория | сейчас | обычно за те же дни | оценка', ...v.rows.map((r) => `${who.category(r.category)} | ${n0(r.sum)} | ${r.usual === undefined ? 'нет' : n0(r.usual)} | ${WORD[r.kind]}`));
  out('', 'РЕГУЛЯРНЫЕ ПЛАТЕЖИ', 'получатель | категория | раз в сколько месяцев | сумма | прежняя сумма | платежей | следующий', ...(v.recurring.length ? v.recurring.map((r) => { const now = rub(r.last); return `${who.recipient(r.last)} | ${who.category(categoryOf(r.last))} | ${r.months} | ${now === undefined ? 'нет курса' : n0(now)} | ${r.previousAmount && now !== undefined ? n0((now * r.previousAmount) / r.last.amount) : '—'} | ${r.payments.length} | ${r.next}`; }) : ['нет']));
  const regular = new Set(v.recurring.flatMap((r) => r.payments.map((p) => p.id))), big = months.flatMap((m) => bought(inMonth(m))).filter((t) => rub(t) >= v.limits.bigFrom && !regular.has(t.id) && !v.returned.has(t.id) && !FIXED.has(categoryOf(t))).sort((a, b) => rub(b) - rub(a)).slice(0, 15);
  out('', `КРУПНЫЕ ПОКУПКИ (от ${n0(v.limits.bigFrom)}, до 15)`, 'дата | категория | получатель | сумма', ...(big.length ? big.map((t) => `${t.date} | ${who.category(categoryOf(t))} | ${who.recipient(t)} | ${n0(rub(t))}`) : ['нет']));
  out('', 'МЕЛКИЕ ЧАСТЫЕ (каждая до 700, этот месяц)', 'что | категория | раз | сумма', ...(v.small.length ? v.small.map((s) => `${s.kind === 'recipient' ? who.recipient(txs.find((t) => t.counterparty && recipientKey(t.counterparty) === s.key && categoryOf(t) === s.category)) : 'разные получатели'} | ${who.category(s.category)} | ${s.count} | ${n0(s.sum)}`) : ['нет']));
  const by = new Map(); for (const t of months.flatMap((m) => bought(inMonth(m)))) { if (regular.has(t.id) || !t.counterparty) continue; const k = `${recipientKey(t.counterparty)}|${categoryOf(t)}`; by.set(k, [...(by.get(k) ?? []), t]); }
  const top = [...by.values()].sort((a, b) => total(b) - total(a)).slice(0, 20);
  out('', 'ПОЛУЧАТЕЛИ С САМОЙ БОЛЬШОЙ СУММОЙ (до 20, за все месяцы сводки)', 'получатель | категория | раз | сумма | последние даты', ...top.map((ops) => `${who.recipient(ops[0])} | ${who.category(categoryOf(ops[0]))} | ${ops.length} | ${n0(total(ops))} | ${ops.map((t) => t.date).sort().slice(-3).map(dm).join(', ')}`));
  const habit = ['Такси', 'Доставка еды', 'Кафе и рестораны'].map((c) => [c, months.flatMap((m) => bought(inMonth(m))).filter((t) => categoryOf(t) === c)]).filter(([, ops]) => ops.length);
  if (habit.length) out('', 'ДНИ НЕДЕЛИ И ВЕЧЕР: число покупок за все месяцы сводки', `категория | ${[1, 2, 3, 4, 5, 6, 0].map((d) => WEEK[d]).join(' | ')} | после 21:00 | время неизвестно`, ...habit.map(([c, ops]) => { const w = (d) => ops.filter((t) => new Date(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8)).getDay() === d).length; return `${c} | ${[1, 2, 3, 4, 5, 6, 0].map(w).join(' | ')} | ${ops.filter((t) => t.time >= '21:00').length} | ${ops.filter((t) => !t.time).length}`; }));
  out('', `ТРАТЫ ПО ДНЯМ, ${title(month)}`, Array.from({ length: D }, (_, i) => `${i + 1}: ${n0(total(spend.filter((t) => t.date === `${month}-${String(i + 1).padStart(2, '0')}`)))}`).join('; '));
  out('', 'ОБМЕНЫ И КОМИССИИ, этот месяц', `комиссии ${n0(v.fees)}; обменяно ${n0(v.exchange.turnover)}, потеря ${n0(v.exchange.loss)} (пар ${v.exchange.pairs}, без пары ${v.exchange.alone})`);
  const f = budgets.currency === 'RUB' ? 1 : 1 / (nowBook.usdPer('RUB', newest) ?? NaN), lim = Object.entries(budgets.limits).filter(([, x]) => Number.isFinite(x * f));
  out('', 'ЛИМИТЫ НА МЕСЯЦ', lim.length ? lim.map(([c, x]) => `${c === TOTAL ? 'все траты' : who.category(c)}: ${n0(x * f)}`).join('; ') : 'не заданы');
  const noRate = spend.filter((t) => rub(t) === undefined).length, byHand = spend.filter((t) => t.account === 'tracker-manual').length;
  out('', 'ЧЕГО НЕТ В СУММАХ', `операций без курса: ${noRate}; записано вручную: ${byHand} (в суммах есть)`, '', 'КОНЕЦ СВОДКИ');
  return { text: L.join('\n'), names: who.names };
}
