import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

/** shadcn/ui button styles (DESIGN.md «Button»): iOS 26-like capsules, min 44 px, flat (no shadows). */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-on-primary active:bg-primary-hover',
        secondary: 'bg-surface-2 text-text active:bg-surface-2/70',
        outline: 'border-input bg-bg text-text active:bg-surface-2 border',
        ghost: 'text-text active:bg-surface-2',
        destructive: 'bg-danger/15 text-danger active:bg-danger/25',
        link: 'text-accent underline-offset-4 active:underline',
      },
      size: {
        default: 'min-h-11 px-5',
        lg: 'min-h-12 px-5 text-base',
        sm: 'min-h-9 px-3.5',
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
    'placeholder:text-muted/85 bg-bg min-h-12 w-full appearance-none rounded-full border px-4.5 transition-[border-color,box-shadow] outline-none focus:border-ring focus:ring-3 focus:ring-ring/20',
    invalid ? 'border-danger' : 'border-input',
  );
