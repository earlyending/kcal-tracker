import type { ReactNode } from 'react';
import { cn } from './cn';
import type { Icon } from './icon';

/** The parts of a section, the first line of its screens (48 px): a line under the open one, round buttons at the right. */
export function HeadTabs<T extends string>({
  label,
  value,
  options,
  onChange,
  aside,
}: {
  label: string;
  value: T;
  options: readonly { value: T; title: string; icon: Icon }[];
  onChange: (value: T) => void;
  aside?: ReactNode;
}) {
  return (
    <div className="border-border relative -mx-4 mb-3 flex items-center border-b pr-1.5 pl-4">
      <div role="radiogroup" aria-label={label} className="mr-auto flex gap-3.5">
        {options.map(({ value: v, title, icon: TabIcon }) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={v === value}
            onClick={() => onChange(v)}
            className={cn(
              'text-body relative flex h-12 min-w-11 items-center justify-center gap-[5px] font-medium whitespace-nowrap transition-colors duration-150',
              v === value
                ? 'text-text after:bg-text after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full'
                : 'text-muted active:text-text',
            )}
          >
            <TabIcon className="narrow:hidden size-[18px]" aria-hidden="true" />
            {title}
          </button>
        ))}
      </div>
      {aside}
    </div>
  );
}
