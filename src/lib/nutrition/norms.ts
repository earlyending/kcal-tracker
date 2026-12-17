// Puts NUTRITION_MATH.md §1–§4 together and explains every number in one line.
import { formatNum as f } from '../format';
import { ageInYears } from './age';
import { ACTIVITY_FACTORS, ACTIVITY_OPTIONS, FAT, INPUT_LIMITS } from './constants';
import {
  bmr,
  dailyDelta,
  effectiveRate,
  kcalWarnings,
  rawTargetKcal,
  roundTargetKcal,
  tdee,
  type KcalWarning,
} from './energy';
import { defaultProteinGPerKg, fiberTarget, macros, type MacroAdjustment } from './macros';
import type { DayActivity, NormOverrides, Profile } from './types';

export type NormKey = 'kcal' | 'protein' | 'fat' | 'carbs' | 'fiber';

export type Norms = {
  ageYears: number;
  weightKg: number;
  bmr: number;
  tdee: number;
  /** Rate actually used (may be capped), kg/week */
  rateKgPerWeek: number;
  rateCapped: boolean;
  calculatedKcal: number;
  values: Record<NormKey, number>;
  overridden: Record<NormKey, boolean>;
  warnings: KcalWarning[];
  adjustments: MacroAdjustment[];
  explanations: { bmr: string; tdee: string } & Record<NormKey, string>;
  /** §13: where the daily expenditure came from */
  activitySource: 'profile' | 'watch';
  /** §13: Active Energy counted today (after trust), kcal; only for 'watch' */
  activeKcalCounted?: number;
};

export type MissingField = 'birthDate' | 'heightCm' | 'weightKg';

export type NormsResult = { ok: true; norms: Norms } | { ok: false; missing: MissingField[] };

const isPositive = (n: number | undefined): n is number =>
  n !== undefined && Number.isFinite(n) && n > 0;

const validOverride = (n: number | undefined): n is number =>
  n !== undefined && Number.isFinite(n) && n >= 0;

/**
 * Computes daily norms. Refuses (ok: false) instead of returning zeros when data is missing.
 * Manual kcal is the base for macros unless a macro itself is set manually.
 * `activity` (§13): Apple Watch Active Energy of the day; replaces the activity factor of §2.
 */
