// Formulas of design/ideas/spending-review.md («Разбор трат»). An idea only: the app does not use this file.
// Reads the real functions of src/lib/finance, so the numbers are those of the app. Food is never here.
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
registerHooks({ resolve(s, c, next) { if (s.startsWith('.') && !/\.\w+$/.test(s)) { const u = new URL(s + '.ts', c.parentURL); if (fs.existsSync(fileURLToPath(u))) return { url: u.href, shortCircuit: true }; } return next(s, c); } });
const lib = (f) => import(new URL(`../../src/lib/${f}.ts`, import.meta.url).href);
export const { valueIn, makeRateBook } = await lib('finance/convert');
export const { lastFullMonths } = await lib('finance/months');
export const { SPENDING_KINDS, categoryOf } = await lib('finance/summary');
export const { findRecurring, recipientKey, addMonths } = await lib('finance/recurring');
export const { budgetMonth, TOTAL } = await lib('finance/budget');
const { MANUAL_ACCOUNT } = await lib('db/manualRepo');
const { addDays, daysBetween } = await lib('date');
import { exchangeCost, median, sum } from './formulas.mjs';

export const R = {
  BASE_MONTHS: 3, // the same «last full months» as the forecast of the budget
  FROM_DAY: 10, // before this day a month is not judged
  GAP_DAYS: 10, // so many days in a row without a single operation: the statement is missing
  LAG_DAYS: 7, // a main account ends this much earlier than the rest
  MAIN_SHARE: 0.2, // an account with this share of the spending is a main one
  SHARE: 0.25, MIN: 1000, MIN_SHARE: 0.01, // «много» and «мало»: 25 %, 1 000 ₽ and 1 % of a usual month
  Z_MANY: 1.3, Z_FEW: 1.65, // how many times the difference must exceed the chance spread of the purchases themselves
  BIG_SHARE: 0.05, BIG_MIN: 5000, // a big one-off purchase
  SMALL: 700, SMALL_TIMES: 6, SMALL_SUM: 1500, SMALL_CAT_TIMES: 10, SMALL_CAT_SUM: 3000,
  UNKNOWN_MAX: 0.3, // more unknown spending than this: no total of what could be left unspent
  SAVE_MIN: 1000, SAVE_SHARE: 0.01, LATE_DAYS: 10,
};
/** Always «обязательное», even without a found rhythm */
export const FIXED = new Set(['Жильё', 'Связь и интернет', 'Налоги и госплатежи']);
/** The app does not know what is behind these: no «could be left unspent» */
export const UNKNOWN = new Set(['Переводы людям', 'Наличные', 'Прочие покупки', 'Без категории']);
/** Judged like the others, but never in the total of what could be left unspent */
export const PROTECTED = new Set([...FIXED, ...UNKNOWN, 'Здоровье и оптика', 'Комиссии']);
/** Small purchases here are the everyday need, not a habit worth a line */
export const NOT_SMALL = new Set([...PROTECTED, 'Продукты', 'Транспорт', 'Подписки']);

const daysIn = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const day = (d) => +d.slice(8);
const isFee = (t) => t.kind === 'fee' || (SPENDING_KINDS.has(t.kind) && categoryOf(t) === 'Комиссии');

/** Days covered by the statements (the same as coverage() of useMoney.ts): what is written by hand does not count. */
export function coverage(txs) {
  const own = txs.filter((t) => t.account !== MANUAL_ACCOUNT), list = (own.length ? own : txs).map((t) => t.date).sort();
  return list.length ? { oldest: list[0], newest: list.at(-1) } : {};
}

/** The longest run of days without any operation of the statements inside a month. */
export function longestGap(txs, month, from, to) {
  const days = new Set(txs.filter((t) => t.account !== MANUAL_ACCOUNT && t.date.startsWith(month)).map((t) => day(t.date)));
  let best = { days: 0 }, start = from;
  for (let d = from; d <= to + 1; d++) if (d > to || days.has(d)) { if (d - start > best.days) best = { days: d - start, from: start, to: d - 1 }; start = d + 1; }
  return best;
}

