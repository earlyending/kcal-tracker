import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from './cn';
import type { Icon } from './icon';
import { tintColor, type Tint } from './tint';

/** One line of a panel: icon, name, answer at the right. The same for a strip, a fold and a low line. */
export type LineProps = {
  icon?: Icon;
  tint?: Tint;
  title: ReactNode;
  /** Small word after the name: «за год», «не записан» */
  note?: ReactNode;
  /** Small words before the answer or instead of it: «следующий 1 янв», «кафе, транспорт» */
  hint?: ReactNode;
  answer?: ReactNode;
  /** Small unit after the answer: «в день», «кг» */
  unit?: string;
  /** The answer in full for screen readers: «414 ккал» */
  answerLabel?: string;
  /** Red answer */
  over?: boolean;
};

export function LineContent({
  icon: Icon,
  tint = 'muted',
  title,
  note,
  hint,
  answer,
  unit,
  answerLabel,
  over,
  arrow,
  heading: Name = 'span',
  low,
}: LineProps & {
  /** Arrow right after the name */
  arrow?: ReactNode;
  heading?: 'h2' | 'span';
  /** A low line has a lighter name */
  low?: boolean;
}) {
  return (
    <>
      {Icon && (
        <Icon
          className="group-data-tight/panel:narrow:hidden mx-px size-5 shrink-0"
          style={{ color: tintColor(tint) }}
          aria-hidden="true"
        />
      )}
      <span className="narrow:gap-2 flex min-w-0 flex-1 items-baseline gap-2.5 whitespace-nowrap">
        <Name
          className={cn(
            'text-body narrow:text-sm truncate',
            hint ? 'max-w-[70%] shrink-0' : 'min-w-0', // beside a hint the name keeps its letters
            low ? 'font-medium' : 'font-semibold group-data-lines/panel:font-medium',
          )}
        >
          {title}
        </Name>
        {note && <span className="text-note text-muted shrink-0">{note}</span>}
        {arrow}
        {(hint || answer !== undefined) && (
          <span
            className={cn('ml-auto flex items-baseline gap-1.5', hint ? 'min-w-0' : 'shrink-0')}
          >
            {hint && <span className="text-note text-muted min-w-0 truncate">{hint}</span>}
            {answer !== undefined && (
              <b
                className={cn(
                  'narrow:text-body shrink-0 text-base font-semibold',
                  over && 'text-danger',
                )}
              >
                {answerLabel && <span className="sr-only">{answerLabel}</span>}
                <span aria-hidden={answerLabel ? true : undefined}>
                  {answer}
                  {unit && <small className="text-note text-muted ml-1 font-normal">{unit}</small>}
                </span>
              </b>
            )}
          </span>
        )}
      </span>
    </>
  );
}

/**
 * A low line (46 px) that leads to another screen, with an arrow right. Several stand in one <Panel lines>.
 * The low line with an arrow down is <Fold> in the same panel.
 */
export function LowLine({
  to,
  onClick,
  ...line
}: LineProps & ({ to: string; onClick?: undefined } | { to?: undefined; onClick: () => void })) {
  const className =
    'active:bg-pressed narrow:gap-2 flex min-h-[46px] w-full items-center gap-3 px-3.5 text-left transition-colors duration-150';
  const content = (
    <>
      <LineContent {...line} low />
      <ChevronRight className="text-axis -ml-1 size-[18px] shrink-0" aria-hidden="true" />
    </>
  );
  return to === undefined ? (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  ) : (
    <Link to={to} className={className}>
      {content}
    </Link>
  );
}
