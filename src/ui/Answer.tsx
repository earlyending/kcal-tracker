import { TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from './cn';

/** How a sum changed, at the right edge above it: «на 8 % меньше, чем к 22 ноября». */
export function Change({
  up,
  good,
  children,
}: {
  up: boolean;
  /** Green arrow; otherwise yellow */
  good: boolean;
  children: ReactNode;
}) {
  const Arrow = up ? TrendingUp : TrendingDown;
  return (
    <span className="flex items-center gap-[5px]">
      <Arrow
        aria-hidden="true"
        className={cn('narrow:hidden size-[18px] shrink-0', good ? 'text-ok' : 'text-warning')}
      />
      {children}
    </span>
  );
}

/**
 * The answer of a screen, one phrase in large type: «Осталось 962 из 2 150». Below it its row of segments
 * with the cells that explain the colours. Long numbers get smaller type, so that the limit stays beside them.
 */
export function Answer({
  label,
  side,
  value,
  after,
  sum,
  over,
  afterOver,
  aside,
  row,
  cells,
  testId,
}: {
  /** «Осталось, ккал» */
  label: string;
  /** At the right edge above the number: <Change> or a few words */
  side?: ReactNode;
  value: string;
  /** «из 2 150» */
  after?: string;
  /** Smaller type: money, an answer inside a card */
  sum?: boolean;
  /** Past the goal: the number is red */
  over?: boolean;
  /** Only the limit is red (money spent over the limit) */
  afterOver?: boolean;
  /** One round button at the right edge */
  aside?: ReactNode;
  /** <Segments size="main"> */
  row?: ReactNode;
  /** <Cells> */
  cells?: ReactNode;
  testId?: string;
}) {
  const long = value.length > 8;
  const wide = !long && !sum && value.length > 5; // «+2 618»: beside its limit it is as wide as a 320 px screen
  const size = long ? 'answer-long' : sum || value.length > 6 ? 'answer-sum' : 'answer-day';
  return (
    <section aria-label={label} className="pt-1">
      <p className="text-muted narrow:text-note narrow:gap-x-2 flex flex-wrap justify-between gap-x-3 text-sm whitespace-nowrap">
        <span className={cn(over && 'text-text font-semibold')}>{label}</span>
        {side && <span className="text-text narrow:tracking-[-0.02em] min-w-0">{side}</span>}
      </p>
      <p
        className={cn(
          'flex items-baseline gap-2.5 whitespace-nowrap',
          long && !aside && 'flex-wrap',
        )}
      >
        <b
          className={cn('answer', size, wide && 'narrow:tracking-[-0.05em]', over && 'text-danger')}
          data-testid={testId}
        >
          {value}
        </b>
        {after && (
          <span
            className={cn(
              'text-lg',
              wide && 'narrow:text-base',
              afterOver ? 'text-danger' : 'text-muted',
            )}
          >
            {after}
          </span>
        )}
        {aside && <span className="-mr-3 ml-auto self-center">{aside}</span>}
      </p>
      {(row || cells) && (
        <div className="panel surface-card divide-border mt-3 divide-y overflow-clip rounded-xl">
          {row && <div className="px-3.5 pt-3 pb-2.5">{row}</div>}
          {cells}
        </div>
      )}
    </section>
  );
}
