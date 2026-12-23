import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { Button } from './button';
import { inputClass } from './buttonVariants';
import { cn } from './cn';

/** The box of screens that are not rebuilt yet; new screens take <Panel>. */
export function Card({
  children,
  className = '',
  noDaySwipe,
}: {
  children: ReactNode;
  className?: string;
  /** Diary: swipes inside this card never change the day */
  noDaySwipe?: boolean;
}) {
  return (
    <section
      className={cn('surface-card mb-3 rounded-xl p-4', className)}
      data-no-day-swipe={noDaySwipe ? '' : undefined}
    >
      {children}
    </section>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  return (
    <Button type={type} onClick={onClick} disabled={disabled} size="lg" block>
      {children}
    </Button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button variant="outline" size="lg" block onClick={onClick} disabled={disabled}>
      {children}
    </Button>
  );
}

/**
 * A choice of one; semantically a radio group. The chosen word stands on a raised pill.
 * Every option is 44 px high, the pill is drawn a little smaller inside.
 */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'default',
}: {
  label: string;
  value: T | undefined;
  options: { value: T; title: string }[];
  onChange: (value: T) => void;
  /** «sm»: without a frame, for secondary choices (period, range) */
  size?: 'default' | 'sm';
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('flex rounded-full', size === 'default' && 'border-border border')}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'narrow:flex-auto narrow:px-1.5 relative isolate min-h-11 flex-1 rounded-full px-2 text-sm font-medium transition-colors duration-150',
            'before:absolute before:-z-10 before:rounded-full before:border before:transition-colors before:duration-150',
            size === 'sm'
              ? 'narrow:text-note before:inset-x-0.5 before:inset-y-1.5'
              : 'before:inset-[3px]',
            value === o.value
              ? 'text-text before:border-edge before:bg-raised'
              : 'text-muted active:text-text before:border-transparent',
          )}
        >
          {o.title}
        </button>
      ))}
    </div>
  );
}

/** On/off choice that applies at once. The label is a <label htmlFor={id}> next to it. */
export function Switch({
  id,
  checked,
  onChange,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="relative flex h-11 w-[50px] shrink-0 items-center"
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex h-[30px] w-[50px] items-center rounded-full border p-[3px] transition-colors duration-150',
          checked ? 'bg-text border-text' : 'bg-raised border-edge',
        )}
      >
        <span
          className={cn(
            'size-[22px] rounded-full transition duration-150',
            checked ? 'bg-bg translate-x-5' : 'bg-muted',
          )}
        />
      </span>
    </button>
  );
}

export function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">
      {children}
    </label>
  );
}

export function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return <p className="text-danger mt-1.5 text-sm">{children}</p>;
}

export function TextInput({
  id,
  value,
  onChange,
  inputMode,
  type = 'text',
  placeholder,
  suffix,
  max,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: 'numeric' | 'decimal';
  type?: 'text' | 'date';
  placeholder?: string;
  suffix?: string;
  max?: string;
  invalid?: boolean;
}) {
  return (
    <div className="relative">
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        autoComplete="off"
        value={value}
        max={max}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(inputClass(invalid), suffix && 'pr-14')}
      />
      {suffix && (
        <span className="text-muted pointer-events-none absolute top-1/2 right-4.5 -translate-y-1/2">
          {suffix}
        </span>
      )}
    </div>
  );
}

/** A quiet warning: yellow icon, plain words. */
export function Warning({ children }: { children: ReactNode }) {
  return (
    <div role="note" className="surface-card mb-3 flex gap-3 rounded-xl p-3 text-sm">
      <CircleAlert className="text-warning mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

/** Thin progress bar of screens that are not rebuilt yet; new screens take <Segments>. */
export function ProgressBar({
  value,
  max,
  label,
  className,
  color = 'bg-chart',
}: {
  value: number;
  max: number;
  label: string;
  className?: string;
  /** Tailwind bg class of the filled part (red is used automatically when over) */
  color?: string;
}) {
  const share = max > 0 ? value / max : 0;
  const over = share > 1;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      className={cn('bg-segment h-1.5 overflow-hidden rounded-full', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500',
          over ? 'bg-danger' : color,
        )}
        style={{ width: `${Math.min(100, Math.max(0, share * 100))}%` }}
      />
    </div>
  );
}
