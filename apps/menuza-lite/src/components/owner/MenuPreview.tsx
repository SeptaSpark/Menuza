import { useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import '../../styles/owner-pages.css';
import { Dialog } from '../Dialog';

const PHONE = { name: 'Phone', width: 390, height: 844 };
const SIZES = [
  PHONE,
  { name: 'Small phone', width: 360, height: 640 },
  { name: 'Large phone', width: 430, height: 932 },
  { name: 'Tablet', width: 768, height: 1024 },
];
/** The dark edge drawn around the screen, on each side. */
const EDGE = 10;

/** The real menu in a window of exactly the chosen size, made smaller only if it does not fit. */
export function MenuPreview({ path, onClose }: { path: string; onClose: () => void }) {
  const [size, setSize] = useState(PHONE);
  const [room, setRoom] = useState({ width: PHONE.width, height: PHONE.height });
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const measure = () => {
      if (stage.current) setRoom({ width: stage.current.clientWidth, height: stage.current.clientHeight });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // A computer's scroll bar takes room that it does not take on a phone.
  const onLoad = ({ currentTarget }: SyntheticEvent<HTMLIFrameElement>) => {
    const page = currentTarget.contentDocument;
    if (!page) return;
    page.documentElement.style.scrollbarWidth = 'none';
    // Keys pressed in the menu do not reach this page. A window or search open in the menu closes first.
    page.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !page.querySelector('dialog[open], input[type="search"]')) onClose();
    }, { capture: true });
  };

  const scale = Math.max(0.2, Math.min(1, room.width / (size.width + 2 * EDGE), room.height / (size.height + 2 * EDGE)));
  const box: CSSProperties = { width: (size.width + 2 * EDGE) * scale, height: (size.height + 2 * EDGE) * scale };
  return (
    <Dialog title="Your menu on a phone" onClose={onClose} className="preview-dialog">
      <div className="preview-tools">
        <span className="segmented" role="group" aria-label="Screen size">
          {SIZES.map((option) => <button key={option.name} type="button" aria-pressed={option === size} onClick={() => setSize(option)}>{option.name}</button>)}
        </span>
        <span className="muted" role="status">{size.width} × {size.height}{scale < 1 && `, shown at ${Math.round(scale * 100)}%`}</span>
        <a className="btn btn-secondary" href={path} target="_blank" rel="noopener">Open full page</a>
      </div>
      <div className="preview-stage" ref={stage}>
        <div style={box}>
          <iframe
            title="Menu preview" src={path} onLoad={onLoad} className="preview-screen"
            style={{ width: size.width + 2 * EDGE, height: size.height + 2 * EDGE, transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </Dialog>
  );
}
