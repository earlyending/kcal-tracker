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
import type { FinAccount, FinBalance, FinImport, FinRate, FinTx } from '../finance/types';
import { MEALS } from '../db/diaryRepo';
import { formatNum } from '../format';
import { scaleNutrients } from '../nutrition/entries';

export const BACKUP_APP = 'kcal-tracker';
/**
 * 2: adds data.sets («Наборы»); 3: adds data.water (phase 7); 4: adds data.activity (phase 8);
 * 5: adds data.finAccounts, finTx, finBalances, finRates, finImports («Деньги», phase 9).
 * Older files are still accepted: missing tables become empty.
 */
export const BACKUP_FORMAT = 5;
export const LAST_BACKUP_KEY = 'lastBackupAt';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const num = z.number().finite();
const nonNeg = num.nonnegative();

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

// looseObject keeps fields added in later versions instead of silently dropping them
const profileRecord = z.looseObject({
  id: z.literal('me'),
  sex: z.enum(['male', 'female']),
  birthDate: date,
  heightCm: num.positive(),
  activity: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']),
  goal: z.enum(['lose', 'maintain', 'gain']),
  rateKgPerWeek: nonNeg,
  updatedAt: num,
});

const food = z.looseObject({
  id: z.string().min(1),
  source: z.enum(['local', 'off', 'usda', 'custom', 'recipe']),
  name: z.string(),
  per100g: nutrients,
  servings: z.array(z.looseObject({ label: z.string(), grams: num.positive() })),
  updatedAt: num,
});

const logEntry = z.looseObject({
  id: z.string().min(1),
  date,
  meal: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  snapshot: z.looseObject({ name: z.string(), per100g: nutrients }),
  grams: nonNeg,
  createdAt: num,
});

const backupSchema = z.object({
  app: z.literal(BACKUP_APP),
  format: z.number().int().min(1).max(BACKUP_FORMAT),
  exportedAt: z.string(),
  appVersion: z.string().optional(),
  data: z.object({
    profile: z.array(profileRecord).max(1),
    settings: z.array(z.looseObject({ key: z.string(), value: z.unknown() })),
    weights: z.array(z.looseObject({ date, kg: num.positive() })),
    foods: z.array(food),
    recipes: z.array(z.looseObject({ id: z.string().min(1), name: z.string() })),
    log: z.array(logEntry),
    sets: z
      .array(
        z.looseObject({
          id: z.string().min(1),
          name: z.string(),
          items: z.array(
            z.looseObject({
              snapshot: z.looseObject({ name: z.string(), per100g: nutrients }),
              grams: num.positive(),
            }),
          ),
          updatedAt: num,
        }),
      )
      .default([]),
    water: z
      .array(z.looseObject({ id: z.string().min(1), date, ml: num.positive(), createdAt: num }))
      .default([]),
    activity: z.array(z.looseObject({ date, activeKcal: nonNeg, updatedAt: num })).default([]),
    finAccounts: z
      .array(z.looseObject({ id: z.string().min(1), name: z.string(), currency: z.string() }))
      .default([]),
    finTx: z
      .array(
        z.looseObject({
          id: z.string().min(1),
          account: z.string().min(1),
          date,
          amount: num,
          currency: z.string().min(1),
          kind: z.enum(['expense', 'income', 'transfer', 'exchange', 'fee', 'refund', 'ignore']),
        }),
      )
      .default([]),
    finBalances: z
      .array(
        z.looseObject({
          id: z.string().min(1),
          account: z.string().min(1),
          asset: z.string().min(1),
          amount: num,
          date,
        }),
      )
      .default([]),
    finRates: z
      .array(
        z.looseObject({
          id: z.string().min(1),
          currency: z.string().min(1),
          date,
          usd: num.positive(),
        }),
      )
      .default([]),
    finImports: z.array(z.looseObject({ id: z.string().min(1), importedAt: num })).default([]),
  }),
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
};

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

export type ParseResult = { ok: true; backup: Backup } | { ok: false; error: string };

/** Checks a file's text. Never throws: a bad file gives a readable Russian error. */
export function parseBackup(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Это не файл копии: не удалось прочитать JSON.' };
  }
  if (typeof json === 'object' && json !== null && (json as { app?: unknown }).app !== BACKUP_APP) {
    return { ok: false, error: 'Это не файл копии Tracker.' };
  }
  const format = (json as { format?: unknown }).format;
  if (typeof format === 'number' && format > BACKUP_FORMAT) {
    return {
      ok: false,
      error: 'Копия сделана более новой версией приложения. Сначала обновите приложение.',
    };
  }
  const result = backupSchema.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue ? issue.path.join('.') : '';
    return { ok: false, error: `Файл копии повреждён (${where || 'неверная структура'}).` };
  }
  return { ok: true, backup: result.data as unknown as Backup };
}

export function backupSummary(b: Backup) {
  const days = new Set(b.data.log.map((e) => e.date));
  return {
    entries: b.data.log.length,
    days: days.size,
    weights: b.data.weights.length,
    customFoods: b.data.foods.filter((f) => f.source !== 'local').length,
    sets: b.data.sets.length,
    water: b.data.water.length,
    activity: b.data.activity.length,
    finTx: b.data.finTx.length,
    hasProfile: b.data.profile.length > 0,
  };
}

/** Replaces ALL data with the backup in one transaction (all or nothing). */
export async function restoreBackup(db: TrackerDB, b: Backup): Promise<void> {
  const tables = [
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
  ];
  await db.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));
    await db.profile.bulkAdd(b.data.profile);
    await db.settings.bulkAdd(b.data.settings);
    await db.weights.bulkAdd(b.data.weights);
    await db.foods.bulkAdd(b.data.foods);
    await db.recipes.bulkAdd(b.data.recipes);
    await db.log.bulkAdd(b.data.log);
    await db.sets.bulkAdd(b.data.sets);
    await db.water.bulkAdd(b.data.water);
    await db.activity.bulkAdd(b.data.activity);
    await db.finAccounts.bulkAdd(b.data.finAccounts);
    await db.finTx.bulkAdd(b.data.finTx);
    await db.finBalances.bulkAdd(b.data.finBalances);
    await db.finRates.bulkAdd(b.data.finRates);
    await db.finImports.bulkAdd(b.data.finImports);
  });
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
