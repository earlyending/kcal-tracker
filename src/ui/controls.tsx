import type { ReactNode } from 'react';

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
      className={`bg-surface border-border mb-4 rounded-xl border p-4 ${className}`}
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
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="bg-accent active:bg-accent-strong min-h-12 w-full rounded-xl px-4 font-semibold text-white disabled:opacity-50"
    >
      {children}
    </button>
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
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="border-border text-text min-h-12 w-full rounded-xl border px-4 disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | undefined;
  options: { value: T; title: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="bg-surface-2 flex gap-1 rounded-xl p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 rounded-lg px-2 text-sm ${
            value === o.value ? 'bg-accent font-semibold text-white' : 'text-muted'
          }`}
        >
          {o.title}
        </button>
      ))}
    </div>
  );
}

export function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-muted mb-1 block text-sm">
      {children}
    </label>
  );
}

export function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return <p className="text-danger mt-1 text-sm">{children}</p>;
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
        className={`bg-surface-2 min-h-12 w-full appearance-none rounded-xl border px-3 ${
          suffix ? 'pr-12' : ''
        } ${invalid ? 'border-danger' : 'border-border'}`}
      />
      {suffix && (
        <span className="text-muted pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
          {suffix}
        </span>
      )}
    </div>
  );
}

export function Warning({ children }: { children: ReactNode }) {
  return (
    <div
      role="note"
      className="mb-4 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-200"
    >
      {children}
    </div>
  );
}
