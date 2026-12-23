import type { CSSProperties, ReactNode } from 'react';

type GlyphProps = { className?: string; style?: CSSProperties; 'aria-hidden'?: boolean | 'true' };

/** Drawn by hand on the grid of lucide: it has no signs of these coins. */
function Glyph({ children, className = '', ...props }: GlyphProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`lucide ${className}`}
      {...props}
    >
      {children}
    </svg>
  );
}

export const Tether = (props: GlyphProps) => (
  <Glyph {...props}>
    <circle cx="12" cy="12" r="10" />
    <path d="M8 7.5h8" />
    <path d="M12 7.5v9.5" />
    <path d="M12 10.6c-3 0-5 .6-5 1.5s2 1.5 5 1.5 5-.6 5-1.5-2-1.5-5-1.5" />
  </Glyph>
);

export const Ether = (props: GlyphProps) => (
  <Glyph {...props}>
    <path d="m12 2 6.5 10.2L12 16l-6.5-3.8z" />
    <path d="m5.5 12.2 6.5-2.9 6.5 2.9" />
    <path d="M6.5 16 12 22l5.5-6" />
  </Glyph>
);