/** Which months are compared and up to which day. */
export function reviewScope(txs, month, value) {
  const { oldest, newest } = coverage(txs);
  if (!oldest || newest.slice(0, 7) < month || oldest.slice(0, 7) > month) return { base: [], skipped: [], day: 0, full: false };
  const skipped = [], base = [];
  for (const m of lastFullMonths(oldest, newest, month, 24).reverse()) {
    if (base.length === R.BASE_MONTHS) break;
    const gap = longestGap(txs, m, oldest.startsWith(m) ? day(oldest) : 1, newest.startsWith(m) ? day(newest) : daysIn(m));
    if (gap.days >= R.GAP_DAYS) skipped.push({ month: m, from: gap.from, to: gap.to }); else base.push(m);
  }
  base.reverse();
  // an account that usually pays a lot may have an older statement than the others
  const end = newest.slice(0, 7) > month ? `${month}-${daysIn(month)}` : newest;
  const by = new Map(), last = new Map(); let all = 0;
  for (const t of txs) {
    if (t.account === MANUAL_ACCOUNT) continue;
    if (t.date > (last.get(t.account) ?? '')) last.set(t.account, t.date);
    if (!SPENDING_KINDS.has(t.kind) || !base.includes(t.date.slice(0, 7))) continue;
    const v = value(t) ?? 0; by.set(t.account, (by.get(t.account) ?? 0) + v); all += v;
  }
  let asOf = end; const missing = [];
  for (const [a, v] of by) {
    if (!(v >= R.MAIN_SHARE * all)) continue;
    const l = last.get(a);
    if (l < `${month}-01`) missing.push(a); else if (daysBetween(l, end) >= R.LAG_DAYS && l < asOf) asOf = l;
  }
  const d = day(asOf), gap = longestGap(txs, month, oldest.startsWith(month) ? day(oldest) : 1, d);
  // a last statement that ends up to 3 days before the end still closes the month (months.ts, EDGE_DAYS)
  const full = d >= daysIn(month) - 3 && newest.slice(0, 7) > month ? true : d >= daysIn(month);
  return { base, skipped, asOf, day: d, full, missing, late: asOf < end ? end : undefined, gap: gap.days >= R.GAP_DAYS ? gap : undefined, oldest, newest };
}

/** «Чаще» and «дороже за раз»: both parts together are exactly s1 − s0. */
export function split(s0, n0, s1, n1) {
  if (!(n0 > 0 && n1 > 0 && s0 > 0 && s1 > 0)) return { why: 'whole' };
  const c0 = s0 / n0, c1 = s1 / n1, often = ((n1 - n0) * (c0 + c1)) / 2, check = ((c1 - c0) * (n0 + n1)) / 2, [o, c] = [Math.abs(often), Math.abs(check)];
  return { c0, c1, often, check, why: o >= 2 * c ? 'often' : c >= 2 * o ? 'check' : 'both' };
}

/** The usual sum of a category: 3 months → the middle one, 2 → their mean, 1 → that month. */
export function usualOf(cells) {
  if (cells.length === 0) return undefined;
  if (cells.length === 3) return [...cells].sort((a, b) => a.s - b.s)[1];
  return { s: sum(cells.map((c) => c.s)) / cells.length, n: sum(cells.map((c) => c.n)) / cells.length };
}

/**
 * How much a sum moves by chance when the habits stay the same: the square root of the sum of squares of the purchases
 * (purchases come at random moments), of this month and of the average base month together.
 */
export const chanceSpread = (now, cells) => Math.sqrt(now.q + sum(cells.map((c) => c.q)) / cells.length ** 2);

