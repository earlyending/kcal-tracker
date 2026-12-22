// «Пакет для трекера»: the JSON that Claude makes from bank statements and wallet exports.
// Format: docs/FINANCE_MATH.md §1. Lenient on purpose (numbers as text, decimal commas, nulls,
// ```json fences around the text), strict on meaning (an unknown operation type is an error).
import { z } from 'zod';
import { addDays, formatShortDate, localDateString, parseLocalDate } from '../date';
import { readNumberText } from '../numberText';
import { ACCOUNT_KIND_LABEL, KIND_LABEL } from './money';
import {
  FIN_ACCOUNT_KINDS,
  type FinAccount,
  type FinAccountKind,
  type FinBalance,
  type FinKind,
  type FinRate,
  type FinTx,
} from './types';

export const PACKAGE_APP = 'tracker-finance';
export const PACKAGE_FORMAT = 1;

export type PackageAccount = Omit<FinAccount, 'updatedAt'>;
export type PackageTx = Omit<FinTx, 'id' | 'importId'>;
export type PackageBalance = Omit<FinBalance, 'id' | 'importId'>;
export type PackageRate = Omit<FinRate, 'id' | 'source'>;
/**
 * The package is the full truth for this account between these dates (both included).
 * An account may have several periods; what lies between them is not touched.
 */
export type PackagePeriod = { account: string; from: string; to: string };

export type FinancePackage = {
  createdAt?: string;
  accounts: PackageAccount[];
  transactions: PackageTx[];
  periods: PackagePeriod[];
  balances: PackageBalance[];
  rates: PackageRate[];
  /** Things the app fixed on its own; shown before saving */
  warnings: string[];
};

export type PackageParseResult = { ok: true; pkg: FinancePackage } | { ok: false; error: string };

// ---------- lenient primitives ----------

/** «1 234,56», «1.234,56», «−500», 12 → number; anything else, also the unclear «1,250» → undefined. */
export function parseLooseNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;
  const r = readNumberText(value);
  return r.ok ? r.value : undefined;
}

const numberLike = z.union([z.number(), z.string()]).transform((v, ctx) => {
  if (typeof v === 'number') return v;
  const r = readNumberText(v);
  if (!r.ok) {
    ctx.addIssue({
      code: 'custom',
      message:
        r.reason === 'ambiguous'
          ? `«${v}» можно прочитать двумя способами (тысячи или дробь). Попросите Claude писать числа без кавычек, с точкой`
          : `«${v}» — не число`,
    });
    return z.NEVER;
  }
  return r.value;
});

const optionalNumber = numberLike.nullish().transform((v) => v ?? undefined);

const optionalText = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => {
    if (v === null || v === undefined) return undefined;
    const s = String(v).trim();
    return s === '' ? undefined : s;
  });

const SYMBOLS: Record<string, string> = {
  '₽': 'RUB',
  RUR: 'RUB',
  $: 'USD',
  '฿': 'THB',
  '€': 'EUR',
};

/** «rub», «₽», « usdt » → RUB, RUB, USDT. undefined when it does not look like a ticker. */
export function normalizeCurrency(value: string): string | undefined {
  const s = value.trim();
  const mapped = SYMBOLS[s] ?? SYMBOLS[s.toUpperCase()] ?? s.toUpperCase();
  return /^[A-Z0-9.]{2,12}$/.test(mapped) ? mapped : undefined;
}

const currency = z.string().transform((v, ctx) => {
  const c = normalizeCurrency(v);
  if (!c) {
    ctx.addIssue({ code: 'custom', message: `«${v}» — не код валюты (нужно RUB, USD, BTC…)` });
    return z.NEVER;
  }
  return c;
});

const TIME = String.raw`(\d{1,2}):(\d{2})(?::\d{2}(?:[.,]\d+)?)?`;
const ISO_DATE = new RegExp(
  String.raw`^(\d{4})-(\d{2})-(\d{2})(?:[T ]${TIME}\s*(Z|UTC|GMT|[+-]\d{2}:?\d{2})?)?$`,
  'i',
);
const RU_DATE = new RegExp(
  String.raw`^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ ,]+${TIME}\s*(Z|UTC|GMT)?)?$`,
  'i',
);

