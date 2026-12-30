import type { CSSProperties } from 'react';

/** A small square picture beside a name: one picture, two side by side, or the first letter when there is none. */
export function Thumb({ name, pictures = [], colour }: { name: string; pictures?: (string | null)[]; colour?: string }) {
  const shown = pictures.filter((url) => url !== null).slice(0, 2);
  return (
    <span className="thumb" style={colour ? { '--thumb': colour } as CSSProperties : undefined} aria-hidden="true">
      {shown.length ? shown.map((url, index) => <img key={index} src={url} alt="" loading="lazy" />) : [...name.trim()][0]?.toUpperCase()}
    </span>
  );
}
