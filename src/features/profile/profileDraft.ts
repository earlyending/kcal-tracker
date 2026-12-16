import { parseDecimal } from '../../lib/format';
import { RATE_RANGES } from '../../lib/nutrition/constants';
import { maxLossRate } from '../../lib/nutrition/energy';
import { validateProfileInput, type ProfileInputErrors } from '../../lib/nutrition/norms';
import type { Activity, Goal, Profile, Sex } from '../../lib/nutrition/types';

/** Form state: numbers are kept as typed text until saved. */
export type ProfileDraft = {
  sex: Sex | undefined;
  birthDate: string;
  heightText: string;
  weightText: string;
  activity: Activity | undefined;
  goal: Goal | undefined;
  rate: number;
};

export const EMPTY_DRAFT: ProfileDraft = {
  sex: undefined,
  birthDate: '',
  heightText: '',
  weightText: '',
  activity: undefined,
  goal: undefined,
  rate: RATE_RANGES.lose.default,
};

export function draftFromProfile(profile: Profile, weightKg: number | undefined): ProfileDraft {
  return {
    sex: profile.sex,
    birthDate: profile.birthDate,
    heightText: String(profile.heightCm),
    weightText: weightKg === undefined ? '' : String(weightKg).replace('.', ','),
    activity: profile.activity,
    goal: profile.goal,
    rate: profile.rateKgPerWeek,
  };
}

export type DraftErrors = ProfileInputErrors & { sex?: string; activity?: string; goal?: string };

export function parsedNumbers(draft: ProfileDraft) {
  const height = parseDecimal(draft.heightText);
  const weight = parseDecimal(draft.weightText);
  return {
    heightCm: height === undefined ? undefined : Math.round(height),
    weightKg: weight === undefined ? undefined : Math.round(weight * 10) / 10,
  };
}

export function validateDraft(draft: ProfileDraft, today: string): DraftErrors {
  const errors: DraftErrors = validateProfileInput(
    { birthDate: draft.birthDate, ...parsedNumbers(draft) },
    today,
  );
  if (!draft.sex) errors.sex = 'Выберите пол';
  if (!draft.activity) errors.activity = 'Выберите уровень активности';
  if (!draft.goal) errors.goal = 'Выберите цель';
  return errors;
}

/** Rate slider bounds for the goal; loss is also capped at 1% of body weight. */
export function rateBounds(goal: Goal, weightKg: number | undefined) {
  if (goal === 'maintain') return undefined;
  const range = RATE_RANGES[goal];
  const max = goal === 'lose' && weightKg ? Math.min(range.max, maxLossRate(weightKg)) : range.max;
  return { min: Math.min(range.min, max), max, step: range.step, default: range.default };
}

export function defaultRate(goal: Goal): number {
  return goal === 'maintain' ? 0 : RATE_RANGES[goal].default;
}

/** Builds a Profile from a valid draft, keeping fine-tuning and overrides of the old profile. */
export function profileFromDraft(draft: ProfileDraft, previous?: Profile): Profile {
  const { heightCm } = parsedNumbers(draft);
  if (!draft.sex || !draft.activity || !draft.goal || heightCm === undefined) {
    throw new Error('Draft is not valid');
  }
  // `...previous` keeps proteinGPerKg / fatPercent / overrides: they exist only if the user set them.
  return {
    ...previous,
    sex: draft.sex,
    birthDate: draft.birthDate,
    heightCm,
    activity: draft.activity,
    goal: draft.goal,
    rateKgPerWeek: draft.goal === 'maintain' ? 0 : draft.rate,
  };
}