export type DateTime = {
  date: string;
  time?: string;
  /** Written in UTC («…Z»): the calendar day may be another one on the phone */
  utc?: true;
};

/** 'YYYY-MM-DD', 'YYYY-MM-DDTHH:mm…', 'YYYY-MM-DD HH:mm', 'DD.MM.YYYY [HH:mm]' as written. */
export function parseDateTime(value: string): DateTime | undefined {
  const s = value.trim();
  const iso = ISO_DATE.exec(s);
  const m = iso ?? RU_DATE.exec(s);
  if (!m) return undefined;
  const [y, mo, d] = iso ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const date = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (!parseLocalDate(date)) return undefined;
  if (!m[4] || !m[5]) return { date };
  if (Number(m[4]) > 23 || Number(m[5]) > 59) return undefined;
  const time = `${m[4].padStart(2, '0')}:${m[5]}`;
  const utc = m[6] !== undefined && /^(z|utc|gmt|[+-]00:?00)$/i.test(m[6]);
  return utc ? { date, time, utc } : { date, time };
}

/**
 * The moment of an operation on the phone's calendar: 22:30 UTC on 30 November is 1 December in
 * Moscow. Midnight UTC is how programs write a date without time, so it stays the same day.
 */
export function localMoment({ date, time, utc }: DateTime): { date: string; time?: string } {
  if (time === undefined || (utc && time === '00:00')) return { date };
  if (!utc) return { date, time };
  const at = new Date(`${date}T${time}:00Z`);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: localDateString(at), time: `${pad(at.getHours())}:${pad(at.getMinutes())}` };
}

const dateTime = z.string().transform((v, ctx) => {
  const p = parseDateTime(v);
  if (!p) {
    ctx.addIssue({ code: 'custom', message: `«${v}» — не дата (нужно ГГГГ-ММ-ДД)` });
    return z.NEVER;
  }
  return p;
});

const KIND_SYNONYMS: Record<string, FinKind> = {
  expense: 'expense',
  spending: 'expense',
  spend: 'expense',
  purchase: 'expense',
  payment: 'expense',
  трата: 'expense',
  расход: 'expense',
  income: 'income',
  доход: 'income',
  приход: 'income',
  transfer: 'transfer',
  own_transfer: 'transfer',
  internal: 'transfer',
  'свой перевод': 'transfer',
  exchange: 'exchange',
  swap: 'exchange',
  trade: 'exchange',
  conversion: 'exchange',
  обмен: 'exchange',
  fee: 'fee',
  gas: 'fee',
  commission: 'fee',
  комиссия: 'fee',
  газ: 'fee',
  refund: 'refund',
  возврат: 'refund',
  ignore: 'ignore',
  spam: 'ignore',
  спам: 'ignore',
};

const kind = z.string().transform((v, ctx) => {
  const k = KIND_SYNONYMS[v.trim().toLowerCase()];
  if (!k) {
    ctx.addIssue({
      code: 'custom',
      message: `тип «${v}» неизвестен (нужно expense, income, transfer, exchange, fee, refund или ignore)`,
    });
    return z.NEVER;
  }
  return k;
});

/** undefined: not written or not a known kind (then the saved account keeps its own) */
const accountKind = z
  .string()
  .nullish()
  .transform((v): FinAccountKind | undefined => {
    const k = (v ?? '').trim().toLowerCase();
    return (FIN_ACCOUNT_KINDS as readonly string[]).includes(k) ? (k as FinAccountKind) : undefined;
  });

// ---------- schema ----------

const id = z.union([z.string(), z.number()]).transform((v) => String(v).trim());

const accountSchema = z.looseObject({
  id: id.pipe(z.string().min(1, 'пустой id счёта')),
  name: optionalText,
  kind: accountKind,
  currency: currency.nullish(),
  institution: optionalText,
});

