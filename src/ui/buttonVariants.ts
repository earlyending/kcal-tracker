import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

/** Buttons (DESIGN.md): fully round, 44 px, grey; pressed is one step lighter, nothing moves.
 * At 320 px a long name takes two lines instead of leaving the button. */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap narrow:py-1 narrow:leading-tight narrow:whitespace-normal transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        default: 'bg-raised text-text active:bg-edge',
        secondary: 'bg-raised text-text border-edge active:bg-edge border',
        outline: 'border-edge text-text active:bg-edge border',
        ghost: 'text-text active:bg-raised',
        destructive: 'border-edge text-danger active:bg-edge border',
        link: 'text-accent underline-offset-4 active:underline',
      },
      size: {
        default: 'narrow:px-3 min-h-11 px-5 text-base',
        lg: 'narrow:px-3 min-h-11 px-5 text-base',
        sm: 'min-h-11 px-3.5 text-sm',
        icon: 'size-11',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;

/** One look for every field (TextInput and the few raw inputs). */
export const inputClass = (invalid?: boolean) =>
  cn(
    'placeholder:text-axis bg-bg focus:border-ring focus:ring-ring min-h-11 w-full appearance-none rounded-full border px-4 transition-[border-color,box-shadow] duration-150 outline-none focus:ring-1',
    invalid ? 'border-danger' : 'border-edge',
  );
