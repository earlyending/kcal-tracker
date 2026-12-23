/*
 * The five drawings of the bottom bar, own work on a 24 grid with one line weight (1.7), shown at 26 px.
 * At rest an outline; `filled` is the same shape in one colour, its inner lines are cut out in the page colour.
 */
import type { ReactNode } from 'react';

type BarIconProps = { filled: boolean };

function Drawing({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-[26px]"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const shape = (filled: boolean) => (filled ? 'currentColor' : 'none');
const inner = (filled: boolean) => (filled ? 'var(--color-bg)' : 'currentColor');

export function DiaryIcon({ filled }: BarIconProps) {
  return (
    <Drawing>
      <path
        fill={shape(filled)}
        d="M12 6.3C10.3 4.9 8.2 4.2 5.2 4.2 4 4.2 3 5.1 3 6.3v10.3c0 1.2.9 2.1 2.1 2.1 3 0 5.2.6 6.9 2 1.7-1.4 3.9-2 6.9-2 1.2 0 2.1-.9 2.1-2.1V6.3c0-1.2-1-2.1-2.2-2.1-3 0-5.1.7-6.8 2.1Z"
      />
      <path stroke={inner(filled)} d={filled ? 'M12 7v13' : 'M12 6.3v14.4'} />
    </Drawing>
  );
}

export function StatsIcon({ filled }: BarIconProps) {
  return (
    <Drawing>
      <g fill={shape(filled)}>
        <rect x="2.9" y="12.4" width="3.9" height="8.3" rx="1.95" />
        <rect x="10.05" y="3.3" width="3.9" height="17.4" rx="1.95" />
        <rect x="17.2" y="8" width="3.9" height="12.7" rx="1.95" />
      </g>
    </Drawing>
  );
}

export function MoneyIcon({ filled }: BarIconProps) {
  return (
    <Drawing>
      <circle fill={shape(filled)} cx="12" cy="12" r="8.9" />
      <path stroke={inner(filled)} d="M10.2 16.8V7.3h2.9a2.7 2.7 0 0 1 0 5.4H8.4M8.4 14.9h4.3" />
    </Drawing>
  );
}

export function ProfileIcon({ filled }: BarIconProps) {
  return (
    <Drawing>
      <g fill={shape(filled)}>
        <circle cx="12" cy="7.2" r="4" />
        <path d="M4 18.9c.6-2.9 3.7-4.5 8-4.5s7.4 1.6 8 4.5c.2 1-.5 1.8-1.6 1.8H5.6c-1.1 0-1.8-.8-1.6-1.8Z" />
      </g>
    </Drawing>
  );
}

/** «Добавить», the most frequent action: a blue disc, the same on every screen. */
export function AddIcon() {
  return (
    <span className="bg-accent text-ink group-active:bg-asset-usd -mb-0.5 flex size-[34px] items-center justify-center rounded-full transition-colors duration-150">
      <svg
        viewBox="0 0 24 24"
        className="size-[22px]"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M5 12h14M12 5v14" />
      </svg>
    </span>
  );
}
