// Subscriptions and other regular payments, found by their rhythm (docs/FINANCE_MATH.md §8).
import { addDays, daysBetween, parseLocalDate } from '../date';
import { MANUAL_ACCOUNT } from '../db/manualRepo';
import type { FinTx } from './types';

/** Days between payments and how many payments a year that makes. */
const RHYTHMS = [
  { months: 1, min: 26, max: 35 },
  { months: 3, min: 85, max: 97 },
  { months: 12, min: 350, max: 380 },
] as const;
type Rhythm = (typeof RHYTHMS)[number];

/** Categories where payments are regular by nature: two payments are enough, the sum may change. */
const REGULAR = new Set(['Подписки', 'Связь и интернет', 'Жильё']);
const STRICT = 1.1; // the same sum ± 10 %
const LOOSE = 2; // a new price or a bill that depends on use
/** Other purchases at the same place: more than half as many again means it is a shop, not a bill */
const MAX_DENSITY = 1.5;
/** Days a payment may be late before it counts as stopped */
const LATE_DAYS = 10;
/** The same when the account itself has no newer operations (a closed card, an old statement) */
const VERY_LATE_DAYS = 45;
/** How long a stopped payment is still mentioned */
const STOPPED_SHOWN_DAYS = 100;

/** A new price is mentioned while the old one is among this many earlier payments */
const PRICE_LOOKBACK = 3;
const PRICE_CHANGE = 1.02;

export type Recurring = {
  /** Stays the same between packages: recipient, currency and the first payment */
  key: string;
  name: string;
  category?: string;
  months: 1 | 3 | 12;
  /** Oldest first */
  payments: FinTx[];
  last: FinTx;
  /** Expected date of the next payment, today or later */
  next: string;
  /** The sum before the latest change of price (more than 2 %, within the last few payments) */
  previousAmount?: number;
  active: boolean;
};

/** Digits that tell people apart: «Телефон …1234», «Договор 555001», «+7 900 000-00-01» */
const IDENTIFYING =
  /(?:…|\.{2,}|·{2,}|•+|№)\s*\d{3,}|\d{10,}|\+\d|(?:^|[^\p{L}])(?:телефон|тел|договор|контракт|сч[её]т|карта|номер)[^\p{L}\d]*\d{3,}/u;

/**
 * «Яндекс*Плюс 1234» and «яндекс плюс» are one recipient: numbers of shops and terminals do not
 * matter. «Телефон …1234» and «Телефон …5678» are two: there the number is the name.
 */
export function recipientKey(name: string): string {
  const s = name.toLowerCase().replaceAll('ё', 'е');
  if (IDENTIFYING.test(s)) return s.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return (
    s
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .replace(/(^| )\d{3,}(?= |$)/g, ' ')
      .replace(/ +/g, ' ')
      .trim() || s.trim()
  );
}

