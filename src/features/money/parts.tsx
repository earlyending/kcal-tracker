import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '../../ui/cn';
import type { Icon } from '../../ui/icon';
import { tintColor, type Tint } from '../../ui/tint';

const ROW =
  'narrow:gap-2 flex min-h-[50px] w-full items-center gap-3 px-3.5 py-[5px] text-left transition-colors duration-150';

/**
 * A record of money: icon, name, a quiet line below it, the sum at the right edge. An operation, an account,
 * a source of income. No arrow at the end: arrows lead to other screens, records just open.
 */
export function RecordRow({
  icon: Glyph,
  tint = 'muted',
  title,
  hidden,
  note,
  sum,
  tone,
  to,
  onClick,
  inTray,
  bare,
}: {
  icon?: Icon;
  tint?: Tint;
  title: ReactNode;
  /** For screen readers only: what the icon says */
  hidden?: string;
  note?: ReactNode;
  sum?: ReactNode;
  /** Income is green, own transfers are quiet */
  tone?: 'in' | 'quiet' | undefined;
  to?: string;
  onClick?: () => void;
  /** On the lighter ground of a tray */
  inTray?: boolean;
  /** Without the padding of a panel (the list of an open category) */
  bare?: boolean;
}) {
  const className = cn(
    ROW,
    inTray ? 'active:bg-raised' : 'active:bg-pressed',
    bare && 'min-h-11 px-0',
  );
  const content = (
    <>
      {Glyph && (
        <Glyph
          className="mx-px size-5 shrink-0"
          style={{ color: tintColor(tint) }}
          aria-hidden="true"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="text-body narrow:text-sm block leading-[1.3] font-medium wrap-anywhere">
          {title}
        </span>
        {(note || hidden) && (
          <span className="text-note text-muted block text-pretty wrap-anywhere">
            {hidden && <span className="sr-only">{hidden}, </span>}
            {note}
          </span>
        )}
      </span>
      {sum !== undefined && (
        <b
          className={cn(
            'narrow:text-body shrink-0 text-base font-semibold whitespace-nowrap',
            tone === 'in' && 'text-ok',
            tone === 'quiet' && 'text-muted font-medium',
          )}
        >
          {sum}
        </b>
      )}
    </>
  );
  if (to !== undefined) {
    return (
      <Link to={to} onClick={onClick} className={className}>
        {content}
      </Link>
    );
  }
  return onClick ? (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  ) : (
    <div className={cn(ROW, bare && 'min-h-11 px-0')}>{content}</div>
  );
}

/** A list in a tray runs from edge to edge. */
export function TrayList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ul
      className={cn(
        'divide-border border-border -mx-3.5 divide-y border-t first:-mt-2.5 first:border-t-0 last:-mb-3',
        className,
      )}
    >
      {children}
    </ul>
  );
}

/** Names and numbers without lines between them: the week, what a file changes, an operation. */
export function Facts({
  rows,
}: {
  rows: readonly (readonly [name: string, value: ReactNode] | false | undefined)[];
}) {
  return (
    <dl>
      {rows.map(
        (row) =>
          row && (
            <div key={row[0]} className="flex justify-between gap-4 py-[7px]">
              <dt className="text-muted text-body shrink-0 narrow:text-sm">{row[0]}</dt>
              <dd className="text-body min-w-0 text-right font-medium wrap-anywhere">{row[1]}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

const LINK =
  'text-accent inline-flex min-h-11 items-center gap-1 rounded-full text-sm font-medium active:opacity-70';

/** The quiet blue words that open more: «Все 46 операций». */
export function TextLink({
  children,
  to,
  onClick,
  arrow,
  className,
}: {
  children: ReactNode;
  to?: string;
  onClick?: () => void;
  arrow?: boolean;
  className?: string;
}) {
  const content = (
    <>
      {children}
      {arrow && <ChevronRight className="size-4 shrink-0" aria-hidden="true" />}
    </>
  );
  return to === undefined ? (
    <button type="button" onClick={onClick} className={cn(LINK, className)}>
      {content}
    </button>
  ) : (
    <Link to={to} onClick={onClick} className={cn(LINK, className)}>
      {content}
    </Link>
  );
}

/** The last line of a panel: «Все 46 операций», «Ещё 2 категории». */
export function PanelFoot({ children }: { children: ReactNode }) {
  return <div className="flex min-h-11 items-center px-3.5">{children}</div>;
}

/** What is not as usual under an answer: an operation without a rate, an account without data. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="note" className="text-warning text-sm text-pretty">
      {children}
    </p>
  );
}

/** Panels of a screen, 10 px apart. */
export function Stack({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-2.5', className)}>{children}</div>;
}

/** A sum to type, 44 px, the currency inside. The word before it or `label` says what it is. */
export function SumField({
  id,
  label,
  value,
  onChange,
  onFocus,
  onBlur,
  suffix,
  placeholder,
  readOnly,
  invalid,
  className,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  suffix: string;
  placeholder?: string;
  readOnly?: boolean;
  invalid?: boolean;
  className?: string;
}) {
  return (
    <label
      className={cn(
        'bg-bg flex h-11 min-w-0 items-center gap-1 rounded-full border px-3.5 transition-[border-color] duration-150',
        invalid ? 'border-danger' : 'border-edge-tray',
        !readOnly && 'focus-within:border-ring focus-within:ring-ring focus-within:ring-1',
        className,
      )}
    >
      <input
        id={id}
        inputMode="decimal"
        enterKeyHint="done"
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        placeholder={placeholder}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => {
          if (readOnly) return;
          if (onFocus) onFocus();
          else e.currentTarget.select();
        }}
        onBlur={onBlur}
        onKeyDown={(e) => {
          // without a form «Готово» ends the typing: the keyboard goes, the sum is saved
          if (e.key === 'Enter' && onBlur) e.currentTarget.blur();
        }}
        className={cn(
          'placeholder:text-axis h-full w-full min-w-0 bg-transparent text-right font-semibold outline-none! placeholder:font-normal',
          readOnly && 'text-muted',
        )}
      />
      <span className="text-muted">{suffix}</span>
    </label>
  );
}
