import type { ReactNode } from 'react';

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="mb-4 text-2xl font-semibold tracking-tight">{children}</h1>;
}

export function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <section>
      <PageTitle>{title}</PageTitle>
      <div className="bg-surface border-border rounded-xl border p-4">
        <p className="text-muted">Скоро. {text}</p>
      </div>
    </section>
  );
}
