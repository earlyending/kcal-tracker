// How much protein, fat and carbs for one meal (docs/NUTRITION_MATH.md §15).
// The diary shows it in the tray of a meal; «Добавить» and the settings in «Профиль» follow (docs/PLAN.md, phase 11).
import type { Meal } from '../db/types';
import { PORTION, PROTEIN_PER_MEAL_G_PER_KG } from './constants';
import { computeNorms, type Norms } from './norms';
import type { Profile } from './types';

export type PortionKey = 'protein' | 'fat' | 'carbs';
const KEYS: readonly PortionKey[] = ['protein', 'fat', 'carbs'];

/**
 * Future optional field `portion` of the profile (nothing writes it yet).
 * Absent = 3 main meals and a snack, calculated grams.
 */
export type PortionSettings = {
  /** Main meals a day */
  meals: 1 | 2 | 3;
  snack: boolean;
  /** Own grams for one main meal, whole and above 0 */
  protein?: number;
  fat?: number;
  carbs?: number;
};

export type Grams = Partial<Record<PortionKey, number>>;

export type MealPortion = {
  /** Grams for one main meal; a key is absent when the norm of the day is 0 */
  main: Grams;
  /** Grams for a snack; absent when there are no snacks */
  snack?: Grams;
  /** Protein that is usually enough for one meal. Not a limit. Absent under 18 and for own grams */
  range?: { from: number; to: number };
  /** What the owner set by hand */
  own: PortionKey[];
};

const isPositive = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0;

const roundPortion = (g: number) =>
  Math.max(PORTION.roundingG, Math.round(g / PORTION.roundingG) * PORTION.roundingG);

/** Reads `profile.portion`; anything missing or broken falls back to the default. */
export function readPortion(value: unknown): PortionSettings {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const { meals, snack } = v;
  const out: PortionSettings = {
    meals: meals === 1 || meals === 2 || meals === 3 ? meals : PORTION.mealsDefault,
    snack: typeof snack === 'boolean' ? snack : PORTION.snackDefault,
  };
  for (const key of KEYS) {
    const own = v[key];
    if (isPositive(own) && Math.round(own) > 0) out[key] = Math.round(own);
  }
  return out;
}

/** Divides the norms of the day into meals. `norms`: without the activity from the watch. */
export function portionOf(
  norms: { values: Record<PortionKey, number> } & Pick<Norms, 'weightKg' | 'ageYears'>,
  heightCm: number,
  settings?: unknown,
): MealPortion {
  const s = readPortion(settings);
  const parts = s.meals + (s.snack ? PORTION.snackShare : 0);
  const main: Grams = {};
  const snack: Grams = {};
  for (const key of KEYS) {
    const own = s[key];
    const day = norms.values[key];
    if (own !== undefined) {
      main[key] = own;
      snack[key] = Math.max(1, Math.round(own * PORTION.snackShare));
    } else if (isPositive(day)) {
      main[key] = roundPortion(day / parts);
      snack[key] = roundPortion((day / parts) * PORTION.snackShare);
    }
  }
  const out: MealPortion = { main, own: KEYS.filter((key) => s[key] !== undefined) };
  if (s.snack) out.snack = snack;

  const day = norms.values.protein;
  if (s.protein === undefined && isPositive(day) && norms.ageYears >= PORTION.adultFromYears) {
    const perKg =
      PROTEIN_PER_MEAL_G_PER_KG[norms.ageYears >= PORTION.olderFromYears ? 'older' : 'adult'];
    const weight = Math.min(norms.weightKg, PORTION.bmiCap * (heightCm / 100) ** 2);
    const share = day / parts;
    const to = Math.min(Math.max(perKg.to * weight, share), day);
    const from = Math.min(perKg.from * weight, to);
    if (roundPortion(from) < roundPortion(to)) {
      out.range = { from: roundPortion(from), to: roundPortion(to) };
    }
    main.protein = roundPortion(Math.min(Math.max(share, perKg.from * weight), day));
  }
  return out;
}

/**
 * The portion by the profile. The norms are taken WITHOUT the activity of the day: a walk must not
 * change the size of the lunch. undefined: the profile is incomplete, nothing is shown.
 */