/** now, cells: { s: sum, n: purchases, q: sum of squares }; cells: the same days of the base months. min: the smallest difference worth a word. */
export function verdict(now, cells, { min, day: d, incomplete = false, unknown = 0 }) {
  const u = usualOf(cells);
  if (unknown > 0 || now.s < 0) return { kind: 'nodata', why: unknown > 0 ? 'rate' : 'refunds', ...(u ? { usual: u.s } : {}) };
  if (!u) return { kind: 'nodata', why: 'months' };
  const diff = now.s - u.s, out = { usual: u.s, usualN: u.n, diff, ...split(u.s, u.n, now.s, now.n) };
  if (cells.length < 2) return { kind: 'nodata', why: 'months', ...out, reason: out.why };
  if (d < R.FROM_DAY) return { kind: 'nodata', why: 'early', ...out, reason: out.why };
  if (cells.every((c) => c.s <= 0 && c.n === 0)) return { kind: now.s >= min ? 'new' : 'normal', ...out };
  const enough = Math.abs(diff) >= R.SHARE * u.s && Math.abs(diff) >= min, spread = chanceSpread(now, cells);
  if (enough && diff >= R.Z_MANY * spread && now.s > Math.max(...cells.map((c) => c.s))) return { kind: 'many', ...out };
  if (enough && -diff >= R.Z_FEW * spread && now.s < Math.min(...cells.map((c) => c.s))) return { kind: incomplete ? 'nodata' : 'few', ...(incomplete ? { reason: out.why } : {}), ...out, ...(incomplete ? { why: 'incomplete' } : {}) };
  return { kind: 'normal', ...(enough ? { wide: true } : {}), ...out };
}

