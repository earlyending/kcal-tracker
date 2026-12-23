import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { BackButton } from './BackButton';
import { Button } from './button';
import { cn } from './cn';
import { FoldArrow, Tray, type TrayChildren } from './Fold';
import { useFold } from './useFold';

type Turn = { label: string; onClick: () => void; disabled?: boolean };

const SIZE = 'text-title narrow:text-[22px] font-semibold tracking-[-0.01em]';

/** The arrows to the day, week or month before and after. */
function Turns({ back, forth }: { back?: Turn; forth?: Turn }) {
  return [back, forth].map(
    (turn, i) =>
      turn && (
        <Button
          key={i}
          variant="ghost"
          size="icon"
          aria-label={turn.label}
          onClick={turn.onClick}
          disabled={turn.disabled}
          className="text-muted"
        >
          {i === 0 ? (
            <ChevronLeft className="size-[22px]" aria-hidden="true" />
          ) : (
            <ChevronRight className="size-[22px]" aria-hidden="true" />
          )}
        </Button>
      ),
  );
}

/**
 * The head of an inner screen: «‹ Профиль» with the arrows at the right, below it the name.
 * Without `to` the way back is the one the owner came by, «‹ Назад», or `onBack`.
 * A long name keeps its words, the date goes to the next line.
 */
export function InnerTitle({
  from,
  to,
  onBack,
  title,
  date,
  back,
  forth,
  aside,
}: {
  /** Where the way back leads: «Профиль» */
  from?: string;
  to?: string;
  onBack?: () => void;
  title: string;
  date?: ReactNode;
  back?: Turn;
  forth?: Turn;
  /** Other round buttons at the right edge */
  aside?: ReactNode;
}) {
  return (
    <header className="pb-2.5">
      <div className="flex items-center justify-between">
        <BackButton to={to} label={from} onClick={onBack} />
        <div className="-mr-3 flex shrink-0">
          {aside}
          <Turns back={back} forth={forth} />
        </div>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h1 className={SIZE}>{title}</h1>
        {date && <p className="text-muted text-sm whitespace-nowrap">{date}</p>}
      </div>
    </header>
  );
}

/**
 * The first line of a screen, 48 px: its name, a date in second colour, arrows at the right.
 * With a `tray` the name gets an arrow down and opens it (the periods of «Траты»).
 */
export function ScreenTitle({
  title,
  date,
  back,
  forth,
  aside,
  tray,
}: {
  title: string;
  /** «23 декабря», «данные по 22 дек»; the year only if it is not this one */
  date?: ReactNode;
  back?: Turn;
  forth?: Turn;
  /** Other round buttons at the right edge */
  aside?: ReactNode;
  tray?: TrayChildren;
}) {
  const fold = useFold();
  return (
    <header>
      <div className="flex h-12 items-center gap-2">
        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <h1 className={cn(SIZE, 'whitespace-nowrap')}>
            {tray ? (
              <button
                type="button"
                {...fold.toggle}
                className={cn(
                  SIZE,
                  'active:bg-pressed -mr-2 -ml-1 flex h-12 items-center gap-1.5 rounded-xl pr-2 pl-1',
                )}
              >
                {title}
                <FoldArrow open={fold.open} className="size-[18px]" />
              </button>
            ) : (
              title
            )}
          </h1>
          {date && <p className="text-muted min-w-0 truncate text-sm">{date}</p>}
        </div>
        <div className="-mr-3 flex shrink-0">
          {aside}
          <Turns back={back} forth={forth} />
        </div>
      </div>
      {tray && (
        <Tray fold={fold} framed className="mt-1.5">
          {tray}
        </Tray>
      )}
    </header>
  );
}
