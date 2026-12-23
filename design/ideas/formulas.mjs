// Formulas of design/ideas/metrics.md as plain functions. Ideas only: the app does not use this file.
// Everything here works on data the app already stores; names of tables and fields are in metrics.md.

export const KCAL_PER_KG = 7700; // NUTRITION_MATH §3

const DAY = 86_400_000;
const toMs = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8));
export const addDays = (d, n) => new Date(toMs(d) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY);
export const isWeekend = (d) => [0, 6].includes(new Date(toMs(d)).getUTCDay());
export const round10 = (v) => Math.round(v / 10) * 10;

export const sum = (xs) => xs.reduce((s, x) => s + x, 0);
export const mean = (xs) => (xs.length ? sum(xs) / xs.length : NaN);
export const sd = (xs) => {
  const m = mean(xs);
  return xs.length > 1 ? Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1)) : NaN;
};
export function quantile(xs, q) {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
}
export const median = (xs) => quantile(xs, 0.5);

/** Repeatable random numbers: the same data give the same answer on every opening. */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Common rule: a day that was written down completely ------------------------------------------

/** Threshold in kcal; `kcals`: filled days of the last 56 days before today. */
export const fullDayFrom = (kcals, bmr) => 0.5 * Math.max(kcals.length ? median(kcals) : 0, bmr);

// --- 1. How the day will end ----------------------------------------------------------------------

const MAIN = ['breakfast', 'lunch', 'dinner'];
/** Until what hour a meal without entries is still expected */
const UNTIL = { breakfast: 12, lunch: 17, dinner: 24 };
export const DAY_MIN_HISTORY = 10;

/**
 * history: complete days [{ date, breakfast, lunch, dinner, snack }], kcal per meal (0 = not eaten).
 * eaten: the same for today. Returns kcal expected at the end of the day with the usual spread.
 */
export function dayForecast({ date, hour, eaten, history, norm }) {
  if (history.length < DAY_MIN_HISTORY) return { ok: false, have: history.length };
  const same = history.filter((h) => isWeekend(h.date) === isWeekend(date));
  const days = same.length >= 8 ? same : history;
  const ahead = MAIN.filter((m) => !(eaten[m] > 0) && hour < UNTIL[m]);
  const rest = (h, meals) =>
    sum(meals.map((m) => h[m])) + Math.max(0, h.snack - (eaten.snack ?? 0));
  const now = sum([...MAIN, 'snack'].map((m) => eaten[m] ?? 0));
  const all = days.map((h) => rest(h, ahead));
  const total = now + median(all);
  const share = total / norm;
  return {
    ok: true,
    now,
    ahead,
    total,
    from: now + quantile(all, 0.25),
    to: now + quantile(all, 0.75),
    diff: total - norm,
    status: share < 0.9 ? 'under' : share > 1.05 ? 'over' : 'ok',
    days: days.length,
    // what the next meal may weigh in kcal so that the day still ends at the norm
    room: ahead.length ? norm - now - median(days.map((h) => rest(h, ahead.slice(1)))) : norm - now,
  };
}

/** Norm expected in the evening: in the morning the watch has counted only a part of the movement. */
export function eveningNorm({ bmr, trust, delta, activeNow, activeBefore }) {
  const active = Math.max(activeNow, activeBefore.length ? median(activeBefore) : 0);
  return round10(bmr + active * trust - delta);
}

/** Own past meals that fit into `room`; best: covers the missing protein and uses the room. */
export function mealsThatFit(meals, room, proteinLeft, limit = 3) {
  if (!(room >= 150)) return [];
  const seen = new Set();
  return meals
    .filter((m) => m.kcal > 0 && m.kcal <= room)
    .map((m) => ({
      ...m,
      score: m.kcal / room + (proteinLeft > 0 ? Math.min(m.protein, proteinLeft) / proteinLeft : 0),
    }))
    .sort((a, b) => b.score - a.score || b.date.localeCompare(a.date))
    .filter((m) => !seen.has(m.foods) && seen.add(m.foods))
    .slice(0, limit);
}

// --- 2. Fat or water ------------------------------------------------------------------------------

export const SCALE_MAX_GAP = 7;
/** How wrong eaten and spent together may be */
export const ENERGY_ERROR = 0.2;

