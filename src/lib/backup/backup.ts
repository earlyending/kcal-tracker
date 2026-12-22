// Full JSON backup (export / validated import that replaces data) and CSV export of the diary.
import { z } from 'zod';
import type { TrackerDB } from '../db/db';
import type {
  ActivityRecord,
  Food,
  LogEntry,
  MealSet,
  ProfileRecord,
  Recipe,
  SettingRecord,
  WaterEntry,
  WeightEntry,
} from '../db/types';
import {
  FIN_ACCOUNT_KINDS,
  FIN_KINDS,
  type FinAccount,
  type FinAccountKind,
  type FinBalance,
  type FinImport,
  type FinKind,
  type FinRate,
  type FinTx,
} from '../finance/types';
import { MEALS } from '../db/diaryRepo';
import { parseLocalDate } from '../date';
import { formatNum } from '../format';
import { scaleNutrients } from '../nutrition/entries';

export const BACKUP_APP = 'kcal-tracker';
/**
 * 2: adds data.sets («Наборы»); 3: adds data.water (phase 7); 4: adds data.activity (phase 8);
 * 5: adds data.finAccounts, finTx, finBalances, finRates, finImports («Деньги», phase 9).
 * Older files are still accepted: tables they do not have stay as they are on the phone.
 */
export const BACKUP_FORMAT = 5;
export const LAST_BACKUP_KEY = 'lastBackupAt';

// a date that exists in the calendar: «2026-13-45» would break the statistics screen
const date = z.string().refine((v) => parseLocalDate(v) !== undefined, 'не дата');
const num = z.number().finite();
const nonNeg = num.nonnegative();
const key = z.string().min(1);

const nutrients = z.looseObject({
  kcal: nonNeg.optional(),
  protein: nonNeg.optional(),
  fat: nonNeg.optional(),
  carbs: nonNeg.optional(),
  fiber: nonNeg.optional(),
  sugar: nonNeg.optional(),
  satFat: nonNeg.optional(),
  salt: nonNeg.optional(),
  alcohol: nonNeg.optional(),
  micro: z.record(z.string(), num).optional(),
});

const snapshot = z.looseObject({ name: z.string(), per100g: nutrients });

/**
 * One row of every table. looseObject keeps fields added in later versions instead of silently
 * dropping them. Whatever a screen needs to open must be checked here.
 */
const ROWS = {
  profile: z.looseObject({
    id: z.literal('me'),
    sex: z.enum(['male', 'female']),
    birthDate: date,
    heightCm: num.positive(),
    activity: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']),
    goal: z.enum(['lose', 'maintain', 'gain']),
    rateKgPerWeek: nonNeg,
    updatedAt: num,
  }),
  settings: z.looseObject({ key: z.string(), value: z.unknown() }),
  weights: z.looseObject({ date, kg: num.positive() }),
  foods: z.looseObject({
    id: key,
    source: z.enum(['local', 'off', 'usda', 'custom', 'recipe']),
    name: z.string(),
    per100g: nutrients,
    servings: z.array(z.looseObject({ label: z.string(), grams: num.positive() })),
    updatedAt: num,
  }),
  recipes: z.looseObject({
    id: key,
    name: z.string(),
    foodId: key,
    ingredients: z.array(
      z.looseObject({ foodId: z.string(), name: z.string(), per100g: nutrients, grams: nonNeg }),
    ),
    updatedAt: num,
  }),
  log: z.looseObject({
    id: key,
    date,
    meal: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
    snapshot,
    grams: nonNeg,
    createdAt: num,
  }),
  sets: z.looseObject({
    id: key,
    name: z.string(),
    items: z.array(z.looseObject({ snapshot, grams: num.positive() })),
    updatedAt: num,
  }),
  water: z.looseObject({ id: key, date, ml: num.positive(), createdAt: num }),
  activity: z.looseObject({ date, activeKcal: nonNeg, updatedAt: num }),
  finAccounts: z.looseObject({
    id: key,
    name: z.string(),
    kind: z.enum(FIN_ACCOUNT_KINDS as [FinAccountKind, ...FinAccountKind[]]).catch('other'),
    currency: z.string(),
  }),
  finTx: z.looseObject({
    id: key,
    account: key,
    date,
    amount: num,
    currency: key,
    kind: z.enum(FIN_KINDS as [FinKind, ...FinKind[]]),
  }),
  finBalances: z.looseObject({ id: key, account: key, asset: key, amount: num, date }),
  finRates: z.looseObject({
    id: key,
    currency: key,
    date,
    usd: num.positive(),
    source: z.enum(['package', 'online']).catch('package'),
  }),
  finImports: z.looseObject({ id: key, importedAt: num }),
} satisfies Record<BackupTable, z.ZodType>;

