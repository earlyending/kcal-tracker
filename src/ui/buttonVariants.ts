import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

/** shadcn/ui button styles, sized for a thumb (min 44 px). */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all duration-150 select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-b from-primary-hover to-primary text-white shadow-[inset_0_1px_0_0_rgb(255_255_255/0.14),0_4px_14px_-4px_rgb(43_74_168/0.7)] active:brightness-110',
        secondary:
          'bg-surface-2 text-text ring-1 ring-white/[0.05] ring-inset active:bg-surface-2/80',
        outline: 'bg-surface text-text border border-white/[0.1] active:bg-surface-2',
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
    'placeholder:text-muted/85 min-h-12 w-full appearance-none rounded-xl border bg-black/25 px-3.5 transition-[border-color,box-shadow] outline-none focus:border-accent focus:ring-3 focus:ring-accent/15',
    invalid ? 'border-danger' : 'border-white/[0.1]',
  );
