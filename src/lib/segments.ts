/** Counting for the row of segments, the one way to draw a length (DESIGN.md «The row of segments»). */

/** A usual row. */
export const FULL_ROW = 45;
/** The longest row whose segments can still be told apart on a 320 px screen. */
export const LONGEST_ROW = 60;

/** Differences below this share of the goal are rounding noise of the sums, not an excess or a rest. */
const NOISE = 0.0001;

export type SegmentCount = {
  /** Segments of every part, in the order given */
  each: number[];
  /** All coloured segments; the rest of the row stays dark */
  lit: number;
  /** Segments before the goal; coloured ones from here on lie past it */
  goalAt: number;
  /** Length of the row */
  total: number;
};

/**
 * Splits a row into whole segments. The borders between the parts are rounded, not the parts, so the sum
 * is right and equal amounts stand under each other in every row. Whatever exists has at least one segment,
 * zero has none, and one stays dark while something is left.
 *
 * Past the goal everything is squeezed into `length`; with `grow` the goal keeps its `length` segments and
 * the excess is added, up to LONGEST_ROW. Without a goal the parts fill the row.
 */
export function countSegments(
  values: readonly number[],
  {
    goal,
    length = FULL_ROW,
    grow = false,
  }: { goal?: number; length?: number; grow?: boolean } = {},
): SegmentCount {
  const parts = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const sum = parts.reduce((a, v) => a + v, 0);
  const present = parts.filter((v) => v > 0).length;
  const target = goal === undefined ? sum : Math.max(0, goal || 0);
  const over = sum > target * (1 + NOISE);
  const left = sum < target * (1 - NOISE);
  // room for one segment of every part, and for the one that stays dark
  let size = Math.max(1, Math.round(length), present + (left || over ? 1 : 0));
  if (present === 0) return { each: parts, lit: 0, goalAt: size, total: size };

  const grows = over && grow && target > 0 && (sum / target) * size <= LONGEST_ROW;
  if (over && grow && target > 0 && !grows) size = Math.max(size, LONGEST_ROW);
  const perSegment = (over && !grows ? sum : target) / size;

  let reached = 0;
  let end = 0;
  const each = parts.map((v) => {
    if (v === 0) return 0;
    reached += v / perSegment;
    const from = end;
    end = Math.max(from + 1, Math.round(reached));
    return end - from;
  });

  let lit = size;
  if (left) lit = Math.min(end, size - 1);
  else if (grows) lit = Math.min(LONGEST_ROW, Math.max(end, size + 1));
  // what rounding added or lost is taken from the longest part, where it is seen least
  for (let miss = lit - end; miss !== 0; miss -= Math.sign(miss)) {
    const longest = each.indexOf(Math.max(...each));
    each[longest] = (each[longest] ?? 0) + Math.sign(miss);
  }

  const goalAt =
    over && !grows
      ? Math.min(size - 1, Math.max(target > 0 ? 1 : 0, Math.round(target / perSegment)))
      : size;
  return { each, lit, goalAt, total: Math.max(goalAt, lit) };
}

/** The round amount one segment stands for (50 kcal, 2 500 ₽): a goal takes at most 50 of them. */
export function segmentSize(goal: number): number {
  if (!Number.isFinite(goal) || goal <= 0) return 1;
  for (let power = 1; ; power *= 10) {
    for (const step of [1, 2, 2.5, 5]) {
      if (goal / (power * step) <= 50) return power * step;
    }
  }
}

/** Length of a main row, so that one segment is a round amount. */
export function rowLength(goal: number): number {
  return goal > 0 && Number.isFinite(goal)
    ? Math.max(1, Math.round(goal / segmentSize(goal)))
    : FULL_ROW;
}

/** Shares in whole percent that make exactly 100: the largest remainders are rounded up. */
export function wholeShares(values: readonly number[]): number[] {
  const parts = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const sum = parts.reduce((a, v) => a + v, 0);
  if (sum === 0) return parts;
  const exact = parts.map((v) => (v / sum) * 100);
  const shares = exact.map(Math.floor);
  const missing = 100 - shares.reduce((a, v) => a + v, 0);
  exact
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest)
    .slice(0, missing)
    .forEach(({ i }) => {
      shares[i] = (shares[i] ?? 0) + 1;
    });
  return shares;
}
