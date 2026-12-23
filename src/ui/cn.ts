import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Our own text sizes (src/index.css): without this list `text-note text-muted` would count as two colours.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['note', 'body', 'figure', 'title'] } },
});

/** shadcn/ui helper: joins classes and lets later Tailwind classes win over earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
