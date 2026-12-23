import { useLayoutEffect, useState, type CSSProperties } from 'react';
import { countSegments, FULL_ROW } from '../lib/segments';
import { cn } from './cn';
import { lightUpOnce } from './lightUp';
import { tintColor, type Tint } from './tint';

export type SegmentPart = { tint: Tint; value: number };

const SIZE = { main: 'segs-main', panel: '', list: 'segs-list' };
/** The line under what lies past the goal. */
const MARK = { over: 'var(--color-danger)', more: 'var(--color-text)', fine: undefined };

/**
 * The row of segments, the one way to draw a length (DESIGN.md). The numbers stand in words beside it, so it is
 * hidden from screen readers unless `label` is given. The line of an excess needs 5 px of free space below.
 */
export function Segments({
  parts,
  goal,
  length = FULL_ROW,
  grow,
  size = 'panel',
  excess = 'over',
  padTo = 0,
  bare,
  lightNew,
  label,
  className,
}: {
  parts: readonly SegmentPart[];
  /** Without a goal the parts fill the row */
  goal?: number;
  /** Segments up to the goal; `rowLength(goal)` makes one segment a round amount */
  length?: number;
  /** The goal keeps its length and the excess is added; otherwise everything fits into `length` */
  grow?: boolean;
  /** 18 px main row of a screen, 14 px row in a panel, 10 px in a list */
  size?: 'main' | 'panel' | 'list';
  /** Past the goal: red line, white line («Разбор трат»), or no line where more is fine (protein) */
  excess?: 'over' | 'more' | 'fine';
  /** Pads a shorter row, so that rows under each other match */
  padTo?: number;
  /** What is left is not drawn */
  bare?: boolean;
  /** Segments added while the row is on the screen light up (water) */
  lightNew?: boolean;
  label?: string;
  className?: string;
}) {
  const { each, lit, goalAt, total } = countSegments(
    parts.map((p) => p.value),
    { goal, length, grow },
  );
  const tints = parts.flatMap((p, i) => Array<Tint>(each[i] ?? 0).fill(p.tint));

  // the least that was lit since the row appeared: everything above it is new
  const [known, setKnown] = useState(lit);
  if (lit < known) setKnown(lit);

  useLayoutEffect(() => {
    if (lit > 0) lightUpOnce();
  }, [lit]);

  return (
    <span
      className={cn('segs', SIZE[size], bare && 'segs-bare', className)}
      style={{ '--mark': MARK[excess] } as CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {Array.from({ length: Math.max(total, padTo) }, (_, i) => {
        const tint = tints[i];
        if (!tint) return <i key={i} />;
        const past = i >= goalAt;
        return (
          <i
            key={i}
            className={cn(
              'on',
              past && i === goalAt && i > 0 && 'past',
              past && excess !== 'fine' && 'more',
              lightNew && i >= known && 'new',
            )}
            style={{ '--c': tintColor(tint), '--i': i } as CSSProperties}
          />
        );
      })}
    </span>
  );
}

/** A short row in a list: as many segments as this thing has in the main row above (`countSegments().each`). */
export function SegmentsShort({
  tint,
  count,
  className,
}: {
  tint: Tint;
  count: number;
  className?: string;
}) {
  return (
    <span className={cn('segs segs-list segs-short', className)} aria-hidden="true">
      {Array.from({ length: Math.max(0, Math.round(count)) }, (_, i) => (
        <i key={i} className="on" style={{ '--c': tintColor(tint), '--i': i } as CSSProperties} />
      ))}
    </span>
  );
}

/** The small square that names a colour in words: «■ Белки». */
export function Key({ tint, className }: { tint: Tint; className?: string }) {
  return (
    <i
      aria-hidden="true"
      className={cn('inline-block size-2 shrink-0 rounded-[2px]', className)}
      style={{ backgroundColor: tintColor(tint) }}
    />
  );
}
