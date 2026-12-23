import { Search } from 'lucide-react';
import type { ReactNode } from 'react';

/** The search of a list, 48 px, with one round button at its right end if there is one. */
export function SearchField({
  label,
  placeholder,
  value,
  onChange,
  aside,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  aside?: ReactNode;
}) {
  return (
    <div className="border-edge bg-surface focus-within:border-accent flex h-12 items-center gap-2.5 rounded-full border pr-0.5 pl-4">
      <Search className="text-muted size-5 shrink-0" aria-hidden="true" />
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // «Искать»: the list is there already, the keyboard goes
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="placeholder:text-muted h-full min-w-0 flex-1 bg-transparent text-base outline-none!"
      />
      {aside}
    </div>
  );
}
