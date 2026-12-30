import { useEffect, useRef, type RefObject, type TouchEvent } from 'react';
import type { PageStarts } from './useBookPages';
import { usePageTurn } from './usePageTurn';

/** What a lifted finger tells, from React or from the browser itself. */
interface Lifted { changedTouches: { readonly [index: number]: { clientX: number; clientY: number } | undefined } }

/** Lets a page of the book follow the finger, and turns it or lets it fall back when the finger lifts. */
export function usePageDrag(stage: RefObject<HTMLElement | null>, page: number, total: number, starts: PageStarts, goTo: (page: number) => void) {
  const touch = useRef({ x: 0, y: 0, across: false, allowed: false, forward: true });
  const { holder, pull, release } = usePageTurn(stage, page, starts);

  const onTouchStart = ({ touches, changedTouches, target }: TouchEvent) => {
    if (touch.current.across) release();
    const finger = changedTouches[0];
    // Two fingers zoom, and on a zoomed page one finger looks around. Neither turns a page.
    const allowed = touches.length === 1 && (window.visualViewport?.scale ?? 1) < 1.05;
    touch.current = { x: finger?.clientX ?? 0, y: finger?.clientY ?? 0, across: false, allowed: allowed && Boolean(finger), forward: true };
    // When what was touched goes away, such as a photo that fails to load, its events no longer reach the book.
    watched.current?.abort();
    watched.current = new AbortController();
    const { signal } = watched.current;
    target.addEventListener('touchend', (event) => { if (!isShown(target)) lifted.current(event as globalThis.TouchEvent); }, { signal });
    target.addEventListener('touchcancel', () => { if (!isShown(target)) cancelled.current(); }, { signal });
  };

  const onTouchMove = ({ changedTouches }: TouchEvent) => {
    const finger = changedTouches[0];
    const start = touch.current;
    if (!finger || !start.allowed) return;
    const across = finger.clientX - start.x;
    if (!start.across) {
      if (Math.abs(across) < 10 || Math.abs(across) < Math.abs(finger.clientY - start.y) * 1.5) return;
      start.across = true;
      start.forward = across < 0;
    }
    // Around the starting point the same page stays in hand, so that a shaking finger does not swap pages.
    if (Math.abs(across) >= 10) start.forward = across < 0;
    const moved = start.forward === across < 0 ? Math.abs(across) : 0;
    // The last page has nothing under it, and the cover nothing before it.
    if (start.forward ? page >= total - 1 : page === 0) return release();
    pull(start.forward, Math.min(1, moved / ((holder.current?.clientWidth || 1) * 0.9)));
  };

  const onTouchEnd = ({ changedTouches }: Lifted) => {
    const finger = changedTouches[0];
    const start = touch.current;
    if (start.across) release();
    touch.current = { ...start, across: false, allowed: false };
    if (!finger || !start.allowed) return;
    const across = finger.clientX - start.x;
    if (Math.abs(across) > 45 && Math.abs(across) > Math.abs(finger.clientY - start.y) * 1.5) goTo(page + (across < 0 ? 1 : -1));
  };

  const watched = useRef<AbortController | null>(null);
  const lifted = useRef(onTouchEnd);
  const cancelled = useRef(release);
  useEffect(() => {
    lifted.current = onTouchEnd;
    cancelled.current = release;
  });
  useEffect(() => () => watched.current?.abort(), []);

  return { holder, drag: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: release } };
}

const isShown = (target: EventTarget) => target instanceof Node && target.isConnected;
