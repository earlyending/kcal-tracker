import type { ReactNode } from 'react';
import type { Nutrients } from '../lib/db/types';
import { formatGrouped, formatNum } from '../lib/format';
import { cn } from './cn';

const LETTERS = [
  ['Б', 'text-protein', 'белки', 'protein'],
  ['Ж', 'text-fat', 'жиры', 'fat'],
  ['У', 'text-carbs', 'углеводы', 'carbs'],
] as const;

/**
 * The foot of a long page: one line about what it makes so far and its one button. It is the last part of the
 * page and rests on the bottom bar while the page scrolls, so the last field is never under it. The line keeps
 * its height whatever it says, and the button keeps its place. Messages stand above it (--foot-h, index.css).
 */
export function FormFoot({ line, children }: { line?: ReactNode; children: ReactNode }) {
  return (
    <div
      // after: a line of the page never shows between the foot and the bar
      className="bg-bg border-border after:bg-bg after:absolute after:inset-x-0 after:top-full after:h-1 sticky -bottom-6 z-10 -mx-4 -mb-6 grid grid-cols-[minmax(0,1fr)] gap-2 border-t px-4 py-2 [@media(max-height:480px)]:static"
      data-foot={line === undefined ? '' : 'line'}
      data-testid="form-foot"
    >
      {line !== undefined && <div className="flex h-11 items-center px-1">{line}</div>}
      {children}
    </div>
  );
}

/** Instead of the sum: what is still to fill in, or, in red, why nothing was saved. */
export function FootNote({ children, error }: { children: ReactNode; error?: boolean }) {
  return (
    <p
      role={error ? 'alert' : undefined}
      className={cn(
        'line-clamp-2 text-sm leading-snug text-pretty',
        error ? 'text-danger' : 'text-muted',
      )}
    >
      {error && 'Не сохранено. '}
      {children}
    </p>
  );
}

/** «Порция, 300 г: 478 ккал, Б 29 Ж 13 У 63», whole grams; «—» where there is no data. */
export function FootSum({
  label,
  warn,
  n,
}: {
  label: string;
  /** The label is a warning, not a name */
  warn?: boolean;
  n: Pick<Nutrients, 'kcal' | 'protein' | 'fat' | 'carbs'>;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-end justify-between gap-3">
      <p className="min-w-0">
        <span
          className={cn('text-note block truncate leading-4', warn ? 'text-warning' : 'text-muted')}
        >
          {label}
        </span>
        <b className="text-figure block leading-7 font-semibold">
          {n.kcal === undefined ? '—' : formatGrouped(n.kcal)}
          <small className="text-note text-muted ml-1 font-normal">ккал</small>
        </b>
      </p>
      <p className="narrow:gap-2.5 flex shrink-0 gap-3.5 pb-[3px] text-sm font-medium">
        {LETTERS.map(([letter, colour, name, key]) => (
          <span key={letter}>
            <span className={colour} aria-hidden="true">
              {letter}
            </span>
            <span className="sr-only">{name}</span>{' '}
            {n[key] === undefined ? '—' : formatNum(n[key], 0)}
          </span>
        ))}
      </p>
    </div>
  );
}