const TABLES = Object.keys(ROWS) as BackupTable[];

/** Tables that every copy has since format 1; the rest came later and may be absent in old files. */
const SINCE_FORMAT_1: ReadonlySet<BackupTable> = new Set([
  'profile',
  'settings',
  'weights',
  'foods',
  'recipes',
  'log',
] as const);

/** Primary key of a row (the Dexie schema in db.ts) */
const rowKey = (table: BackupTable, row: Record<string, unknown>) =>
  String(
    row[table === 'settings' ? 'key' : table === 'weights' || table === 'activity' ? 'date' : 'id'],
  );

const headSchema = z.object({
  app: z.literal(BACKUP_APP),
  format: z.number().int().min(1).max(BACKUP_FORMAT),
  exportedAt: z.string(),
  appVersion: z.string().optional(),
  data: z.record(z.string(), z.unknown()),
});

export type Backup = {
  app: typeof BACKUP_APP;
  format: number;
  exportedAt: string;
  appVersion?: string;
  data: {
    profile: ProfileRecord[];
    settings: SettingRecord[];
    weights: WeightEntry[];
    foods: Food[];
    recipes: Recipe[];
    log: LogEntry[];
    sets: MealSet[];
    water: WaterEntry[];
    activity: ActivityRecord[];
    finAccounts: FinAccount[];
    finTx: FinTx[];
    finBalances: FinBalance[];
    finRates: FinRate[];
    finImports: FinImport[];
  };
  /**
   * Tables the file knows nothing about (it was saved before they existed). Restoring leaves
   * them on the phone untouched: an old copy must not erase the money.
   */
  absent?: BackupTable[];
};

export type BackupTable = keyof Backup['data'];

export async function createBackup(
  db: TrackerDB,
  appVersion: string,
  now = new Date(),
): Promise<Backup> {
  return db.transaction(
    'r',
    [
      db.profile,
      db.settings,
      db.weights,
      db.foods,
      db.recipes,
      db.log,
      db.sets,
      db.water,
      db.activity,
      db.finAccounts,
      db.finTx,
      db.finBalances,
      db.finRates,
      db.finImports,
    ],
    async () => ({
      app: BACKUP_APP,
      format: BACKUP_FORMAT,
      exportedAt: now.toISOString(),
      appVersion,
      data: {
        profile: await db.profile.toArray(),
        settings: await db.settings.toArray(),
        weights: await db.weights.toArray(),
        foods: await db.foods.toArray(),
        recipes: await db.recipes.toArray(),
        log: await db.log.toArray(),
        sets: await db.sets.toArray(),
        water: await db.water.toArray(),
        activity: await db.activity.toArray(),
        finAccounts: await db.finAccounts.toArray(),
        finTx: await db.finTx.toArray(),
        finBalances: await db.finBalances.toArray(),
        finRates: await db.finRates.toArray(),
        // the undo copy of the last money import would double the file: it is not saved
        finImports: (await db.finImports.toArray()).map(({ undo: _undo, ...rest }) => rest),
      },
    }),
  );
}

export type ParseResult =
  | { ok: true; backup: Backup; /** Damaged or repeated rows left out */ skipped: number }
  | { ok: false; error: string };

/** A file with more damaged rows than this share is refused as a whole. */
const MAX_SKIPPED_SHARE = 0.1;

/**
 * Checks a file's text. Never throws: a bad file gives a readable Russian error.
 * A few damaged rows are left out (and counted), so one bad entry does not cost the whole copy.
 */
export function parseBackup(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Это не файл копии: не удалось прочитать JSON.' };
  }
  if (typeof json !== 'object' || json === null || (json as { app?: unknown }).app !== BACKUP_APP) {
    return { ok: false, error: 'Это не файл копии Tracker.' };
  }
  const format = (json as { format?: unknown }).format;
  if (typeof format === 'number' && format > BACKUP_FORMAT) {
    return {
      ok: false,
      error: 'Копия сделана более новой версией приложения. Сначала обновите приложение.',
    };
  }
  const damaged = (where: string): ParseResult => ({
    ok: false,
    error: `Файл копии повреждён (${where}).`,
  });
  const head = headSchema.safeParse(json);
  if (!head.success) return damaged(head.error.issues[0]?.path.join('.') || 'неверная структура');

  const data: Record<string, unknown[]> = {};
  const absent: BackupTable[] = [];
  let total = 0;
  let skipped = 0;
  let firstProblem = '';
  for (const table of TABLES) {
    const raw = head.data.data[table];
    if (raw === undefined && !SINCE_FORMAT_1.has(table)) {
      absent.push(table);
      data[table] = [];
      continue;
    }
    if (!Array.isArray(raw)) return damaged(`data.${table}`);
    const rows = new Map<string, unknown>();
    raw.forEach((row: unknown, i) => {
      total++;
      const parsed = ROWS[table].safeParse(row);
      if (!parsed.success) {
        skipped++;
        firstProblem ||= ['data', table, i, ...(parsed.error.issues[0]?.path ?? [])].join('.');
        return;
      }
      const id = rowKey(table, parsed.data as Record<string, unknown>);
      if (rows.has(id)) skipped++; // the later one wins, as when saving in the app
      rows.set(id, parsed.data);
    });
    data[table] = [...rows.values()];
  }
  if (data.profile?.length === 0 && (head.data.data.profile as unknown[]).length > 0) {
    return damaged(firstProblem);
  }
  if (skipped > total * MAX_SKIPPED_SHARE) return damaged(firstProblem || 'записи повторяются');
  return {
    ok: true,
    skipped,
    backup: {
      ...head.data,
      data,
      ...(absent.length > 0 ? { absent } : {}),
    } as unknown as Backup,
  };
}

