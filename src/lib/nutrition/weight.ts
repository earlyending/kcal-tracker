// NUTRITION_MATH.md §8 — weight trend, pace and forecast.
import { addDays, daysBetween } from '../date';
import type { WeightEntry } from '../db/types';
import type { Goal } from './types';

export const TREND_DAYS = 7;
export const PACE_WINDOW_DAYS = 28;
export const PACE_MIN_SPAN_DAYS = 14;
export const PACE_MIN_POINTS = 3;
export const FORECAST_MIN_PACE = 0.05; // kg / week
export const FORECAST_MAX_DAYS = 730;
export const TARGET_REACHED_KG = 0.2;

export type TrendPoint = { date: string; kg: number; trend: number };

const byDate = (a: WeightEntry, b: WeightEntry) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

/** Trend on each weigh-in date = mean of the entries from d − 6 to d. */
export function weightTrend(weights: WeightEntry[]): TrendPoint[] {
  const sorted = [...weights].filter((w) => Number.isFinite(w.kg) && w.kg > 0).sort(byDate);
  return sorted.map((w, i) => {
    const from = addDays(w.date, -(TREND_DAYS - 1));
    let sum = 0;
    let n = 0;
    for (let j = i; j >= 0; j--) {
      const e = sorted[j] as WeightEntry;
      if (e.date < from) break;
      sum += e.kg;
      n++;
    }
    return { date: w.date, kg: w.kg, trend: sum / n };
  });
}

export type Pace =
  | { ok: true; kgPerWeek: number; points: number; spanDays: number }
  | { ok: false; points: number; spanDays: number; reason: 'few_points' | 'short_span' };

/** Least-squares slope of the trend over the last 28 days, in kg/week. */
export function weightPace(trend: TrendPoint[], today: string): Pace {
  const from = addDays(today, -(PACE_WINDOW_DAYS - 1));
  const pts = trend.filter((p) => p.date >= from && p.date <= today);
  const first = pts[0];
  const last = pts[pts.length - 1];
  const spanDays = first && last ? daysBetween(first.date, last.date) : 0;
  if (pts.length < PACE_MIN_POINTS)
    return { ok: false, points: pts.length, spanDays, reason: 'few_points' };
  if (spanDays < PACE_MIN_SPAN_DAYS)
    return { ok: false, points: pts.length, spanDays, reason: 'short_span' };
  const xs = pts.map((p) => daysBetween(from, p.date));
  const ys = pts.map((p) => p.trend);
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length;
  const my = ys.reduce((s, y) => s + y, 0) / ys.length;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * ((ys[i] as number) - my);
    den += (x - mx) ** 2;
  });
  return { ok: true, kgPerWeek: (num / den) * 7, points: pts.length, spanDays };
}

export function plannedPace(goal: Goal, rateKgPerWeek: number): number {
  if (goal === 'lose') return -Math.abs(rateKgPerWeek);
  if (goal === 'gain') return Math.abs(rateKgPerWeek);
  return 0;
}

export type Forecast =
  | { kind: 'reached' }
  | { kind: 'date'; date: string; days: number }
  | { kind: 'wrong_direction' }
  | { kind: 'too_slow' }
  | { kind: 'too_far'; days: number };

export function weightForecast(
  currentTrend: number,
  targetKg: number,
  kgPerWeek: number,
  today: string,
): Forecast {
  const diff = targetKg - currentTrend;
  if (Math.abs(diff) <= TARGET_REACHED_KG) return { kind: 'reached' };
  if (Math.abs(kgPerWeek) < FORECAST_MIN_PACE) return { kind: 'too_slow' };
  if (Math.sign(diff) !== Math.sign(kgPerWeek)) return { kind: 'wrong_direction' };
  const days = Math.ceil(diff / (kgPerWeek / 7) - 1e-9);
  if (days > FORECAST_MAX_DAYS) return { kind: 'too_far', days };
  return { kind: 'date', date: addDays(today, days), days };
}
