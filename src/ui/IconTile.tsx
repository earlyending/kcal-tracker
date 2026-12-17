import type { LucideIcon } from 'lucide-react';
import { cn } from './cn';
import type { Tone } from './tones';

/**
 * Category colours (DESIGN.md «Icon tile»): each section has its own hue so it is found at a glance.
 * Flat tint + coloured icon; no gradient, glow or filled icon. Icon contrast ≥ 3:1 on the tile.
 */

const TONE: Record<Tone, string> = {
  amber: 'bg-amber-400/15 text-amber-300',
  orange: 'bg-orange-400/15 text-orange-300',
  indigo: 'bg-indigo-400/15 text-indigo-300',
  emerald: 'bg-emerald-400/15 text-emerald-300',
  sky: 'bg-sky-400/15 text-sky-300',
  violet: 'bg-violet-400/15 text-violet-300',
  blue: 'bg-accent/15 text-accent',
  rose: 'bg-rose-400/15 text-rose-300',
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