/** What a copy or the phone holds, for «в копии / на телефоне» before restoring. */
export type DataCounts = {
  entries: number;
  weights: number;
  foods: number;
  recipes: number;
  sets: number;
  water: number;
  activity: number;
  finTx: number;
  finAccounts: number;
};

const isOwnFood = (f: Food) => f.source !== 'local' && f.source !== 'recipe';

export function backupCounts({ data }: Backup): DataCounts {
  return {
    entries: data.log.length,
    weights: data.weights.length,
    foods: data.foods.filter(isOwnFood).length,
    recipes: data.recipes.filter((r) => !r.builtIn).length,
    sets: data.sets.length,
    water: data.water.length,
    activity: data.activity.length,
    finTx: data.finTx.length,
    finAccounts: data.finAccounts.length,
  };
}

export async function phoneCounts(db: TrackerDB): Promise<DataCounts> {
  return {
    entries: await db.log.count(),
    weights: await db.weights.count(),
    foods: await db.foods.filter(isOwnFood).count(),
    recipes: await db.recipes.filter((r) => !r.builtIn).count(),
    sets: await db.sets.count(),
    water: await db.water.count(),
    activity: await db.activity.count(),
    finTx: await db.finTx.count(),
    finAccounts: await db.finAccounts.count(),
  };
}

/**
 * Replaces the data with the backup in one transaction (all or nothing).
 * Tables in `b.absent` stay as they are on the phone.
 */
export async function restoreBackup(db: TrackerDB, b: Backup): Promise<void> {
  const tables = TABLES.filter((t) => !b.absent?.includes(t));
  await db.transaction(
    'rw',
    tables.map((t) => db.table(t)),
    async () => {
      for (const t of tables) {
        await db.table(t).clear();
        await db.table(t).bulkAdd(b.data[t]);
      }
    },
  );
}

export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `tracker-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

// ---- CSV ----

const CSV_COLUMNS = [
  'Дата',
  'Приём пищи',
  'Продукт',
  'Количество',
  'Граммы',
  'Ккал',
  'Белки, г',
  'Жиры, г',
  'Углеводы, г',
  'Клетчатка, г',
  'Сахар, г',
  'Соль, г',
];

function csvCell(value: string): string {
  return /[;"\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/**
 * Diary as CSV for Numbers / Excel with Russian settings: «;» separator, decimal comma, UTF-8 BOM.
 * Unknown values are empty cells (never 0).
 */
export function diaryCsv(entries: LogEntry[]): string {
  const mealOrder = (m: string) => MEALS.findIndex((x) => x.value === m);
  const sorted = [...entries].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      mealOrder(a.meal) - mealOrder(b.meal) ||
      a.createdAt - b.createdAt,
  );
  const f = (v: number | undefined, digits: number) =>
    v === undefined ? '' : formatNum(v, digits);
  const rows = sorted.map((e) => {
    const n = scaleNutrients(e.snapshot.per100g, e.grams);
    return [
      e.date,
      MEALS.find((m) => m.value === e.meal)?.title ?? e.meal,
      e.snapshot.name,
      e.quick ? 'быстрая запись' : (e.amountLabel ?? ''),
      e.quick ? '' : formatNum(e.grams, 1),
      f(n.kcal, 0),
      f(n.protein, 1),
      f(n.fat, 1),
      f(n.carbs, 1),
      f(n.fiber, 1),
      f(n.sugar, 1),
      f(n.salt, 2),
    ]
      .map(csvCell)
      .join(';');
  });
  return `\uFEFF${[CSV_COLUMNS.join(';'), ...rows].join('\r\n')}\r\n`;
}
