/** Section colours of screens that are not rebuilt yet; new parts take a Tint (tint.ts). */
export type Tone = 'amber' | 'orange' | 'indigo' | 'emerald' | 'sky' | 'violet' | 'blue' | 'rose';

/** Text colour of a tone, for small inline icons without a tile. */
export const TONE_TEXT: Record<Tone, string> = {
  amber: 'text-breakfast',
  orange: 'text-lunch',
  indigo: 'text-dinner',
  emerald: 'text-snack',
  sky: 'text-water',
  violet: 'text-vitamin',
  blue: 'text-accent',
  rose: 'text-move',
};