/** The same day n months later; 31 January → 28 February. */
export function addMonths(date: string, n: number): string {
  const p = parseLocalDate(date);
  if (!p) return date;
  const index = p.y * 12 + p.m - 1 + n;
  const [y, m] = [Math.floor(index / 12), (index % 12) + 1];
  const day = Math.min(p.d, new Date(y, m, 0).getDate());
  return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** A payment with its day number: thousands of comparisons must not parse dates again. */
type Paid = { t: FinTx; day: number };
type Chain = { rhythm: Rhythm; payments: Paid[] };

const EPOCH = '2000-01-01';
const first = (c: Chain) => c.payments[0] as Paid;
const last = (c: Chain) => c.payments.at(-1) as Paid;

const ratio = (a: FinTx, b: FinTx) => {
  const r = a.amount / b.amount;
  return r < 1 ? 1 / r : r;
};
const follows = (rhythm: Rhythm, older: Paid, newer: Paid, limit: number) => {
  const gap = newer.day - older.day;
  return gap >= rhythm.min && gap <= rhythm.max && ratio(older.t, newer.t) <= limit;
};

/** Walks back from `end` (pool: newest first), each time to the closest sum. Oldest first. */
function chainFrom(end: Paid, pool: readonly Paid[], rhythm: Rhythm, limit: number): Paid[] {
  const chain = [end];
  let from = pool.indexOf(end) + 1;
  for (;;) {
    const newer = chain[0] as Paid;
    let best = -1;
    for (let i = from; i < pool.length; i++) {
      const p = pool[i] as Paid;
      if (newer.day - p.day > rhythm.max) break;
      if (!follows(rhythm, p, newer, limit)) continue;
      if (best < 0 || ratio(p.t, newer.t) < ratio((pool[best] as Paid).t, newer.t)) best = i;
    }
    if (best < 0) return chain;
    chain.unshift(pool[best] as Paid);
    from = best + 1;
  }
}

function findChains(group: FinTx[]): Chain[] {
  const found: Chain[] = [];
  const all = group
    .map((t) => ({ t, day: daysBetween(EPOCH, t.date) }))
    .sort((x, y) => y.day - x.day); // newest first
  const taken = new Set<Paid>();
  const regular = group.some((t) => REGULAR.has(t.category ?? ''));

  /** true when there is little else at this recipient between the first and last payment */
  function sparse(payments: Paid[]): boolean {
    const [from, to] = [(payments[0] as Paid).day, (payments.at(-1) as Paid).day];
    const inSpan = all.filter((p) => p.day >= from && p.day <= to).length;
    return inSpan <= payments.length * MAX_DENSITY;
  }

  function search(limit: number, minLength: number, checkDensity: boolean) {
    for (const rhythm of RHYTHMS) {
      let pool = all.filter((p) => !taken.has(p));
      for (const end of pool) {
        if (taken.has(end)) continue;
        const payments = chainFrom(end, pool, rhythm, limit);
        if (payments.length < minLength) continue;
        if (checkDensity && !sparse(payments)) continue;
        found.push({ rhythm, payments });
        for (const p of payments) taken.add(p);
        pool = pool.filter((p) => !taken.has(p));
      }
    }
  }
  search(STRICT, 3, !regular);
  if (regular) search(LOOSE, 2, true);

  // a new price: the first payments at it are too few for a chain of their own
  for (const chain of found) {
    for (;;) {
      const end = last(chain);
      let next: Paid | undefined;
      for (const p of all) {
        if (taken.has(p) || !follows(chain.rhythm, end, p, LOOSE)) continue;
        if (!next || ratio(end.t, p.t) < ratio(end.t, next.t)) next = p;
      }
      if (!next || !sparse([...chain.payments, next])) break;
      chain.payments.push(next);
      taken.add(next);
    }
  }

  // a new price may also split one subscription in two chains: join them again
  found.sort((x, y) => first(x).day - first(y).day);
  for (let i = 0; i < found.length; i++) {
    const older = found[i] as Chain;
    const j = found.findIndex(
      (c, k) =>
        k > i && c.rhythm === older.rhythm && follows(older.rhythm, last(older), first(c), LOOSE),
    );
    if (j < 0) continue;
    older.payments.push(...(found[j] as Chain).payments);
    found.splice(j, 1);
    i--; // the joined one may continue further
  }
  return found;
}

/**
 * Regular payments in all saved operations: active ones and those that stopped lately.
 * Only operations with a recipient can be recognised.
 */
export function findRecurring(txs: readonly FinTx[], today: string): Recurring[] {
  const groups = new Map<string, FinTx[]>();
  const accountEnd = new Map<string, string>();
  let newest = '';
  for (const t of txs) {
    if (t.date > (accountEnd.get(t.account) ?? '')) accountEnd.set(t.account, t.date);
    // a purchase written by hand today does not make the statements any newer
    if (t.date > newest && t.account !== MANUAL_ACCOUNT) newest = t.date;
    if ((t.kind !== 'expense' && t.kind !== 'fee') || !t.counterparty || !(t.amount < 0)) continue;
    const key = `${recipientKey(t.counterparty)}|${t.currency}`;
    const group = groups.get(key);
    if (group) group.push(t);
    else groups.set(key, [t]);
  }
  const out: Recurring[] = [];
  for (const [groupKey, group] of groups) {
    if (group.length < 2) continue;
    for (const { rhythm, payments: paid } of findChains(group)) {
      const payments = paid.map((p) => p.t);
      const first = payments[0] as FinTx;
      const last = payments.at(-1) as FinTx;
      const before = payments
        .slice(-1 - PRICE_LOOKBACK, -1)
        .findLast((t) => ratio(t, last) > PRICE_CHANGE);
      const due = addMonths(last.date, rhythm.months);
      const active =
        addDays(due, LATE_DAYS) >= (accountEnd.get(last.account) ?? '') &&
        addDays(due, VERY_LATE_DAYS) >= newest;
      if (!active && daysBetween(due, newest) > STOPPED_SHOWN_DAYS) continue;
      let next = due;
      for (let n = 2; next < today; n++) next = addMonths(last.date, rhythm.months * n);
      out.push({
        key: `${groupKey}|${first.date}|${first.amount}`,
        name: last.counterparty as string,
        ...(last.category ? { category: last.category } : {}),
        months: rhythm.months,
        payments,
        last,
        next,
        ...(before ? { previousAmount: before.amount } : {}),
        active,
      });
    }
  }
  return out;
}