const txSchema = z.looseObject({
  id: id.nullish(),
  account: id.pipe(z.string().min(1, 'не указан счёт')),
  date: dateTime,
  time: optionalText,
  amount: numberLike,
  currency: currency.nullish(),
  kind,
  category: optionalText,
  counterparty: optionalText,
  note: optionalText,
  usd: optionalNumber,
  rub: optionalNumber,
});

const periodSchema = z.looseObject({
  account: id.pipe(z.string().min(1, 'не указан счёт')),
  from: dateTime,
  to: dateTime,
});

const balanceSchema = z.looseObject({
  account: id.pipe(z.string().min(1, 'не указан счёт')),
  asset: currency.nullish(),
  amount: numberLike,
  date: dateTime,
  usd: optionalNumber,
  rub: optionalNumber,
});

const rateSchema = z.looseObject({
  currency,
  date: dateTime,
  usd: numberLike.pipe(z.number().positive('курс должен быть больше нуля')),
});

const packageSchema = z.looseObject({
  app: z.string().nullish(),
  format: z.number().nullish(),
  createdAt: optionalText,
  accounts: z.array(accountSchema).nullish(),
  transactions: z.array(txSchema).nullish(),
  periods: z.array(periodSchema).nullish(),
  balances: z.array(balanceSchema).nullish(),
  rates: z.array(rateSchema).nullish(),
});

// ---------- helpers ----------

const PATH_NAMES: Record<string, string> = {
  accounts: 'счёт',
  transactions: 'операция',
  periods: 'период',
  balances: 'остаток',
  rates: 'курс',
};

function describePath(path: PropertyKey[]): string {
  const [section, index, field] = path;
  const name = typeof section === 'string' ? PATH_NAMES[section] : undefined;
  if (name && typeof index === 'number') {
    return `${name} № ${index + 1}${field !== undefined ? `, поле «${String(field)}»` : ''}`;
  }
  return path.map(String).join('.') || 'структура';
}

/** The JSON object inside the text: the whole text, or from the first «{» to the last «}». */
function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^\uFEFF/, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start < 0 || end <= start) return undefined;
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return undefined;
    }
  }
}

/** The same sign as the amount: Claude sometimes writes the dollar value without the minus. */
function alignSign(value: number | undefined, amount: number): number | undefined {
  if (value === undefined || amount === 0 || value === 0) return value;
  return Math.sign(value) === Math.sign(amount) ? value : -value;
}

/**
 * Prices of currencies weaker than the dollar must be below 1 $. «1 $ = 82 ₽» written as
 * {currency: RUB, usd: 82} is turned around (FINANCE_MATH §3).
 */
const WEAK_FIAT = new Set(
  (
    'RUB THB KZT UAH BYN JPY CNY INR VND IDR KRW TRY AMD UZS KGS GEL AED MYR PHP TWD HKD LKR RSD ' +
    'EGP LAK KHR MMK CZK HUF PLN SEK NOK DKK ILS ZAR MXN BRL'
  ).split(' '),
);
/** Currencies close to the dollar: «EUR 95» is certainly roubles, not dollars. */
const STRONG_FIAT = new Set(['EUR', 'GBP', 'CHF', 'AUD', 'CAD', 'SGD', 'NZD']);

/** Roubles per dollar that look possible; outside of it `usd` or `rub` of an operation is a mistake. */
const RUB_PER_USD = { min: 25, max: 300 };

/** Earlier than any operation of a phone-era account: a wrong year. */
const OLDEST_DATE = '2000-01-01';

/** «№ 3, № 8 и ещё 12» — which operations a warning is about */
function listNumbers(items: string[], shown = 5): string {
  const rest = items.length - shown;
  return items.slice(0, shown).join(', ') + (rest > 0 ? ` и ещё ${rest}` : '');
}

/** The sign that an operation of this kind must have; transfers and exchanges go both ways. */
const KIND_SIGN: Partial<Record<FinKind, -1 | 1>> = { expense: -1, fee: -1, income: 1, refund: 1 };

/** Zero dollars for a real sum means «not known», never «free». */
const knownValue = (value: number | undefined, amount: number) =>
  value === 0 && amount !== 0 ? undefined : alignSign(value, amount);

