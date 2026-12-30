import type { ReactNode } from 'react';

/** The opening of a workspace's first page: what it is, and how things stand right now. */
export function PageHero({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="page-hero">
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  );
}
