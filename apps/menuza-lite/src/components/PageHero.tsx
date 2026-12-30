import type { ReactNode } from 'react';
import { Kolam } from './Kolam';

/** The coloured banner at the top of a workspace's first page. */
export function PageHero({ overline, title, pictures = [], children }: { overline?: string; title: string; pictures?: string[]; children: ReactNode }) {
  return (
    <header className="page-hero">
      <Kolam />
      {overline && <p className="page-hero-overline">{overline}</p>}
      <h1>{title}</h1>
      <p>{children}</p>
      {pictures.length > 0 && <span className="page-hero-pictures" aria-hidden="true">{pictures.map((url) => <img key={url} src={url} alt="" />)}</span>}
    </header>
  );
}