type ParseOptions = {
  /** Accounts already saved on the phone: what the package leaves out is taken from them */
  known?: readonly FinAccount[];
  today?: string;
};

// ---------- periods ----------

/** Overlapping and adjacent periods become one; a gap between two stays a gap. */
function mergePeriods(list: PackagePeriod[]): PackagePeriod[] {
  const out: PackagePeriod[] = [];
  for (const p of [...list].sort((a, b) => (a.from < b.from ? -1 : 1))) {
    const last = out.at(-1);
    if (last && p.from <= addDays(last.to, 1)) {
      if (p.to > last.to) last.to = p.to;
    } else out.push({ ...p });
  }
  return out;
}

/** true when the package is the full truth for this operation's account and day */
export function coveredBy(
  periods: readonly PackagePeriod[],
  t: { account: string; date: string },
): boolean {
  return periods.some((p) => p.account === t.account && t.date >= p.from && t.date <= p.to);
}

// ---------- parse ----------

export function parsePackage(
  text: string,
  { known = [], today = localDateString() }: ParseOptions = {},
): PackageParseResult {
  if (!text.trim()) return { ok: false, error: 'Пусто: нет текста пакета.' };
  const json = extractJson(text);
  if (typeof json !== 'object' || json === null || Array.isArray(json)) {
    return {
      ok: false,
      error: 'Не получилось прочитать пакет: это не JSON. Попросите Claude прислать пакет ещё раз.',
    };
  }
  const app = (json as { app?: unknown }).app;
  if (app === 'kcal-tracker') {
    return {
      ok: false,
      error:
        'Это резервная копия приложения, а не пакет с деньгами. Её восстанавливают в «Профиль → Данные и резервная копия».',
    };
  }
  if (typeof app === 'string' && app !== PACKAGE_APP) {
    return { ok: false, error: `Это не пакет для трекера (app: «${app}»).` };
  }
  const format = (json as { format?: unknown }).format;
  if (typeof format === 'number' && format > PACKAGE_FORMAT) {
    return {
      ok: false,
      error: 'Пакет сделан для более новой версии приложения. Сначала обновите приложение.',
    };
  }

  const parsed = packageSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: `Ошибка в пакете: ${issue ? `${describePath(issue.path)} — ${issue.message}` : 'неверная структура'}.`,
    };
  }
  const raw = parsed.data;
  const warnings: string[] = [];

  const fail = (message: string): PackageParseResult => ({
    ok: false,
    error: `Ошибка в пакете: ${message}.`,
  });

  // accounts: what the package does not say is taken from the saved account (later duplicates win)
  type DraftAccount = Omit<PackageAccount, 'currency'> & { currency?: string };
  const saved = new Map(known.map((a) => [a.id, a]));
  const drafts = new Map<string, DraftAccount>();
  const undescribed: string[] = [];
  for (const a of raw.accounts ?? []) {
    const old = drafts.get(a.id) ?? saved.get(a.id);
    const institution = a.institution ?? old?.institution;
    const next: DraftAccount = {
      id: a.id,
      name: a.name ?? old?.name ?? a.id,
      kind: a.kind ?? old?.kind ?? 'other',
      ...((a.currency ?? old?.currency) ? { currency: a.currency ?? old?.currency } : {}),
      ...(institution ? { institution } : {}),
    };
    drafts.set(a.id, next);
    const before = saved.get(a.id);
    if (before && next.currency !== before.currency) {
      warnings.push(
        `У счёта «${next.name}» меняется валюта: ${before.currency} → ${next.currency}. Проверьте, что это верно.`,
      );
    }
    if (before && next.kind !== before.kind) {
      warnings.push(
        `У счёта «${next.name}» меняется тип: ${ACCOUNT_KIND_LABEL[before.kind]} → ${ACCOUNT_KIND_LABEL[next.kind]}.`,
      );
    }
  }
  /** Adds an account that is only mentioned; the first currency seen becomes its own. */
  const accountFor = (accountId: string, currencySeen: string | undefined): DraftAccount => {
    let account = drafts.get(accountId);
    if (!account) {
      const old = saved.get(accountId);
      undescribed.push(old?.name ?? accountId);
      account = old
        ? {
            id: old.id,
            name: old.name,
            kind: old.kind,
            currency: old.currency,
            ...(old.institution ? { institution: old.institution } : {}),
          }
        : { id: accountId, name: accountId, kind: 'other' };
      drafts.set(accountId, account);
    }
    if (!account.currency && currencySeen) account.currency = currencySeen;
    return account;
  };
  const badDate = (date: string) =>
    date < OLDEST_DATE || date > addDays(today, 1)
      ? `дата ${formatShortDate(date, today)} не похожа на настоящую, проверьте год`
      : undefined;

  const transactions: PackageTx[] = [];
  const signFixed: string[] = [];
  const oddRate: string[] = [];
  const refs = new Map<string, number>();
  for (const [i, t] of (raw.transactions ?? []).entries()) {
    const account = accountFor(t.account, t.currency ?? undefined);
    const currency = t.currency ?? account.currency;
    const moment = localMoment(t.date);
    const where = `операция № ${i + 1}`;
    if (!currency) return fail(`${where} — не указана валюта, а счёт «${t.account}» не описан`);
    const wrongDate = badDate(moment.date);
    if (wrongDate) return fail(`${where} — ${wrongDate}`);

    // the kind is Claude's decision, the sign is mechanical: a purchase is always money that left
    const sign = KIND_SIGN[t.kind];
    const amount = sign !== undefined && Math.sign(t.amount) === -sign ? -t.amount : t.amount;
    if (amount !== t.amount) {
      signFixed.push(
        `№ ${i + 1} (${KIND_LABEL[t.kind].toLowerCase()} ${formatShortDate(moment.date, today)}, ${t.amount} → ${amount} ${currency})`,
      );
    }
    const timeOk = t.time && /^([01]?\d|2[0-3]):[0-5]\d/.test(t.time) ? t.time : undefined;
    const time = moment.time ?? timeOk?.replace(/^(\d{1,2}):(\d{2}).*$/, '$1:$2').padStart(5, '0');
    const tx: PackageTx = { account: t.account, date: moment.date, amount, currency, kind: t.kind };
    if (time) tx.time = time;
    if (t.category) tx.category = t.category;
    if (t.counterparty) tx.counterparty = t.counterparty;
    if (t.note) tx.note = t.note;
    const usd = knownValue(t.usd, amount);
    const rub = knownValue(t.rub, amount);
    if (usd !== undefined) tx.usd = usd;
    if (rub !== undefined) tx.rub = rub;
    if (usd !== undefined && rub !== undefined && Math.abs(usd) >= 0.5) {
      const rate = rub / usd;
      if (rate < RUB_PER_USD.min || rate > RUB_PER_USD.max) oddRate.push(`№ ${i + 1}`);
    }
    if (t.id) {
      tx.ref = t.id;
      refs.set(t.id, (refs.get(t.id) ?? 0) + 1);
    }
    transactions.push(tx);
  }
  if (signFixed.length > 0) {
    warnings.push(
      `Знак суммы не подходил к типу и исправлен (трата и комиссия — минус, доход и возврат — плюс): ${listNumbers(signFixed)}.`,
    );
  }
  if (oddRate.length > 0) {
    warnings.push(
      `Стоимость в рублях и долларах не сходится по курсу: операции ${listNumbers(oddRate)}. Попросите Claude проверить usd и rub.`,
    );
  }
  const repeated = [...refs].filter(([, n]) => n > 1).map(([ref]) => `«${ref}»`);
  if (repeated.length > 0) {
    warnings.push(
      `Один id у нескольких операций: ${listNumbers(repeated)}. Проверьте, нет ли дублей.`,
    );
  }

  const balances = new Map<string, PackageBalance>();
  for (const [i, b] of (raw.balances ?? []).entries()) {
    const account = accountFor(b.account, b.asset ?? undefined);
    const asset = b.asset ?? account.currency;
    const where = `остаток № ${i + 1}`;
    if (!asset) return fail(`${where} — не указана монета или валюта`);
    const date = b.date.date;
    const wrongDate = badDate(date);
    if (wrongDate) return fail(`${where} — ${wrongDate}`);
    const next: PackageBalance = { account: b.account, asset, amount: b.amount, date };
    const usd = knownValue(b.usd, b.amount);
    const rub = knownValue(b.rub, b.amount);
    if (usd !== undefined) next.usd = usd;
    if (rub !== undefined) next.rub = rub;
    const key = `${b.account}|${asset}|${date}`;
    const same = balances.get(key);
    if (same && same.amount !== next.amount) {
      // the same coin in two networks of one wallet: one balance is their sum
      const sum: PackageBalance = { ...next, amount: same.amount + next.amount };
      delete sum.usd;
      delete sum.rub;
      if (same.usd !== undefined && next.usd !== undefined) sum.usd = same.usd + next.usd;
      if (same.rub !== undefined && next.rub !== undefined) sum.rub = same.rub + next.rub;
      balances.set(key, sum);
      warnings.push(
        `Остаток ${asset} на счёте «${account.name}» записан несколько раз — сложены в ${String(sum.amount)}.`,
      );
    } else balances.set(key, next);
  }

  const rates: PackageRate[] = [];
  for (const r of raw.rates ?? []) {
    let usd = r.usd;
    if (r.currency === 'USD') continue; // 1 $ = 1 $
    if (STRONG_FIAT.has(r.currency) && (usd > 3 || usd < 0.3)) {
      warnings.push(
        `Курс ${r.currency} на ${r.date.date} (${String(r.usd)}) не похож на цену в долларах — пропущен.`,
      );
      continue;
    }
    if (WEAK_FIAT.has(r.currency) && usd > 1) {
      usd = 1 / usd;
      warnings.push(
        `Курс ${r.currency} на ${r.date.date} был записан наоборот (${String(r.usd)} за 1 $) — исправлено.`,
      );
    }
    rates.push({ currency: r.currency, date: r.date.date, usd });
  }

  // periods: the given ones; an account without them gets the span of its operations
  const given = new Map<string, PackagePeriod[]>();
  for (const p of raw.periods ?? []) {
    const account = accountFor(p.account, undefined);
    const [from, to] = [p.from.date, p.to.date];
    if (from > to) {
      return fail(`период счёта «${account.name}» начинается позже, чем заканчивается`);
    }
    given.set(p.account, [...(given.get(p.account) ?? []), { account: p.account, from, to }]);
  }
  const periods: PackagePeriod[] = [];
  for (const account of drafts.values()) {
    const own = transactions.filter((t) => t.account === account.id);
    const list = given.get(account.id);
    if (list) {
      const merged = mergePeriods(list);
      periods.push(...merged);
      const outside = own.filter((t) => !coveredBy(merged, t)).map((t) => t.date);
      if (outside.length > 0) {
        warnings.push(
          `У счёта «${account.name}» есть операции вне указанного периода (${listNumbers(outside.sort().map((d) => formatShortDate(d, today)))}). Они добавятся, старые операции рядом с ними останутся. Проверьте даты.`,
        );
      }
    } else if (own.length > 0) {
      const dates = own.map((t) => t.date).sort();
      periods.push({ account: account.id, from: dates[0] as string, to: dates.at(-1) as string });
    }
  }
  if (undescribed.length > 0) {
    warnings.push(
      `Не описаны в пакете: ${listNumbers(undescribed.map((name) => `«${name}»`))}. У знакомых счетов название, тип и валюта остались прежними, новые добавлены под своим id.`,
    );
  }

  if (transactions.length === 0 && balances.size === 0) {
    return { ok: false, error: 'В пакете нет ни операций, ни остатков.' };
  }

  return {
    ok: true,
    pkg: {
      ...(raw.createdAt ? { createdAt: raw.createdAt } : {}),
      accounts: [...drafts.values()].map((a) => ({ ...a, currency: a.currency ?? 'RUB' })),
      transactions,
      periods,
      balances: [...balances.values()],
      rates,
      warnings,
    },
  };
}
