import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from './cn';
import type { Icon } from './icon';
import { Key } from './Segments';
import { tintColor, type Tint } from './tint';

/** Equal cells, the legend of the main row above them: four at most. Stands in `cells` of <Answer>. */
export function Cells({ children, named }: { children: ReactNode; named?: boolean }) {
  return (
    <div
      className={cn(
        'divide-border grid grid-flow-col divide-x',
        named ? 'auto-cols-[minmax(0,1fr)]' : 'auto-cols-[minmax(max-content,1fr)]',
      )}
    >
      {children}
    </div>
  );
}

/** Icon (or a small square of the colour) and number; `name` below it only if no list names the things. */
export function Cell({
  icon: Icon,
  tint,
  value,
  name,
  to,
  onClick,
  disabled,
  label,
}: {
  icon?: Icon;
  tint: Tint;
  /** «0» and «0 %» are written quietly */
  value: string;
  name?: string;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  /** What the cell says and does: «Обед, 592 ккал. Показать записи» */
  label?: string;
}) {
  const nothing = !/[1-9]/.test(value);
  const className = cn(
    'narrow:gap-1 narrow:px-1.5 flex w-full min-w-0 items-center gap-[7px] pr-2 pl-3 text-left whitespace-nowrap first:pl-3.5 narrow:first:pl-1.5',
    name ? 'h-[58px] flex-wrap content-center gap-y-px' : 'h-11',
    (to !== undefined || onClick) && 'active:bg-pressed transition-colors duration-150',
  );
  const content = (
    <>
      {Icon ? (
        <Icon
          className="narrow:size-[18px] size-5 shrink-0"
          style={{ color: tintColor(tint) }}
          aria-hidden="true"
        />
      ) : (
        <Key tint={tint} />
      )}
      <span
        className={cn(
          'narrow:text-body narrow:tracking-tight text-base tracking-[-0.02em]',
          nothing ? 'text-axis' : 'font-semibold',
        )}
      >
        {value}
      </span>
      {name && (
        <span className="text-note text-muted narrow:text-xs narrow:tracking-tight w-full truncate leading-[17px]">
          {name}
        </span>
      )}
    </>
  );
  if (to !== undefined) {
    return (
      <Link to={to} className={className} aria-label={label}>
        {content}
      </Link>
    );
  }
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={className}
      aria-label={label}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

/** The same line as a choice of one, with icon and name (the meal). At 320 px the icons go. */
export function ChoiceCells<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | undefined;
  options: readonly { value: T; title: string; icon: Icon; tint: Tint }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="panel surface-card divide-border grid auto-cols-fr grid-flow-col divide-x overflow-clip rounded-xl"
    >
      {options.map(({ value: v, title, icon: Icon, tint }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn(
            'relative flex h-11 min-w-0 items-center justify-center gap-1.5 px-1 text-sm font-medium whitespace-nowrap transition-colors duration-150',
            value === v
              ? 'bg-raised text-text after:bg-text after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full'
              : 'text-muted active:text-text',
          )}
        >
          <Icon
            className="narrow:hidden size-5 min-w-0 shrink"
            style={{ color: tintColor(tint) }}
            aria-hidden="true"
          />
          {title}
        </button>
      ))}
    </div>
  );
}
