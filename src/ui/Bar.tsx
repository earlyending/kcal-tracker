import { splitLine } from '../lib/line';
import { cn } from './cn';
import { tintColor, type Tint } from './tint';

/** A thin solid line that fills up: a macro, water, a category. The words beside it say the number. */
export function Bar({
  tint,
  percent,
  className,
}: {
  tint: Tint;
  /** 0–100; more is a full line */
  percent: number;
  className?: string;
}) {
  const width = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0));
  return (
    <span
      aria-hidden="true"
      className={cn('bg-segment block h-1 overflow-hidden rounded-full', className)}
    >
      <span
        data-testid="bar"
        className={cn(
          'block h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none',
          width > 0 && 'min-w-1',
        )}
        style={{ width: `${width}%`, backgroundColor: tintColor(tint) }}
      />
    </span>
  );
}

export type BarPart = { tint: Tint; value: number };

const HEIGHT = { main: 'h-3', parts: 'h-2', thin: 'h-1' };
/** What lies past the goal: red, white («Разбор трат»: dearer than usual), or as before it (protein). */
const PAST = { over: 'var(--color-danger)', more: 'var(--color-text)', fine: undefined };

/**
 * A solid line of one or several parts up to a goal. Past the goal it goes on after a light mark that is taller
 * than the line, so the limit is seen without colour too. One value changes its colour there; several parts keep
 * theirs and get a second line underneath. The numbers stand in words beside it, so it is hidden from screen readers.
 */
export function PartsBar({
  parts,
  goal,
  full,
  size = 'thin',
  excess = 'over',
  className,
}: {
  parts: readonly BarPart[];
  /** Without a goal the parts fill the line */
  goal?: number;
  /** The amount of the whole width, if lines under each other are compared; otherwise the goal, or the sum past it */
  full?: number;
  /** 12 px under the answer of a screen, 8 px for several parts in a panel, 4 px for one value */
  size?: 'main' | 'parts' | 'thin';
  excess?: 'over' | 'more' | 'fine';
  className?: string;
}) {
  const { pieces, rest, over } = splitLine(
    parts.map((p) => p.value),
    { goal, full },
  );
  const several = parts.length > 1;
  const mark = over ? PAST[excess] : undefined;
  const dark = rest > 0;
  const firstPast = pieces.findIndex((p) => p.past);
  const last = pieces.length - 1;

  // one value within its goal is the plain line of a category or a macro
  const [only] = parts;
  if (only && !several && !over && goal && full === undefined) {
    return <Bar tint={only.tint} percent={100 - rest} className={cn(HEIGHT[size], className)} />;
  }

  return (
    <span aria-hidden="true" className={cn('flex', HEIGHT[size], className)}>
      {pieces.map(({ part, width, past }, i) => (
        <span
          key={`${part}${past}`}
          data-testid={past ? 'bar-past' : 'bar-part'}
          className={cn(
            'relative min-w-1.5 shrink',
            (i < last || dark) && 'pr-0.5',
            i === firstPast && 'pl-1',
          )}
          style={{ flexBasis: `${width}%` }}
        >
          {i === firstPast && (
            <span
              data-testid="bar-goal"
              className="bg-text absolute -inset-y-[3px] left-0 z-10 w-0.5 rounded-full"
            />
          )}
          <span
            className={cn(
              'block h-full rounded-[1px]',
              i === 0 && 'rounded-l-full',
              i === last && !dark && 'rounded-r-full',
            )}
            style={{
              backgroundColor:
                past && mark && !several ? mark : tintColor((parts[part] as BarPart).tint),
            }}
          />
          {past && mark && several && (
            <span
              className={cn(
                'absolute right-0 -bottom-[5px] h-0.5',
                i === firstPast ? 'left-1' : 'left-0',
              )}
              style={{ backgroundColor: mark }}
            />
          )}
        </span>
      ))}
      {dark && (
        <span
          data-testid="bar-rest"
          className={cn(
            'bg-segment min-w-1 shrink rounded-[1px] rounded-r-full',
            pieces.length === 0 && 'rounded-l-full',
          )}
          style={{ flexBasis: `${rest}%` }}
        />
      )}
    </span>
  );
}

/** The small dot that names a colour in words: «● Белки». */
export function Key({ tint, className }: { tint: Tint; className?: string }) {
  return (
    <i
      aria-hidden="true"
      className={cn('inline-block size-2 shrink-0 rounded-full', className)}
      style={{ backgroundColor: tintColor(tint) }}
    />
  );
}
