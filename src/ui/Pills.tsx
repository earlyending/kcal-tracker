import { Children, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from './cn';

/** Equal pills, three in a row; two share the row, a single one keeps its own width. */
export function Pills({ children, label }: { children: ReactNode; label?: string }) {
  const count = Children.toArray(children).length;
  return (
    <div
      role={label ? 'group' : undefined}
      aria-label={label}
      className={
        count < 3
          ? cn('flex gap-2', count === 2 && '*:flex-auto')
          : 'narrow:grid-cols-[1.2fr_1fr_1fr] narrow:gap-1.5 grid grid-cols-3 gap-2 *:px-0'
      }
    >
      {children}
    </div>
  );
}

/** A quiet button of a tray, 44 px. Deleting is red and never comes to rest under the finger. */
export function Pill({
  children,
  to,
  onClick,
  type = 'button',
  danger,
  pressed,
  disabled,
  label,
}: {
  children: ReactNode;
  to?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  danger?: boolean;
  /** One of several choices (a period) */
  pressed?: boolean;
  disabled?: boolean;
  /** Full name when the word on it is short: «Копировать на другую дату» */
  label?: string;
}) {
  const className = cn(
    'border-edge-tray active:bg-edge narrow:text-note inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-3.5 text-center text-sm font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-40',
    danger && 'text-danger',
    pressed && 'bg-edge',
  );
  if (to !== undefined) {
    return (
      <Link to={to} className={className} aria-label={label} onClick={onClick}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={className}
      aria-label={label}
      aria-pressed={pressed}
      data-red={danger ? '' : undefined}
    >
      {children}
    </button>
  );
}