export function review({ txs, month, view = 'RUB', book, nowBook = book, hidden = [], budgets = { currency: 'RUB', limits: {} }, today }) {
  const value = (t) => { const v = valueIn(t, view, book); return v === undefined ? undefined : -v; };
  const sc = reviewScope(txs, month, value);
  const { oldest, newest } = coverage(txs);
  // thresholds are in roubles; in dollars they go by the last known rate
  const k = view === 'RUB' ? 1 : (nowBook.usdPer('RUB', newest ?? today) ?? 0.0125);
  if (!sc.day) return { empty: true, scope: sc };
  const spending = txs.filter((t) => SPENDING_KINDS.has(t.kind));
  const recurring = findRecurring(txs, today).filter((r) => !hidden.includes(r.key));
  const regular = new Set(recurring.flatMap((r) => r.payments.map((p) => p.id)));
  const months = [...sc.base, month];

  // a purchase and its full refund (the rule of topSpending): both leave the comparison, also across months
  const returned = new Set(), refunds = spending.filter((t) => t.kind === 'refund');
  for (const t of spending.filter((x) => x.kind === 'expense').sort((a, b) => (value(b) ?? 0) - (value(a) ?? 0))) {
    const i = refunds.findIndex((r) => r.counterparty === t.counterparty && r.category === t.category && r.currency === t.currency && r.date >= t.date && Math.abs(r.amount + t.amount) < 0.005 * Math.abs(t.amount));
    if (i >= 0) { returned.add(t.id); returned.add(refunds[i].id); refunds.splice(i, 1); }
  }

  const wholeMonth = (m) => sum(spending.filter((t) => t.date.startsWith(m)).map((t) => value(t) ?? 0));
  const usualTotal = sc.base.length ? median(sc.base.map(wholeMonth)) : sum(spending.filter((t) => t.date.startsWith(month) && t.date <= sc.asOf).map((t) => value(t) ?? 0));
  const bigFrom = Math.max(R.BIG_MIN * k, R.BIG_SHARE * usualTotal), min = Math.max(R.MIN * k, R.MIN_SHARE * usualTotal);

  const inScope = spending.filter((t) => months.includes(t.date.slice(0, 7)));
  const repeats = (t) => t.counterparty && inScope.some((x) => x.kind === 'expense' && x.counterparty && x.date.slice(0, 7) !== t.date.slice(0, 7) && recipientKey(x.counterparty) === recipientKey(t.counterparty) && value(x) >= value(t) / 2 && value(x) <= value(t) * 2);
  const bucket = (t) => {
    if (returned.has(t.id)) return 'returned';
    if (isFee(t)) return 'fees';
    if (regular.has(t.id) || FIXED.has(categoryOf(t))) return 'fixed';
    if (t.kind === 'expense' && value(t) >= bigFrom && !repeats(t)) return 'big';
    return 'ordinary';
  };
  const parts = (m, limit) => {
    const out = { spent: 0, fixed: 0, big: 0, fees: 0, returned: 0, ordinary: 0, unconverted: 0, cats: new Map(), bigs: [], ops: [] };
    for (const t of inScope) {
      if (!t.date.startsWith(m) || day(t.date) > limit) continue;
      const v = value(t), b = bucket(t);
      if (v === undefined) out.unconverted++;
      out.spent += v ?? 0; out[b] += v ?? 0;
      if (b === 'big') out.bigs.push(t);
      if (b !== 'ordinary') continue;
      const c = out.cats.get(categoryOf(t)) ?? { s: 0, n: 0, q: 0, unknown: 0 };
      if (v === undefined) c.unknown++; else { c.s += v; c.q += v * v; if (v > 0) c.n++; out.ops.push(t); }
      out.cats.set(categoryOf(t), c);
    }
    return out;
  };
  const cut = (m) => (sc.full ? 31 : Math.min(sc.day, daysIn(m)));
  const now = parts(month, sc.day), base = sc.base.map((m) => parts(m, cut(m)));
  const incomplete = Boolean(sc.gap || sc.missing.length);

  const empty = { s: 0, n: 0, q: 0, unknown: 0 };
  const rows = [...new Set([...now.cats.keys(), ...base.flatMap((b) => [...b.cats.keys()])])].map((category) => {
    const c = now.cats.get(category) ?? empty, cells = base.map((b) => b.cats.get(category) ?? empty);
    return { category, sum: c.s, count: c.n, cells, ...verdict(c, cells, { min, day: sc.day, incomplete, unknown: c.unknown }) };
  }).filter((r) => r.sum !== 0 || r.kind === 'few' || r.kind === 'nodata').sort((a, b) => b.sum - a.sum || a.category.localeCompare(b.category, 'ru'));

  // small frequent purchases: first one recipient, then what is left of a category
  const smallOf = (p) => {
    const small = p.ops.filter((t) => t.kind === 'expense' && value(t) > 0 && value(t) <= R.SMALL * k && !NOT_SMALL.has(categoryOf(t))), out = [], used = new Set();
    const group = (key, times, least, kind) => { const g = new Map(); for (const t of small) { if (used.has(t.id)) continue; const x = key(t); if (x) g.set(x, [...(g.get(x) ?? []), t]); }
      for (const [x, ops] of g) { const s = sum(ops.map(value)); if (ops.length >= times && s >= least * k) { ops.forEach((t) => used.add(t.id)); out.push({ kind, key: x, name: kind === 'recipient' ? ops.at(-1).counterparty : x, category: categoryOf(ops[0]), count: ops.length, sum: s }); } } };
    group((t) => t.counterparty && recipientKey(t.counterparty), R.SMALL_TIMES, R.SMALL_SUM, 'recipient');
    group(categoryOf, R.SMALL_CAT_TIMES, R.SMALL_CAT_SUM, 'category');
    return out.sort((a, b) => b.sum - a.sum);
  };
  // the same key in the base months, whether it was frequent there or not
  const smallIn = (p, x) => { const ops = p.ops.filter((t) => t.kind === 'expense' && value(t) > 0 && value(t) <= R.SMALL * k && (x.kind === 'recipient' ? t.counterparty && recipientKey(t.counterparty) === x.key : categoryOf(t) === x.key)); return { s: sum(ops.map(value)), n: ops.length }; };
  const small = smallOf(now).map((x) => (base.length ? { ...x, usual: usualOf(base.map((b) => smallIn(b, x))) } : x));

  // what could be left unspent: only above the owner's own highest month, only in flexible known categories
  const unknownShare = now.ordinary > 0 ? sum(rows.filter((r) => UNKNOWN.has(r.category)).map((r) => Math.max(0, r.sum))) / now.ordinary : 0;
  const savedFrom = rows.filter((r) => r.kind === 'many' && !PROTECTED.has(r.category)).map((r) => ({ category: r.category, sum: r.sum - Math.max(...r.cells.map((c) => c.s)) }));
  const step = view === 'RUB' ? 100 : 1, total = Math.floor(sum(savedFrom.map((x) => x.sum)) / step + 1e-9) * step;
  const why = sc.base.length < 2 ? 'months' : sc.day < R.FROM_DAY ? 'early' : now.unconverted ? 'rate' : unknownShare > R.UNKNOWN_MAX ? 'unknown' : total < Math.max(R.SAVE_MIN * k, R.SAVE_SHARE * (now.spent - now.big)) ? 'little' : undefined;

  const perMonth = (r) => { const v = value(r.last); return v === undefined ? undefined : v / r.months; };
  const active = recurring.filter((r) => r.active);
  const price = (r, a) => (perMonth(r) * r.months * a) / r.last.amount;
  const subs = active.filter((r) => !FIXED.has(r.category ?? ''));
  const inside = (d) => d.slice(0, 7) === month;
  const x = exchangeCost(txs.filter((t) => t.kind === 'exchange' && t.date >= addDays(`${month}-01`, -2) && t.date <= addDays(sc.asOf, 2)).flatMap((t) => { const v = valueIn(t, view, book); return v === undefined ? [] : [{ date: t.date, kind: t.kind, value: v }]; }));
  const pairs = x.pairs.filter((p) => inside(p.date) && p.date <= sc.asOf), turnover = sum(pairs.map((p) => p.value)), loss = sum(pairs.map((p) => p.loss));

  return {
    scope: sc, spent: now.spent, parts: { fixed: now.fixed, ordinary: now.ordinary, big: now.big, fees: now.fees, returned: now.returned }, unconverted: now.unconverted,
    usualOrdinary: base.length ? usualOf(base.map((b) => ({ s: b.ordinary, n: 0 }))).s : undefined,
    limits: { bigFrom, min }, rows, bigs: now.bigs.map((t) => ({ t, value: value(t) })).sort((a, b) => b.value - a.value), small,
    save: why ? { why } : { total, from: savedFrom }, unknownShare,
    regular: {
      home: sum(active.filter((r) => FIXED.has(r.category ?? '')).map((r) => perMonth(r) ?? 0)), subs: sum(subs.map((r) => perMonth(r) ?? 0)),
      dearer: active.filter((r) => r.previousAmount && Math.abs(r.last.amount) > Math.abs(r.previousAmount) && perMonth(r) !== undefined).map((r) => ({ name: r.name, from: price(r, r.previousAmount), to: value(r.last), perYear: ((value(r.last) - price(r, r.previousAmount)) * 12) / r.months })),
      ask: subs.filter((r) => perMonth(r) !== undefined && (r.months > 1 || (r.payments.length >= 6 && value(r.last) <= 500 * k))).map((r) => ({ name: r.name, months: r.months, sum: value(r.last), perYear: perMonth(r) * 12 })),
      list: active,
    },
    fees: now.fees, exchange: { turnover, loss, pairs: pairs.length, alone: x.alone, show: pairs.length > 0 && loss >= Math.max(300 * k, 0.005 * turnover) },
    free: freeDay({ txs, month, view, book, nowBook, budgets, today, recurring: active }),
    recurring: active, returned,
  };
}

