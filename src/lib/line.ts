/** Counting for the solid lines that show a length (src/ui/Bar.tsx, DESIGN.md «Lines»). */

/** Differences below this share of the goal are rounding noise of the sums, not an excess or a rest. */
const NOISE = 0.0001;

export type LinePiece = {
  /** Which of the given parts it belongs to */
  part: number;
  /** Percent of the whole width */
  width: number;
  /** Lies past the goal */
  past: boolean;
};

export type LineCount = {
  pieces: LinePiece[];
  /** Percent that is left up to the goal, drawn dark */
  rest: number;
  over: boolean;
};

/**
 * Lays parts in one line. Up to the goal the line is as wide as its place; past it everything is squeezed in
 * proportion, and the part that crosses the goal is cut there, so that the mark stands exactly at the goal.
 * `full` is the amount of the whole width, for lines under each other that must be compared.
 * Without a goal the parts fill the line.
 */
export function splitLine(
  values: readonly number[],
  { goal, full = 0 }: { goal?: number; full?: number } = {},
): LineCount {
  const parts = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const sum = parts.reduce((a, v) => a + v, 0);
  const target = goal === undefined ? sum : Math.max(0, goal || 0);
  const over = sum > target * (1 + NOISE);
  const scale = Math.max(target, sum, Number.isFinite(full) ? full : 0);
  if (scale === 0) return { pieces: [], rest: 100, over: false };

  const pieces: LinePiece[] = [];
  let from = 0;
  parts.forEach((v, part) => {
    const before = over ? Math.min(v, Math.max(0, target - from)) : v;
    const after = v - before;
    from += v;
    const least = scale * 1e-9; // what the subtraction leaves behind
    if (before > least) pieces.push({ part, width: (before / scale) * 100, past: false });
    if (after > least) pieces.push({ part, width: (after / scale) * 100, past: true });
  });
  const left = sum < target * (1 - NOISE);
  return { pieces, rest: left ? ((target - sum) / scale) * 100 : 0, over };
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
