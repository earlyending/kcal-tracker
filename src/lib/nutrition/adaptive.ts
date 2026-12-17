// NUTRITION_MATH.md §10 — actual energy expenditure from the diary and the weight trend.
import { addDays, daysBetween } from '../date';
import type { WeightEntry } from '../db/types';
import type { Totals } from './entries';
import { weekStart, KCAL_PER_KG } from './stats';
import { weightTrend } from './weight';
import {
  effectiveRate,
  kcalWarnings,
  rawTargetKcal,
  roundTargetKcal,
  type KcalWarning,
} from './energy';
import type { Goal, Sex } from './types';

export const ADAPTIVE_WINDOW_DAYS = 28;
export const ADAPTIVE_MIN_DAYS = 14;
export const ADAPTIVE_MIN_FILLED_SHARE = 0.8;

export type AdaptiveResult =
  | {
      ok: true;
      tdee: number;
      avgKcal: number;
      weightChangeKg: number;
      days: number;
      filledDays: number;
      from: string;
      to: string;
    }
  | {
      ok: false;
      reason: 'short_window' | 'few_filled' | 'few_weights';
      days: number;
      filledDays: number;
      /** Filled days needed in this window */
      needFilled: number;
      weightWeeks: number;
    };

const round10 = (v: number) => Math.round(v / 10) * 10;

export function adaptiveTdee(
  totals: Map<string, Totals>,
  weights: WeightEntry[],
  /** Earliest date with any data (entry or weight), if known */
  firstDataDate: string | undefined,
  today: string,
): AdaptiveResult {
  const to = addDays(today, -1);
  let from = addDays(to, -(ADAPTIVE_WINDOW_DAYS - 1));
  if (firstDataDate && firstDataDate > from) from = firstDataDate;
  const days = from <= to ? daysBetween(from, to) + 1 : 0;

  let filled = 0;
  let kcalSum = 0;
  for (let i = 0; i < days; i++) {
    const t = totals.get(addDays(from, i));
    if (!t) continue;
    filled++;
    kcalSum += t.values.kcal;
  }
  const needFilled = Math.ceil(Math.max(days, ADAPTIVE_MIN_DAYS) * ADAPTIVE_MIN_FILLED_SHARE);

  // trend uses earlier weigh-ins too (7-day mean), but only points inside the window count
  const points = weightTrend(weights).filter((p) => p.date >= from && p.date <= to);
  const weightWeeks = new Set(points.map((p) => weekStart(p.date))).size;
  const fail = (reason: 'short_window' | 'few_filled' | 'few_weights'): AdaptiveResult => ({
    ok: false,
    reason,
    days,
    filledDays: filled,
    needFilled,
    weightWeeks,
  });
  if (days < ADAPTIVE_MIN_DAYS) return fail('short_window');
  if (filled < needFilled) return fail('few_filled');
  if (points.length < 2 || weightWeeks < 2) return fail('few_weights');

  const xs = points.map((p) => daysBetween(from, p.date));
  const ys = points.map((p) => p.trend);
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length;
  const my = ys.reduce((s, y) => s + y, 0) / ys.length;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * ((ys[i] as number) - my);
    den += (x - mx) ** 2;
  });
  const slopePerDay = num / den;
  const avgKcal = kcalSum / filled;
  const weightChangeKg = slopePerDay * days;
  const tdee = round10(avgKcal - (weightChangeKg * KCAL_PER_KG) / days);
  return { ok: true, tdee, avgKcal, weightChangeKg, days, filledDays: filled, from, to };
}

/** §3 applied to the actual expenditure: what the kcal norm would be (only on user's request). */
export function suggestedKcal(
  actualTdee: number,
  goal: Goal,
  rateKgPerWeek: number,
  weightKg: number,
  bmrKcal: number,
  sex: Sex,
): { kcal: number; warnings: KcalWarning[] } {
  const rate = effectiveRate(goal, rateKgPerWeek, weightKg);
  const kcal = roundTargetKcal(rawTargetKcal(actualTdee, goal, rate));
  return { kcal, warnings: kcalWarnings(kcal, bmrKcal, sex) };
}
