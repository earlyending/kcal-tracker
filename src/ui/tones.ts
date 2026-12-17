/** Category colours (DESIGN.md «Icon tile»): one fixed hue per section. */
export type Tone = 'amber' | 'orange' | 'indigo' | 'emerald' | 'sky' | 'violet' | 'blue' | 'rose';

/** Text colour of a tone, for small inline icons without a tile. */
export const TONE_TEXT: Record<Tone, string> = {
  amber: 'text-amber-300',
  orange: 'text-orange-300',
  indigo: 'text-indigo-300',
  emerald: 'text-emerald-300',
  sky: 'text-sky-300',
  violet: 'text-violet-300',
  blue: 'text-accent',
  rose: 'text-rose-300',
};
