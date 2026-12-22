import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { Button } from './button';
import { inputClass } from './buttonVariants';
import { cn } from './cn';

/** shadcn/ui Card */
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

/** shadcn/ui Tabs look; semantically a radio group. */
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
  /** «sm»: a compact switch for secondary choices (period, range) */
  size?: 'default' | 'sm';
}) {
  return (
    <div role="radiogroup" aria-label={label} className="bg-surface-2 flex gap-1 rounded-full p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 rounded-full px-2 font-medium transition-colors duration-150',
            size === 'sm' ? 'min-h-9 text-[13px]' : 'min-h-10 text-sm',
            value === o.value ? 'bg-bg text-text' : 'text-muted active:text-text',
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
      className="relative flex h-11 w-[52px] shrink-0 items-center"
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex h-8 w-full items-center rounded-full border p-[3px] transition-colors duration-150',
          checked ? 'bg-accent border-accent' : 'bg-surface-2 border-input',
        )}
      >
        <span
          className={cn(
            'bg-text size-6 rounded-full transition-transform duration-150',
            checked && 'translate-x-5',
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

/** shadcn/ui Alert (warning tone) */
export function Warning({ children }: { children: ReactNode }) {
  return (
    <div role="note" className="surface-card mb-3 flex gap-3 rounded-xl p-3 text-sm">
      <CircleAlert className="text-warning mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

/** Thin progress bar (shadcn/ui Progress); `over` paints the overflow part. */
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
      className={cn('bg-surface-2 h-1.5 overflow-hidden rounded-full', className)}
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