/** before/after: { date, kg }; day(date) → { eaten, spent } or undefined when it is not complete. */
export function fatOrWater(before, after, day) {
  if (!before || !after) return { ok: false, why: 'one weighing' };
  const gap = daysBetween(before.date, after.date);
  if (gap < 1 || gap > SCALE_MAX_GAP) return { ok: false, why: `gap ${gap} d` };
  let balance = 0;
  let spent = 0;
  for (let i = 0; i < gap; i++) {
    const d = day(addDays(before.date, i));
    if (!d) return { ok: false, why: `no complete day ${addDays(before.date, i)}` };
    balance += d.eaten - d.spent;
    spent += d.spent;
  }
  const scale = after.kg - before.kg;
  const tissue = balance / KCAL_PER_KG;
  const error = (ENERGY_ERROR * spent) / KCAL_PER_KG;
  const other = scale - tissue;
  return {
    ok: true,
    gap,
    scale,
    tissue,
    error,
    other,
    kind:
      Math.abs(scale) < 0.3
        ? Math.abs(tissue) > error
          ? 'hidden' // the scale stands still, water covers the change
          : 'same'
        : Math.abs(other) > 2 * error
          ? 'water'
          : 'food',
  };
}

/** What could hold water or lie in the stomach; upper limits in kg, only when well above the usual. */
export function waterHints(yesterday, usual) {
  const out = [];
  const carbs = yesterday.carbs - usual.carbs;
  if (yesterday.carbs > 1.3 * usual.carbs && carbs >= 60)
    out.push({ kind: 'carbs', extraG: carbs, upToKg: (carbs * 4) / 1000 });
  const grams = yesterday.grams - usual.grams;
  if (yesterday.grams > 1.3 * usual.grams && grams >= 300)
    out.push({ kind: 'mass', extraG: grams, upToKg: grams / 1000 });
  return out;
}

// --- 3. Where the extra money went ----------------------------------------------------------------

export const BIG_SHARE = 0.05;

/**
 * a, b: operations of two comparable periods [{ value (+ spent, − refund), category, name, regular }].
 * Big one-off purchases are named, the rest is split by category into «how often» and «how much».
 * A big payment that the same recipient got in the other period too (rent) is not a one-off.
 * big + categories = difference exactly.
 */
export function explainSpending(a, b, bigShare = BIG_SHARE) {
  const total = (ops) => sum(ops.map((o) => o.value));
  const base = Math.max(total(a), total(b));
  const limit = base > 0 ? bigShare * base : Infinity;
  const repeated = (o, other) =>
    o.name !== undefined &&
    other.some((x) => x.name === o.name && x.value >= o.value / 2 && x.value <= o.value * 2);
  const oneOff = (ops, other) =>
    new Set(ops.filter((o) => !o.regular && o.value >= limit && !repeated(o, other)));
  const [bigA, bigB] = [oneOff(a, b), oneOff(b, a)];
  const big = [
    ...[...bigB].map((o) => ({ ...o, effect: o.value })),
    ...[...bigA].map((o) => ({ ...o, effect: -o.value })),
  ];
  const group = (ops, skip) => {
    const g = new Map();
    for (const o of ops) {
      if (skip.has(o)) continue;
      const r = g.get(o.category) ?? { s: 0, n: 0 };
      r.s += o.value;
      if (o.value > 0) r.n++; // a refund lowers the sum, it is not a visit
      g.set(o.category, r);
    }
    return g;
  };
  const [ga, gb] = [group(a, bigA), group(b, bigB)];
  const categories = [...new Set([...ga.keys(), ...gb.keys()])].map((category) => {
    const x = ga.get(category) ?? { s: 0, n: 0 };
    const y = gb.get(category) ?? { s: 0, n: 0 };
    const row = { category, effect: y.s - x.s, n0: x.n, n1: y.n };
    if (!(x.n && y.n && x.s > 0 && y.s > 0)) return { ...row, kind: 'whole' };
    const [c0, c1] = [x.s / x.n, y.s / y.n];
    const often = ((y.n - x.n) * (c0 + c1)) / 2;
    const check = ((c1 - c0) * (x.n + y.n)) / 2;
    const [o, c] = [Math.abs(often), Math.abs(check)];
    return {
      ...row,
      c0,
      c1,
      often,
      check,
      kind: o >= 2 * c ? 'often' : c >= 2 * o ? 'check' : 'both',
    };
  });
  const rows = [...big.map((o) => ({ ...o, kind: 'big' })), ...categories].sort(
    (p, q) => Math.abs(q.effect) - Math.abs(p.effect),
  );
  return { from: total(a), to: total(b), diff: total(b) - total(a), limit, rows };
}

// --- 4. Which days cost more ----------------------------------------------------------------------

export const GROUP_MIN = 6;
/** Two kinds of days that share more than this are one finding */
const SAME_DAYS = 0.7;