export function computeNorms(
  profile: Profile,
  weightKg: number | undefined,
  today: string,
  activity?: DayActivity,
): NormsResult {
  const age = ageInYears(profile.birthDate, today);
  const missing: MissingField[] = [];
  if (age === undefined) missing.push('birthDate');
  if (!isPositive(profile.heightCm)) missing.push('heightCm');
  if (!isPositive(weightKg)) missing.push('weightKg');
  if (age === undefined || !isPositive(weightKg) || missing.length > 0) {
    return { ok: false, missing };
  }

  const o: NormOverrides = profile.overrides ?? {};
  const bmrKcal = bmr(profile.sex, weightKg, profile.heightCm, age);
  const watch = activity && Number.isFinite(activity.activeKcal) && activity.activeKcal >= 0;
  const activeCounted = watch ? (activity.activeKcal * activity.trustPercent) / 100 : undefined;
  const tdeeKcal =
    activeCounted !== undefined ? bmrKcal + activeCounted : tdee(bmrKcal, profile.activity);
  const rate = effectiveRate(profile.goal, profile.rateKgPerWeek, weightKg);
  const raw = rawTargetKcal(tdeeKcal, profile.goal, rate);
  const calculatedKcal = roundTargetKcal(raw);
  const kcal = validOverride(o.kcal) ? o.kcal : calculatedKcal;

  const proteinGPerKg = profile.proteinGPerKg ?? defaultProteinGPerKg(profile.goal);
  const fatPercent = profile.fatPercent ?? FAT.percentDefault;
  const m = macros({
    kcal,
    weightKg,
    proteinGPerKg,
    fatPercent,
    fixedProtein: validOverride(o.protein) ? o.protein : undefined,
    fixedFat: validOverride(o.fat) ? o.fat : undefined,
  });

  const overridden: Record<NormKey, boolean> = {
    kcal: validOverride(o.kcal),
    protein: validOverride(o.protein),
    fat: validOverride(o.fat),
    carbs: validOverride(o.carbs),
    fiber: validOverride(o.fiber),
  };
  const values: Record<NormKey, number> = {
    kcal,
    protein: m.protein,
    fat: m.fat,
    carbs: validOverride(o.carbs) ? o.carbs : m.carbs,
    fiber: validOverride(o.fiber) ? o.fiber : fiberTarget(kcal),
  };

  const activityTitle =
    ACTIVITY_OPTIONS.find((a) => a.value === profile.activity)?.title.toLowerCase() ?? '';
  const sexPart = profile.sex === 'male' ? '+ 5' : '− 161';
  const manual = (calc: string) => `задано вручную (по расчёту было бы ${calc})`;

  let kcalLine: string;
  if (profile.goal === 'maintain') {
    kcalLine = `поддержание: расход ${f(tdeeKcal, 0)} → округлено до ${calculatedKcal} ккал`;
  } else {
    const sign = profile.goal === 'lose' ? '−' : '+';
    kcalLine =
      `${f(tdeeKcal, 0)} ${sign} ${f(dailyDelta(rate), 0)} (${f(rate, 2)} кг/нед × 7700 / 7) = ` +
      `${f(raw, 0)} → округлено до ${calculatedKcal} ккал`;
  }

  const fatMin = FAT.minGPerKg * weightKg;
  let fatLine = `max(${fatPercent}% × ${kcal} / 9 = ${f(m.fatFromPercent)}; ${f(FAT.minGPerKg)} г × ${f(weightKg)} кг = ${f(fatMin)}) → ${m.fat} г`;
  if (m.adjustments.includes('fat_lowered')) {
    fatLine = `снижено до минимума ${f(FAT.floorGPerKg)} г × ${f(weightKg)} кг = ${m.fat} г, иначе не хватает калорий на углеводы`;
  }

  const carbsLine =
    `(${kcal} − ${m.protein}×4 − ${m.fat}×9) / 4 = ${f(m.carbsRaw)}` +
    (m.carbsRaw < 0 ? ' → не может быть меньше 0' : ` → ${m.carbs} г`);

  const explanations: Norms['explanations'] = {
    bmr: `10×${f(weightKg)} + 6,25×${profile.heightCm} − 5×${age} ${sexPart} = ${f(bmrKcal, 2)} ккал`,
    tdee:
      activity && activeCounted !== undefined
        ? `${f(bmrKcal, 0)} + ${f(activity.activeKcal, 0)}${activity.trustPercent !== 100 ? ` × ${activity.trustPercent}%` : ''} (активность с Apple Watch) = ${f(tdeeKcal, 0)} ккал`
        : `${f(bmrKcal, 2)} × ${f(ACTIVITY_FACTORS[profile.activity], 3)} (${activityTitle} активность) = ${f(tdeeKcal, 0)} ккал`,
    kcal: overridden.kcal ? manual(`${calculatedKcal} ккал`) : kcalLine,
    protein: overridden.protein
      ? 'задано вручную'
      : `${f(proteinGPerKg)} г × ${f(weightKg)} кг = ${m.protein} г`,
    fat: overridden.fat ? 'задано вручную' : fatLine,
    carbs: overridden.carbs ? manual(`${m.carbs} г`) : carbsLine,
    fiber: overridden.fiber
      ? manual(`${fiberTarget(kcal)} г`)
      : `ориентир: 14 г × ${kcal} / 1000 = ${f((14 * kcal) / 1000)} → ${fiberTarget(kcal)} г`,
  };

  return {
    ok: true,
    norms: {
      ageYears: age,
      weightKg,
      bmr: bmrKcal,
      tdee: tdeeKcal,
      rateKgPerWeek: rate,
      rateCapped: profile.goal !== 'maintain' && rate !== profile.rateKgPerWeek,
      calculatedKcal,
      values,
      overridden,
      warnings: kcalWarnings(kcal, bmrKcal, profile.sex),
      adjustments: m.adjustments,
      explanations,
      activitySource: activeCounted !== undefined ? 'watch' : 'profile',
      ...(activeCounted !== undefined ? { activeKcalCounted: activeCounted } : {}),
    },
  };
}

export type ProfileInputErrors = Partial<Record<'birthDate' | 'heightCm' | 'weightKg', string>>;

/** Form validation for onboarding / profile editing. */
export function validateProfileInput(
  input: { birthDate: string; heightCm: number | undefined; weightKg: number | undefined },
  today: string,
): ProfileInputErrors {
  const errors: ProfileInputErrors = {};
  const age = ageInYears(input.birthDate, today);
  const { ageYears, heightCm, weightKg } = INPUT_LIMITS;
  if (age === undefined) errors.birthDate = 'Укажите дату рождения';
  else if (age < ageYears.min || age > ageYears.max)
    errors.birthDate = `Формулы рассчитаны на возраст ${ageYears.min}–${ageYears.max} лет`;
  if (input.heightCm === undefined) errors.heightCm = 'Укажите рост';
  else if (input.heightCm < heightCm.min || input.heightCm > heightCm.max)
    errors.heightCm = `Рост от ${heightCm.min} до ${heightCm.max} см`;
  if (input.weightKg === undefined) errors.weightKg = 'Укажите вес';
  else if (input.weightKg < weightKg.min || input.weightKg > weightKg.max)
    errors.weightKg = `Вес от ${weightKg.min} до ${weightKg.max} кг`;
  return errors;
}
