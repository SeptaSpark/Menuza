import { toSections, type ScannedDish, type ScannedSection } from './dishes';
import { openPages, strip, toGrey } from './pages';
import type { ReadPage } from './readPage';
import { openReader } from './reader';

export interface CardDish extends Omit<ScannedDish, 'place' | 'page'> {
  /** The line on the card it was read from, as a small picture. */
  picture: string;
}
export interface CardSection extends Omit<ScannedSection, 'dishes'> { dishes: CardDish[] }
export type ScanStep = { step: 'loading' | 'reading'; share: number; page: number; pages: number };

/** A few odd lines without prices are not a menu. To correct them takes longer than a better photo. */
export function readable(sections: ScannedSection[]): ScannedSection[] {
  const dishes = sections.flatMap((section) => section.dishes);
  const priced = dishes.filter(({ price }) => price).length;
  return priced < 3 && priced < dishes.length / 2 ? [] : sections;
}

/** Reads the dishes from photos or a PDF of a menu card. Nothing leaves this device. */
export async function scanCard(files: File[], onStep: (step: ScanStep) => void, signal: AbortSignal): Promise<CardSection[]> {
  const makers = await openPages(files);
  const pages = makers.length;
  onStep({ step: 'loading', share: 0, page: 1, pages });
  const reader = await openReader((share) => onStep({ step: 'loading', share, page: 1, pages }), signal);
  try {
    const read: ReadPage[] = [];
    const pictures = new Map<string, string>();
    for (const [index, make] of makers.entries()) {
      onStep({ step: 'reading', share: 0, page: index + 1, pages });
      const canvas = await make();
      const page = await reader.read(toGrey(canvas), (share) => onStep({ step: 'reading', share, page: index + 1, pages }));
      for (const row of page.rows) pictures.set(`${index} ${row.x0} ${row.y0}`, strip(canvas, page, row));
      // Gives the memory back at once, which Safari otherwise does not.
      canvas.width = 0;
      read.push(page);
    }
    return readable(toSections(read)).map((section) => ({
      ...section,
      dishes: section.dishes.map(({ place, page, ...dish }) => ({ ...dish, picture: pictures.get(`${page} ${place.x0} ${place.y0}`) ?? '' })),
    }));
  } finally {
    reader.close();
  }
}
