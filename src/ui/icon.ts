import type { ComponentType, CSSProperties } from 'react';

/** A lucide icon or an own drawing on the same 24 grid. */
export type Icon = ComponentType<{
  className?: string;
  style?: CSSProperties;
  'aria-hidden'?: boolean | 'true';
}>;
