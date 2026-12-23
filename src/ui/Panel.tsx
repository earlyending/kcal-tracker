import type { ReactNode } from 'react';
import { cn } from './cn';
import { LineContent, type LineProps } from './Line';

/** A thin panel. Its direct children (strip, lists, folds, lines) are divided by hairlines. */
export function Panel({
  children,
  label,
  lines,
  tight,
  dashed,
  noDaySwipe,
  className,
}: {
  children: ReactNode;
  /** Name for screen readers when the panel has no strip */
  label?: string;
  /** Several low lines, 46 px each, with lighter names: <LowLine> and <Fold> */
  lines?: boolean;
  /** At 320 px the icons of its lines go, words and sums stay */
  tight?: boolean;
  /** Nothing is written here yet */
  dashed?: boolean;
  /** Diary: swipes inside never change the day */
  noDaySwipe?: boolean;
  className?: string;
}) {
  return (
    <section
      aria-label={label}
      data-lines={lines ? '' : undefined}
      data-tight={tight ? '' : undefined}
      data-no-day-swipe={noDaySwipe ? '' : undefined}
      className={cn(
        'panel group/panel divide-border min-w-0 divide-y overflow-clip rounded-xl',
        dashed ? 'border-edge border border-dashed' : 'surface-card',
        className,
      )}
    >
      {children}
    </section>
  );
}

/** The first line of a panel, 44 px: icon, name, a small note, and the answer or a control at the right. */
export function PanelStrip({ aside, ...line }: LineProps & { aside?: ReactNode }) {
  return (
    <header className="narrow:gap-2 flex min-h-11 items-center gap-3 px-3.5">
      <LineContent {...line} heading="h2" />
      {aside}
    </header>
  );
}

/** Nothing here yet: plain words and the next action, if there is one. */
export function EmptyPanel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <section className="border-edge text-body text-muted rounded-xl border border-dashed p-3.5 text-pretty">
      {children}
      {action && <div className="mt-3">{action}</div>}
    </section>
  );
}
