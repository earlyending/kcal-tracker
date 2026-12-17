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
      className={cn('surface-card mb-3 rounded-2xl p-4', className)}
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
    <div
      role="radiogroup"
      aria-label={label}
      className="flex gap-1 rounded-xl border border-white/[0.06] bg-black/30 p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 rounded-lg px-2 font-medium transition-all duration-200',
            size === 'sm' ? 'min-h-8 text-[13px]' : 'min-h-10 text-sm',
            value === o.value
              ? 'bg-surface-2 text-text shadow-sm ring-1 ring-white/[0.08]'
              : 'text-muted active:text-text',
          )}
        >
          {o.title}
        </button>
      ))}
    </div>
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
        className={cn(inputClass(invalid), suffix && 'pr-12')}
      />
      {suffix && (
        <span className="text-muted pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
          {suffix}
        </span>
      )}
    </div>
  );
}

/** shadcn/ui Alert (warning tone) */
export function Warning({ children }: { children: ReactNode }) {
  return (
    <div
      role="note"
      className="mb-3 flex gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/[0.08] p-3 text-sm text-amber-100"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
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
      className={cn('h-1.5 overflow-hidden rounded-full bg-white/[0.07]', className)}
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
