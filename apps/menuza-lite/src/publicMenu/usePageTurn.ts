import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { liftPage, type PageSheet } from './pageSheet';
import type { PageStarts } from './useBookPages';

/** Turns pages like paper, whether a button, a key, a tab or a finger asks for it. */
export function usePageTurn(stage: RefObject<HTMLElement | null>, page: number, starts: PageStarts) {
  const holder = useRef<HTMLDivElement>(null);
  const sheet = useRef<PageSheet | null>(null);
  const before = useRef({ page, starts });

  const lift = (from: number, to: number) => {
    sheet.current?.finish();
    if (!stage.current || !holder.current) return;
    // A jump over several pages turns them as one: the first page in front and the last one behind.
    const turn = to > from ? { front: from, back: to - 1, right: to, left: from - 1 } : { front: to, back: from - 1, right: from, left: to - 1 };
    sheet.current = liftPage(stage.current, holder.current, turn, to < from, () => { sheet.current = null; });
  };

  useLayoutEffect(() => {
    const { page: from, starts: old } = before.current;
    before.current = { page, starts };
    // The dishes moved to other pages, which is not a turn.
    if (old !== starts) return sheet.current?.finish();
    if (from === page) return;
    // The page in the reader's fingers, or one still falling, goes on from where it is.
    if (sheet.current?.front !== Math.min(from, page) || Math.abs(from - page) > 1) lift(from, page);
    sheet.current?.fall(page > from);
  });
  useEffect(() => () => sheet.current?.finish(), []);

  return {
    holder,
    /** A finger pulls the page towards its neighbour, from 0, not moved, to 1, all the way over. */
    pull: (forward: boolean, moved: number) => {
      const front = forward ? page : page - 1;
      if (sheet.current?.front !== front) lift(page, forward ? page + 1 : page - 1);
      // The edge stays under the finger.
      const angle = Math.acos(1 - 2 * moved);
      sheet.current?.pull(forward ? angle : Math.PI - angle);
    },
    /** The finger is gone. Unless the page is turned now, it falls back. */
    release: () => { if (sheet.current) sheet.current.fall(sheet.current.front < page); },
  };
}
