import type { LucideIcon } from 'lucide-react';
import { cn } from './cn';
import type { Tone } from './tones';

/**
 * Section icon of screens that are not rebuilt yet, already in the colours of the new design.
 * The new parts draw a thin coloured icon without a tile (Line.tsx).
 */

const TONE: Record<Tone, string> = {
  amber: 'bg-breakfast/15 text-breakfast',
  orange: 'bg-lunch/15 text-lunch',
  indigo: 'bg-dinner/15 text-dinner',
  emerald: 'bg-snack/15 text-snack',
  sky: 'bg-water/15 text-water',
  violet: 'bg-vitamin/15 text-vitamin',
  blue: 'bg-accent/15 text-accent',
  rose: 'bg-move/15 text-move',
};

export function IconTile({
  icon: Icon,
  tone,
  size = 'md',
  className,
}: {
  icon: LucideIcon;
  tone: Tone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center',
        size === 'sm' && 'size-8 rounded-[9px]',
        size === 'md' && 'size-9 rounded-[10px]',
        size === 'lg' && 'size-14 rounded-xl',
        TONE[tone],
        className,
      )}
    >
      <Icon className={size === 'lg' ? 'size-7' : 'size-[18px]'} />
    </span>
  );
}
