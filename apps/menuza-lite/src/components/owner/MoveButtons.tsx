import { useEffect, useRef } from 'react';

interface Props { name: string; index: number; count: number; onMove: (step: -1 | 1) => void }

/** Up and down buttons that keep keyboard focus while the row they belong to moves. */
export function MoveButtons({ name, index, count, onMove }: Props) {
  const up = useRef<HTMLButtonElement>(null);
  const down = useRef<HTMLButtonElement>(null);
  const pressed = useRef<-1 | 1 | null>(null);

  useEffect(() => {
    if (!pressed.current) return;
    const [same, other] = pressed.current === -1 ? [up.current, down.current] : [down.current, up.current];
    pressed.current = null;
    (same?.disabled ? other : same)?.focus();
  }, [index]);

  const move = (step: -1 | 1) => {
    pressed.current = step;
    onMove(step);
  };
  return (
    <span className="move-buttons">
      <button ref={up} type="button" className="icon-btn" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => move(-1)}><Arrow path="M12 19V5M6 11l6-6 6 6" /></button>
      <button ref={down} type="button" className="icon-btn" aria-label={`Move ${name} down`} disabled={index === count - 1} onClick={() => move(1)}><Arrow path="M12 5v14M6 13l6 6 6-6" /></button>
    </span>
  );
}

function Arrow({ path }: { path: string }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}
