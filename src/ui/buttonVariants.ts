import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

/** shadcn/ui button styles, sized for a thumb (min 44 px). */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-white shadow-xs active:bg-primary-hover',
        secondary: 'bg-surface-2 text-text active:bg-surface-2/80',
        outline: 'border-input bg-surface text-text border shadow-xs active:bg-surface-2',
        ghost: 'text-text active:bg-surface-2',
        destructive: 'bg-danger/15 text-danger active:bg-danger/25',
        link: 'text-accent underline-offset-4 active:underline',
      },
      size: {
        default: 'min-h-11 px-4',
        lg: 'min-h-12 px-5 text-base',
        sm: 'min-h-9 rounded-md px-3',
        icon: 'size-11',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;

/** shadcn/ui Input look (shared by TextInput and the few raw inputs). */
export const inputClass = (invalid?: boolean) =>
  cn(
    'bg-surface-2/50 placeholder:text-muted/70 min-h-12 w-full appearance-none rounded-lg border px-3 transition-colors outline-none focus:border-accent',
    invalid ? 'border-danger' : 'border-input',
  );
