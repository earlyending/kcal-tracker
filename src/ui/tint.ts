/** The colours of things. One colour is one thing on every screen: segments, icon and cell share it. */
export const TINTS = [
  'breakfast',
  'lunch',
  'snack',
  'dinner',
  'protein',
  'fat',
  'carbs',
  'water',
  'move',
  'vitamin',
  'cat-home',
  'cat-food',
  'cat-cafe',
  'cat-transport',
  'cat-health',
  'cat-clothes',
  'cat-gifts',
  'cat-subs',
  'cat-rest',
  'asset-rub',
  'asset-usd',
  'asset-usdt',
  'asset-btc',
  'asset-eth',
  'spent',
  'accent',
  'ok',
  'warning',
  'danger',
  'muted',
] as const;

export type Tint = (typeof TINTS)[number];

/** CSS value of a tint, for inline styles: the names are chosen at run time. */
export const tintColor = (tint: Tint) => `var(--color-${tint})`;