/** Regular payments that are still to come this month, after the last day with data. */
export function paymentsAhead(recurring, asOf, month) {
  const end = `${month}-${daysIn(month)}`, out = [];
  for (const r of recurring) for (let i = 1; ; i++) {
    const due = addMonths(r.last.date, r.months * i);
    if (due > end) break;
    // already due but not in the statement: still expected for 10 days (LATE_DAYS of recurring.ts)
    if (due > asOf || daysBetween(due, asOf) <= R.LATE_DAYS) out.push({ r, due });
  }
  return out;
}

/** The one «свободно в день» of the app: what is left of the limit for everything, minus the regular payments ahead. */
export function freeDay({ txs, month, view, book, nowBook, budgets, today, recurring }) {
  const cov = coverage(txs), b = budgetMonth(txs, month, budgets, view, book, nowBook, cov, cov.newest, today), row = b.rows.find((r) => r.category === TOTAL);
  if (!row || b.daysLeft === 0 || !b.asOf) return undefined;
  const ahead = paymentsAhead(recurring, b.asOf, month), known = ahead.map((a) => ({ name: a.r.name, due: a.due, value: valueIn(a.r.last, view, book) })).filter((a) => a.value !== undefined);
  const aheadSum = -sum(known.map((a) => a.value)), free = row.left - aheadSum;
  return { left: row.left, ahead: aheadSum, payments: known, daysLeft: b.daysLeft, perDay: Math.max(0, free) / b.daysLeft, short: Math.max(0, -free), old: row.perDay };
}
