import type { ReactNode } from 'react';

export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-title narrow:text-[22px] mb-3 font-semibold tracking-[-0.01em]">
      {children}
    </h1>
  );
}
