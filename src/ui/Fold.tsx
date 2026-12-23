import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from './cn';
import { LineContent, type LineProps } from './Line';
import { useFold, type FoldState } from './useFold';

/** The small arrow down right after a name that opens a tray; it turns when the tray is open. */
export function FoldArrow({ open, className }: { open: boolean; className?: string }) {
  return (
    <ChevronDown
      aria-hidden="true"
      className={cn(
        'text-axis size-4 shrink-0 self-center transition-[rotate] duration-150',
        open && 'rotate-180',
        className,
      )}
    />
  );
}

/** What is not needed at every opening. A function gets `close`: the tray closes, the page returns. */
export type TrayChildren = ReactNode | ((close: () => void) => ReactNode);

/** The box of a fold, on a lighter ground. `framed`: it stands on the page, not in a panel. */
export function Tray({
  fold,
  children,
  framed,
  className,
}: {
  fold: FoldState;
  children: TrayChildren;
  framed?: boolean;
  className?: string;
}) {
  return (
    <div
      {...fold.tray}
      className={cn(
        'bg-pressed',
        framed ? 'panel rounded-xl border p-2.5' : 'border-t px-3.5 pt-2.5 pb-3',
        'border-border',
        className,
      )}
    >
      {fold.open && (typeof children === 'function' ? children(fold.close) : children)}
    </div>
  );
}

/** The line of text in a tray, above its pills. */
export function TrayText({ children }: { children: ReactNode }) {
  return <p className="text-muted pb-2.5 text-sm text-pretty last:pb-0">{children}</p>;
}

/** A name with a small arrow down; the whole strip opens the tray right under it. */
export function Fold({
  children,
  open,
  onOpenChange,
  defaultOpen,
  ...line
}: LineProps & {
  children: TrayChildren;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
}) {
  const fold = useFold({ open, onOpenChange, defaultOpen });
  return (
    <div>
      <h2>
        <button
          type="button"
          {...fold.toggle}
          className="active:bg-pressed narrow:gap-2 flex min-h-11 w-full items-center gap-3 px-3.5 text-left transition-colors duration-150 group-data-lines/panel:min-h-[46px]"
        >
          <LineContent {...line} arrow={<FoldArrow open={fold.open} className="-ml-1" />} />
        </button>
      </h2>
      <Tray fold={fold}>{children}</Tray>
    </div>
  );
}
