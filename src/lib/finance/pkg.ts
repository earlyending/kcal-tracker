// «Пакет для трекера»: the JSON that Claude makes from bank statements and the Ledger export.
// Format: docs/FINANCE_MATH.md §1. Lenient on purpose (numbers as text, decimal commas, nulls,
// ```json fences around the text), strict on meaning (an unknown operation type is an error).
import { z } from 'zod';
import { daysBetween, parseLocalDate } from '../date';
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
/** The package is the full truth for this account between these dates (both included). */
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

/** «1 234,56», «-1,234.56», «−500», 12 → number; anything else → undefined. */
export function parseLooseNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;
  let s = value
    .trim()
    .replace(/[\s\u00a0\u202f]/g, '')
    .replace(/[−–]/g, '-');
  if (s === '') return undefined;
  if (s.includes('.') && s.includes(',')) s = s.replace(/,/g, '');
  else if ((s.match(/,/g) ?? []).length > 1) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

const numberLike = z.union([z.number(), z.string()]).transform((v, ctx) => {
  const n = parseLooseNumber(v);
  if (n === undefined) {
    ctx.addIssue({ code: 'custom', message: `«${String(v)}» — не число` });
    return z.NEVER;
  }
  return n;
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

/** 'YYYY-MM-DD', 'YYYY-MM-DDTHH:mm…', 'YYYY-MM-DD HH:mm', 'DD.MM.YYYY [HH:mm]' → local date + time. */
export function parseDateTime(value: string): { date: string; time?: string } | undefined {
  const s = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(s);
  const ru = iso ? undefined : /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ ,]+(\d{1,2}):(\d{2}))?/.exec(s);
  const m = iso ?? ru;
  if (!m) return undefined;
  const [y, mo, d] = iso ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const date = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (!parseLocalDate(date)) return undefined;
  const time = m[4] && m[5] ? `${m[4].padStart(2, '0')}:${m[5]}` : undefined;
  return time ? { date, time } : { date };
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

const accountKind = z
  .string()
  .nullish()
  .transform((v): FinAccountKind => {
    const k = (v ?? '').trim().toLowerCase();
    return (FIN_ACCOUNT_KINDS as readonly string[]).includes(k) ? (k as FinAccountKind) : 'other';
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
const WEAK_FIAT = new Set(['RUB', 'THB', 'KZT', 'UAH', 'BYN', 'JPY', 'CNY', 'INR', 'VND', 'IDR']);

// ---------- parse ----------

export function parsePackage(text: string): PackageParseResult {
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

  // accounts (later duplicates win)
  const accounts = new Map<string, PackageAccount>();
  for (const a of raw.accounts ?? []) {
    accounts.set(a.id, {
      id: a.id,
      name: a.name ?? a.id,
      kind: a.kind,
      currency: a.currency ?? 'RUB',
      ...(a.institution ? { institution: a.institution } : {}),
    });
  }
  const ensureAccount = (accountId: string, fallbackCurrency: string | undefined) => {
    if (accounts.has(accountId)) return;
    accounts.set(accountId, {
      id: accountId,
      name: accountId,
      kind: 'other',
      currency: fallbackCurrency ?? 'RUB',
    });
    warnings.push(`Счёт «${accountId}» не описан в пакете — добавлен с этим названием.`);
  };

  const transactions: PackageTx[] = [];
  for (const t of raw.transactions ?? []) {
    ensureAccount(t.account, t.currency ?? undefined);
    const acc = accounts.get(t.account);
    const timeOk = t.time && /^\d{1,2}:\d{2}/.test(t.time) ? t.time.slice(0, 5) : undefined;
    const time = t.date.time ?? (timeOk ? timeOk.padStart(5, '0') : undefined);
    const tx: PackageTx = {
      account: t.account,
      date: t.date.date,
      amount: t.amount,
      currency: t.currency ?? acc?.currency ?? 'RUB',
      kind: t.kind,
    };
    if (time) tx.time = time;
    if (t.category) tx.category = t.category;
    if (t.counterparty) tx.counterparty = t.counterparty;
    if (t.note) tx.note = t.note;
    const usd = alignSign(t.usd, t.amount);
    const rub = alignSign(t.rub, t.amount);
    if (usd !== undefined) tx.usd = usd;
    if (rub !== undefined) tx.rub = rub;
    if (t.id) tx.ref = t.id;
    transactions.push(tx);
  }

  const balances: PackageBalance[] = [];
  for (const b of raw.balances ?? []) {
    ensureAccount(b.account, b.asset ?? undefined);
    const b2: PackageBalance = {
      account: b.account,
      asset: b.asset ?? accounts.get(b.account)?.currency ?? 'RUB',
      amount: b.amount,
      date: b.date.date,
    };
    const usd = alignSign(b.usd, b.amount);
    const rub = alignSign(b.rub, b.amount);
    if (usd !== undefined) b2.usd = usd;
    if (rub !== undefined) b2.rub = rub;
    balances.push(b2);
  }

  const rates: PackageRate[] = [];
  for (const r of raw.rates ?? []) {
    let usd = r.usd;
    if (r.currency === 'USD') continue; // 1 $ = 1 $
    if (WEAK_FIAT.has(r.currency) && usd > 1) {
      usd = 1 / usd;
      warnings.push(
        `Курс ${r.currency} на ${r.date.date} был записан наоборот (${String(r.usd)} за 1 $) — исправлено.`,
      );
    }
    rates.push({ currency: r.currency, date: r.date.date, usd });
  }

  // periods: given ones (widened to cover their operations) + derived for the other accounts
  const span = new Map<string, { from: string; to: string }>();
  for (const t of transactions) {
    const s = span.get(t.account);
    if (!s) span.set(t.account, { from: t.date, to: t.date });
    else {
      if (t.date < s.from) s.from = t.date;
      if (t.date > s.to) s.to = t.date;
    }
  }
  const periods = new Map<string, PackagePeriod>();
  for (const p of raw.periods ?? []) {
    ensureAccount(p.account, undefined);
    if (daysBetween(p.from.date, p.to.date) < 0) {
      return {
        ok: false,
        error: `Ошибка в пакете: период счёта «${p.account}» начинается позже, чем заканчивается.`,
      };
    }
    const prev = periods.get(p.account);
    periods.set(p.account, {
      account: p.account,
      from: prev && prev.from < p.from.date ? prev.from : p.from.date,
      to: prev && prev.to > p.to.date ? prev.to : p.to.date,
    });
  }
  for (const [account, s] of span) {
    const p = periods.get(account);
    if (!p) {
      periods.set(account, { account, from: s.from, to: s.to });
    } else if (s.from < p.from || s.to > p.to) {
      p.from = s.from < p.from ? s.from : p.from;
      p.to = s.to > p.to ? s.to : p.to;
      warnings.push(
        `У счёта «${accounts.get(account)?.name ?? account}» есть операции вне указанного периода — период расширен.`,
      );
    }
  }

  if (transactions.length === 0 && balances.length === 0) {
    return { ok: false, error: 'В пакете нет ни операций, ни остатков.' };
  }

  return {
    ok: true,
    pkg: {
      ...(raw.createdAt ? { createdAt: raw.createdAt } : {}),
      accounts: [...accounts.values()],
      transactions,
      periods: [...periods.values()],
      balances,
      rates,
      warnings,
    },
  };
}
