// Formula of design/ideas/portion.md: how much protein, fat and carbs for one meal. An idea only: the app does not use this file.

/** g of protein per kg for one main meal: where the effect is studied, not a limit. Sources: portion.md §2 */
export const PER_MEAL = { adult: { from: 0.25, to: 0.55 }, older: { from: 0.4, to: 0.6 } };
export const OLDER_FROM = 65;
export const ADULT_FROM = 18;
/** Weight above this BMI does not raise the portion */
export const BMI_CAP = 30;
/** A snack is half of a main meal */
export const SNACK = 0.5;
export const DEFAULTS = { meals: 3, snack: true };
/** Fat and carbs are mentioned only when well above the even split: 1.5 times and at least this many grams more */
/** Less protein than this in a meal (a cup of coffee) is not worth a line, g */
export const SILENT_BELOW = 5;
export const MORE = { times: 1.5, fat: 10, carbs: 30 };

const positive = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
export const round5 = (v) => Math.max(5, Math.round(v / 5) * 5);

/** Reads profile.portion; anything broken falls back to the default. */
export function readPortion(v) {
  const s = typeof v === 'object' && v !== null ? v : {};
  const out = {
    meals: [1, 2, 3].includes(s.meals) ? s.meals : DEFAULTS.meals,
    snack: typeof s.snack === 'boolean' ? s.snack : DEFAULTS.snack,
  };
  for (const k of ['protein', 'fat', 'carbs']) if (positive(s[k])) out[k] = Math.round(s[k]);
  return out;
}

/**
 * norms: { protein, fat, carbs } of computeNorms(profile, weight, today) WITHOUT the watch activity;
 * undefined when the profile is incomplete → undefined.
 */
export function mealPortion({ norms, weightKg, heightCm, ageYears, portion }) {
  if (!norms) return undefined;
  const s = readPortion(portion);
  const parts = s.meals + (s.snack ? SNACK : 0);
  const main = {};
  const snack = {};
  for (const k of ['protein', 'fat', 'carbs']) {
    const share = positive(norms[k]) ? norms[k] / parts : undefined;
    if (s[k]) {
      main[k] = s[k];
      snack[k] = round5(s[k] * SNACK);
    } else if (share) {
      main[k] = round5(share);
      snack[k] = round5(share * SNACK);
    }
  }
  const out = { main, own: ['protein', 'fat', 'carbs'].filter((k) => s[k]) };
  if (s.snack) out.snack = snack;
  if (!s.protein && positive(norms.protein) && ageYears >= ADULT_FROM) {
    const k = ageYears >= OLDER_FROM ? PER_MEAL.older : PER_MEAL.adult;
    const w = Math.min(weightKg, BMI_CAP * (heightCm / 100) ** 2);
    const share = norms.protein / parts;
    const to = Math.min(Math.max(k.to * w, share), norms.protein);
    const from = Math.min(k.from * w, to);
    if (round5(from) < round5(to)) out.range = { from: round5(from), to: round5(to) };
    main.protein = round5(Math.min(Math.max(share, k.from * w), norms.protein));
  }
  return out;
}

/**
 * What to say about the protein of one meal. grams: exact sum of the meal; missing: entries without protein data;
 * dayDone: the day's protein norm is already reached. undefined = say nothing.
 */
export function proteinStatus(p, { grams, missing = 0, count, meal, dayDone = false }) {
  if (!p?.main.protein || !count) return undefined;
  const g = Math.round(grams);
  if (g < SILENT_BELOW) return undefined;
  if (meal === 'snack') return { kind: 'plain', g, atLeast: missing > 0 };
  const [from, to] = p.range ? [p.range.from, p.range.to] : [Math.round(p.main.protein * 0.75), Math.round(p.main.protein * 1.25)];
  let kind = g < from ? 'less' : g > to ? 'more' : 'good';
  // an incomplete sum may only grow: «less» would be a guess
  if (kind === 'less' && (missing > 0 || dayDone)) kind = 'plain';
  return { kind, g, atLeast: missing > 0, from, to, ...(p.own.includes('protein') ? { own: p.main.protein } : {}) };
}

/** Fat and carbs: only «well above the even split», otherwise undefined. */
export function shareStatus(p, key, { grams, missing = 0, meal }) {
  const ref = meal === 'snack' ? p?.snack?.[key] : p?.main[key];
  if (!ref) return undefined;
  const g = Math.round(grams);
  return g > MORE.times * ref && g - ref >= MORE[key] ? { kind: 'more', g, ref, atLeast: missing > 0 } : undefined;
}

/** The words of the diary. adding: the same meal together with the food on the «Добавить» screen. */
export function proteinText(st, { adding = false } = {}) {
  if (!st) return undefined;
  const g = `${st.atLeast ? 'не меньше ' : ''}${st.g} г`;
  const head = adding ? `С этим белка будет ${g}` : `Белка ${g}`;
  if (st.kind === 'plain') return head;
  if (st.kind === 'good') return `${head}: ${st.own ? 'ваша' : 'хорошая'} порция`;
  if (st.own) return `${head}, ваша порция ${st.own} г`;
  if (st.kind === 'less') return `${head}, хорошая порция от ${st.from} г`;
  return `${head}, хорошая порция ${st.from}–${st.to} г. Можно и больше, усвоится`;
}
