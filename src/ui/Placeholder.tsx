import type { ReactNode } from 'react';

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="mb-4 text-[28px] leading-tight font-bold tracking-tight">{children}</h1>;
}
