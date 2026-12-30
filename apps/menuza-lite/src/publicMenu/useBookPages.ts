import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import type { Language } from '../types';
import type { MenuSection } from './menuModel';

/** Where each page of a category starts, counting its combos and dishes from 0. */
export type PageStarts = Readonly<Record<string, readonly number[]>>;

/** Fills one page after another. A dish taller than a page has one to itself, where it scrolls. */
export function splitIntoPages(heights: readonly number[], room: number): number[] {
  const starts = [0];
  let used = 0;
  heights.forEach((height, index) => {
    if (used > 0 && used + height > room) {
      starts.push(index);
      used = 0;
    }
    used += height;
  });
  return starts;
}

/**
 * Splits every category into pages that need no scrolling, from the real size of its dishes.
 * While `measuring`, the caller draws all sections once inside [data-measure]; they are gone again before the screen is painted.
 */
export function useBookPages(stage: RefObject<HTMLElement | null>, sections: MenuSection[], language: Language): { starts: PageStarts; measuring: boolean } {
  const [size, setSize] = useState('');
  const [fonts, setFonts] = useState(0);
  const [done, setDone] = useState<{ sections: MenuSection[]; language: Language; size: string; fonts: number; starts: PageStarts } | null>(null);
  const measuring = !done || done.sections !== sections || done.language !== language || done.size !== size || done.fonts !== fonts;

  useEffect(() => {
    const element = stage.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setSize(`${element.clientWidth} ${element.clientHeight}`));
    observer.observe(element);
    return () => observer.disconnect();
  }, [stage]);
  // Letters change size once the menu's own fonts have arrived. The Tamil ones are only asked for when Tamil is shown.
  useEffect(() => {
    const arrived = () => setFonts((count) => count + 1);
    document.fonts?.addEventListener('loadingdone', arrived);
    return () => document.fonts?.removeEventListener('loadingdone', arrived);
  }, []);

  useLayoutEffect(() => {
    if (!measuring) return;
    const starts: Record<string, number[]> = {};
    for (const page of stage.current?.querySelectorAll<HTMLElement>('[data-measure]') ?? []) {
      const room = page.querySelector('.pm-page-body')?.clientHeight ?? 0;
      const heights = [...page.querySelectorAll<HTMLElement>('.pm-dish')].map((dish) => dish.offsetHeight + 1);
      starts[page.dataset.measure ?? ''] = room > 0 ? splitIntoPages(heights, room) : [0];
    }
    setDone({ sections, language, size, fonts, starts });
  }, [measuring, sections, language, size, fonts, stage]);

  return { starts: done?.starts ?? {}, measuring };
}