/** How often chance alone gives a difference at least as big (shuffling the labels of the days). */
export function chance(values, flags, rounds = 4000, seed = 1) {
  const n1 = flags.filter(Boolean).length;
  const n0 = values.length - n1;
  const all = sum(values);
  const diff = (s1) => s1 / n1 - (all - s1) / n0;
  const real = diff(sum(values.filter((_, i) => flags[i])));
  const rnd = random(seed);
  const v = [...values];
  let hits = 0;
  for (let r = 0; r < rounds; r++) {
    let s = 0;
    for (let i = 0; i < n1; i++) {
      const j = i + Math.floor(rnd() * (v.length - i));
      [v[i], v[j]] = [v[j], v[i]];
      s += v[i];
    }
    if (Math.abs(diff(s)) >= Math.abs(real) - 1e-9) hits++;
  }
  return { diff: real, p: (hits + 1) / (rounds + 1), n1, n0 };
}

/** Several questions to the same days: the bar is raised for each (Holm). */
export function holm(ps) {
  const order = ps.map((p, i) => [p, i]).sort((x, y) => x[0] - y[0]);
  const out = [];
  let worst = 0;
  order.forEach(([p, i], k) => {
    worst = Math.max(worst, Math.min(1, p * (ps.length - k)));
    out[i] = worst;
  });
  return out;
}

/** days: [{ over (kcal above the norm), flags: { name: true | false | undefined } }] */
export function costlyDays(days, names, { level = 0.05, minKcal = 100, rounds = 4000 } = {}) {
  const tested = names.flatMap((name) => {
    const known = days.filter((d) => d.flags[name] !== undefined);
    const flags = known.map((d) => d.flags[name]);
    const n1 = flags.filter(Boolean).length;
    if (n1 < GROUP_MIN || known.length - n1 < GROUP_MIN) return [];
    const r = chance(
      known.map((d) => d.over),
      flags,
      rounds,
    );
    return [{ name, ...r, kgPerMonth: (((r.diff * n1) / known.length) * 30.4) / KCAL_PER_KG }];
  });
  const adjusted = holm(tested.map((t) => t.p));
  const rows = tested
    .map((t, i) => ({
      ...t,
      pAll: adjusted[i],
      show: adjusted[i] <= level && Math.abs(t.diff) >= minKcal,
    }))
    .sort((x, y) => x.pAll - y.pAll || Math.abs(y.diff) - Math.abs(x.diff));
  // two names for nearly the same days: only the first is told
  const shown = [];
  for (const row of rows) {
    if (!row.show) continue;
    const twin = shown.find((s) => {
      const both = days.filter((d) => d.flags[row.name] && d.flags[s.name]).length;
      return both > SAME_DAYS * Math.min(row.n1, s.n1);
    });
    if (twin) Object.assign(row, { show: false, sameAs: twin.name });
    else shown.push(row);
  }
  return rows;
}

// --- 5. Capital: the market or you ----------------------------------------------------------------

/**
 * start, end: [{ account, asset, amount }] on two dates; p0, p1: { asset: price } on the same dates
 * in the shown currency. market + you = change exactly. Left out and named: accounts that were not
 * known at the start and assets without a price on one of the dates.
 */
export function marketOrYou({ start, end, p0, p1, ops = { earned: 0, spent: 0 } }) {
  const accounts = new Set(start.map((h) => h.account));
  const skipped = new Set(end.filter((h) => !accounts.has(h.account)).map((h) => h.account));
  const rows = new Map();
  for (const [list, field] of [
    [start, 'q0'],
    [end.filter((h) => accounts.has(h.account)), 'q1'],
  ]) {
    for (const h of list) {
      const r = rows.get(h.asset) ?? { q0: 0, q1: 0 };
      r[field] += h.amount;
      rows.set(h.asset, r);
    }
  }
  let market = 0;
  let you = 0;
  const byAsset = [];
  for (const [asset, { q0, q1 }] of rows) {
    const [a, b] = [p0[asset], p1[asset]];
    if (!(a > 0) || !(b > 0)) {
      skipped.add(asset);
      continue;
    }
    const m = ((q0 + q1) / 2) * (b - a);
    market += m;
    you += (q1 - q0) * ((a + b) / 2);
    if (m !== 0) byAsset.push({ asset, market: m });
  }
  byAsset.sort((x, y) => Math.abs(y.market) - Math.abs(x.market));
  const saved = ops.earned - ops.spent;
  return {
    change: market + you,
    market,
    you,
    saved,
    unexplained: you - saved,
    byAsset,
    skipped: [...skipped],
  };
}

// --- 6. How far to trust the watch ----------------------------------------------------------------

function slope(points) {
  const mx = mean(points.map((p) => p.x));
  const my = mean(points.map((p) => p.y));
  const den = sum(points.map((p) => (p.x - mx) ** 2));
  const k = sum(points.map((p) => (p.x - mx) * (p.y - my))) / den;
  const rss = sum(points.map((p) => (p.y - my - k * (p.x - mx)) ** 2));
  return { k, se: Math.sqrt(rss / Math.max(1, points.length - 2) / den) };
}