export function mealPortion(
  profile: Profile & { portion?: unknown },
  weightKg: number | undefined,
  today: string,
): MealPortion | undefined {
  const result = computeNorms(profile, weightKg, today);
  return result.ok ? portionOf(result.norms, profile.heightCm, profile.portion) : undefined;
}

export type EatenInMeal = {
  /** Exact sum of the meal, g */
  grams: number;
  /** Entries whose value is unknown: the sum may only grow */
  missing?: number;
  meal: Meal;
};

export type ProteinStatus = {
  /** plain: only the number, without a judgement */
  kind: 'good' | 'less' | 'more' | 'plain';
  grams: number;
  /** Some entries have no data: «не меньше» */
  atLeast: boolean;
  range?: { from: number; to: number };
  /** The owner's own portion, g */
  own?: number;
};

/**
 * What to say about the protein of one meal; undefined = nothing. `count`: entries of the meal,
 * `dayDone`: the protein norm of the day is already reached.
 */
export function proteinStatus(
  portion: MealPortion | undefined,
  {
    grams: exact,
    missing = 0,
    meal,
    count,
    dayDone = false,
  }: EatenInMeal & { count: number; dayDone?: boolean },
): ProteinStatus | undefined {
  const target = portion?.main.protein;
  if (!portion || !target || count === 0) return undefined;
  const grams = Math.round(exact);
  if (grams < PORTION.silentBelowG) return undefined;
  const atLeast = missing > 0;
  if (meal === 'snack') return { kind: 'plain', grams, atLeast };
  const range = portion.range ?? {
    from: Math.round(target * (1 - PORTION.ownTolerance)),
    to: Math.round(target * (1 + PORTION.ownTolerance)),
  };
  const kind = grams < range.from ? 'less' : grams > range.to ? 'more' : 'good';
  // an incomplete sum may only grow, and after the norm of the day «less» helps nobody
  if (kind === 'less' && (atLeast || dayDone)) return { kind: 'plain', grams, atLeast };
  return {
    kind,
    grams,
    atLeast,
    range,
    ...(portion.own.includes('protein') ? { own: target } : {}),
  };
}

const sayGrams = (s: { grams: number; atLeast: boolean }) =>
  `${s.atLeast ? 'не меньше ' : ''}${s.grams} г`;

/** The line of the diary. `adding`: the meal together with the food that is being added. */
export function proteinText(s: ProteinStatus, { adding = false } = {}): string {
  const head = adding ? `С этим белка будет ${sayGrams(s)}` : `Белка ${sayGrams(s)}`;
  if (s.kind === 'plain' || !s.range) return head;
  if (s.kind === 'good') return `${head}: ${s.own ? 'ваша' : 'хорошая'} порция`;
  if (s.own) return `${head}, ваша порция ${s.own} г`;
  if (s.kind === 'less') return `${head}, хорошая порция от ${s.range.from} г`;
  return `${head}, хорошая порция ${s.range.from}–${s.range.to} г. Можно и больше, усвоится`;
}

export type ShareStatus = {
  key: 'fat' | 'carbs';
  grams: number;
  atLeast: boolean;
  /** The even share of the day (or the owner's own portion), g */
  share: number;
  own: boolean;
};

/** Fat and carbs: only when well above the even share of the day, otherwise undefined. */
export function shareStatus(
  portion: MealPortion | undefined,
  key: 'fat' | 'carbs',
  { grams: exact, missing = 0, meal }: EatenInMeal,
): ShareStatus | undefined {
  const share = (meal === 'snack' ? portion?.snack : portion?.main)?.[key];
  if (!portion || !share) return undefined;
  const grams = Math.round(exact);
  if (!(grams > PORTION.moreTimes * share && grams - share >= PORTION.moreG[key])) return undefined;
  return { key, grams, atLeast: missing > 0, share, own: portion.own.includes(key) };
}

/** Says it without «много»: no limit for one meal was found (§15). */
export function shareText(s: ShareStatus): string {
  const name = s.key === 'fat' ? 'Жиров' : 'Углеводов';
  return `${name} ${sayGrams(s)}, ${s.own ? 'ваша порция' : 'ровная доля дня —'} ${s.share} г`;
}
