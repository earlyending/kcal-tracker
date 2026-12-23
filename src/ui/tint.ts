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
  // a second category of the same kind is lighter: taxi beside transport, delivery beside cafes
  'cat-home-2',
  'cat-cafe-2',
  'cat-transport-2',
  'cat-health-2',
  'cat-clothes-2',
  'cat-gifts-2',
  'cat-subs-2',
  'cat-rest-2',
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
