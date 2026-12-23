import { WATER_GLASS_ML } from '../../lib/nutrition/constants';
import { LONGEST_ROW } from '../../lib/segments';

/** Segments up to the goal: four per glass, for a large goal two, so that they can be told apart at 320 px. */
export function waterRowLength(goalMl: number): number {
  const glasses = goalMl / WATER_GLASS_ML;
  return Math.max(1, Math.round(glasses * (glasses * 4 > LONGEST_ROW ? 2 : 4)));
}
