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