/** weights: [{ day (number), kg }]; eaten, active: averages per day of the same window. */
export function watchTrust({ weights, eaten, active, bmr }) {
  if (weights.length < 8 || !(active >= 200)) return { ok: false };
  const { k, se } = slope(weights.map((w) => ({ x: w.day, y: w.kg })));
  const spent = eaten - k * KCAL_PER_KG;
  const trust = (kcal) => ((kcal - bmr) / active) * 100;
  const wide = 1.28 * se * KCAL_PER_KG; // 8 cases of 10
  const [from, to] = [trust(spent - wide), trust(spent + wide)];
  const raw = trust(spent);
  return {
    ok: true,
    spent,
    raw,
    from,
    to,
    sure: to - from <= 40,
    set: Math.min(100, Math.max(50, Math.round(raw / 10) * 10)),
  };
}

// --- 7. A purchase in days of the reserve ---------------------------------------------------------

export const inDays = (value, planPerMonth) =>
  planPerMonth > 0 ? value / ((planPerMonth * 12) / 365.25) : undefined;

// --- 8. What may be spent a day, with the payments still ahead ------------------------------------

export function freePerDay({ limit, spent, daysLeft, ahead }) {
  const left = limit - spent;
  const free = left - sum(ahead);
  return {
    shownNow: daysLeft > 0 ? Math.max(0, left) / daysLeft : undefined,
    perDay: daysLeft > 0 ? Math.max(0, free) / daysLeft : undefined,
    short: free < 0 ? -free : 0,
  };
}

// --- 9. What is missing week after week -----------------------------------------------------------

/** days: [{ known (amount from foods with data), kcal, kcalKnown }], complete days only. */
export function shortage(days, norm) {
  if (days.length < 14) return { ok: false, have: days.length };
  const coverage = sum(days.map((d) => d.kcalKnown)) / sum(days.map((d) => d.kcal));
  if (!(coverage >= 0.7)) return { ok: false, coverage };
  const amounts = days.map((d) => d.known);
  const share = mean(amounts) / coverage / norm;
  const upper = (mean(amounts) + (1.28 * sd(amounts)) / Math.sqrt(days.length)) / coverage / norm;
  return { ok: true, share, upper, coverage, low: upper < 0.8 };
}

// --- 10. What is unusual this week ----------------------------------------------------------------

export function unusual(value, before, { z = 5, minShare = 0.25, minWeeks = 8 } = {}) {
  if (before.length < minWeeks) return { ok: false, have: before.length };
  const m = median(before);
  const spread = 1.4826 * median(before.map((x) => Math.abs(x - m)));
  const score = (value - m) / Math.max(spread, 0.05 * Math.abs(m), 1e-9);
  return {
    ok: true,
    usual: m,
    score,
    show: Math.abs(score) >= z && Math.abs(value - m) >= minShare * Math.abs(m),
  };
}

// --- 11. Evening out the week ---------------------------------------------------------------------

/** over: eaten − norm of the complete days of this week; daysLeft: today included. */
export function evenOut({ over, norm, daysLeft, floor }) {
  const debt = sum(over);
  if (!(debt > 0) || daysLeft < 1) return { debt, norm };
  const cut = Math.min(debt / daysLeft, 0.1 * norm, Math.max(0, norm - floor));
  const next = Math.floor((norm - cut) / 10 + 1e-9) * 10;
  return { debt, norm: next, restKcal: Math.max(0, debt - cut * daysLeft) };
}

// --- 12. What exchanges and fees cost -------------------------------------------------------------

/** ops: [{ date, kind, value }] with signed values in the shown currency. */
export function exchangeCost(ops) {
  const fees = -sum(ops.filter((o) => o.kind === 'fee').map((o) => o.value));
  const ins = ops.filter((o) => o.kind === 'exchange' && o.value > 0);
  const pairs = [];
  let alone = 0;
  for (const out of ops.filter((o) => o.kind === 'exchange' && o.value < 0)) {
    const near = ins
      .filter((i) => Math.abs(daysBetween(out.date, i.date)) <= 2)
      .filter((i) => i.value / -out.value > 0.9 && i.value / -out.value < 1.1)
      .sort((x, y) => Math.abs(x.value + out.value) - Math.abs(y.value + out.value))[0];
    if (!near) {
      alone++;
      continue;
    }
    ins.splice(ins.indexOf(near), 1);
    pairs.push({ date: out.date, value: -out.value, loss: -out.value - near.value });
  }
  const turnover = sum(pairs.map((p) => p.value));
  const loss = sum(pairs.map((p) => p.loss));
  return {
    fees,
    loss,
    turnover,
    share: turnover > 0 ? loss / turnover : undefined,
    pairs,
    alone: alone + ins.length,
  };
}
