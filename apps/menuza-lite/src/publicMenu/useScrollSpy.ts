import { useCallback, useEffect, useRef, useState } from 'react';

export const sectionId = (categoryId: string) => `section-${categoryId}`;

export function scrollBehavior(): ScrollBehavior {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

/** Follows which category is being read, and scrolls to one on request. */
export function useScrollSpy(categoryIds: string[], enabled: boolean) {
  const [current, setCurrent] = useState<string | null>(null);
  // While a tab press is scrolling the page, the pressed tab stays selected. This also covers
  // short last categories, which can never reach the top of the screen.
  const jumping = useRef(false);
  const settle = useRef<number>(undefined);
  const key = categoryIds.join(' ');

  useEffect(() => {
    if (!enabled) return;
    const ids = key.split(' ').filter(Boolean);
    let frame = 0;
    const update = () => {
      frame = 0;
      let reading = ids[0] ?? null;
      for (const id of ids) {
        const element = document.getElementById(sectionId(id));
        if (!element) continue;
        // The CSS scroll margin is the height of the sticky bar, so both stay in step.
        const barHeight = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
        if (element.getBoundingClientRect().top <= barHeight + 24) reading = id;
      }
      const page = document.documentElement;
      if (window.scrollY > 0 && window.innerHeight + window.scrollY >= page.scrollHeight - 2) reading = ids.at(-1) ?? reading;
      setCurrent(reading);
    };
    const onScroll = () => {
      if (jumping.current) {
        window.clearTimeout(settle.current);
        settle.current = window.setTimeout(() => (jumping.current = false), 150);
      } else if (!frame) frame = requestAnimationFrame(update);
    };
    // The page may have changed under the reader: another view, or a filter.
    frame = requestAnimationFrame(update);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(settle.current);
      jumping.current = false;
      cancelAnimationFrame(frame);
    };
  }, [key, enabled]);

  const jumpTo = useCallback((id: string) => {
    const section = document.getElementById(sectionId(id));
    if (!section) return;
    setCurrent(id);
    jumping.current = true;
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => (jumping.current = false), 300);
    section.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    section.querySelector('h2')?.focus({ preventScroll: true });
  }, []);

  return { current: current && categoryIds.includes(current) ? current : (categoryIds[0] ?? null), jumpTo };
}
