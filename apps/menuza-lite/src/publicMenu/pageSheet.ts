import { BOARD, PAGE, between, isAtRest, layDown, stepPaper, stripAngles } from './paper';

const STEP = 1 / 240;
/** More strips bend more smoothly and take longer to draw. A slow phone gets fewer from its next page on. */
let mostStrips = 9;

/** Which pages take part in a turn, counted from the cover. */
interface Turn { front: number; back: number; right: number; left: number }

export interface PageSheet {
  readonly front: number;
  /** The fingers pull the sheet to this angle. */
  pull: (angle: number) => void;
  /** Lets go. With the speed it has, the sheet falls to one side or the other. */
  fall: (turned: boolean) => void;
  finish: () => void;
}

const element = (className: string, parent?: HTMLElement) => {
  const made = document.createElement('div');
  made.className = className;
  parent?.append(made);
  return made;
};

/** Copies a face of a page, so that every strip can show its part of it. */
function copyFace(face: Element) {
  const copy = face.cloneNode(true) as HTMLElement;
  // The picture is there already. Without this it can flash in the copy.
  for (const image of copy.querySelectorAll('img')) {
    image.loading = 'eager';
    image.decoding = 'sync';
  }
  return copy;
}

/**
 * Lifts one page off the book as a sheet that bends: strips side by side, each at its own angle.
 * The pages themselves stay where they are, unseen, so focus and screen readers are not disturbed.
 */
export function liftPage(stage: HTMLElement, holder: HTMLElement, { front, back, right, left }: Turn, turned: boolean, onDone: () => void): PageSheet | null {
  const leaf = (index: number) => stage.querySelector<HTMLElement>(`[data-leaf='${index}']`);
  const frontFace = leaf(front)?.firstElementChild;
  const backFace = leaf(back)?.lastElementChild;
  const width = holder.clientWidth;
  if (!frontFace || !backFace || !width || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

  const stock = front === 0 ? BOARD : PAGE;
  const started = performance.now();
  const count = Math.min(mostStrips, Math.round(between(width / 52, 6, 9)));
  const size = width / count;
  const cast = element('pm-turning-shadow');
  const strips = Array.from({ length: count }, (_, index) => {
    const strip = element('pm-strip');
    strip.style.width = `${size}px`;
    const shades = [frontFace, backFace].map((face, side) => {
      const part = element(side ? 'pm-strip-face pm-strip-back' : 'pm-strip-face', strip);
      const page = element('pm-strip-page', part);
      page.style.width = `${width}px`;
      page.style.left = `${-size * (side ? count - 1 - index : index)}px`;
      page.append(copyFace(face));
      return [element('pm-shade', part), element('pm-shade pm-shade-right', part)] as const;
    });
    return { strip, shades };
  });
  holder.replaceChildren(cast, ...strips.map(({ strip }) => strip));
  // Asking for the size makes the browser lay the copies out now, so that this can be timed.
  if (holder.offsetHeight && performance.now() - started > 60) mostStrips = Math.max(4, count - 2);
  const scrolled = frontFace.querySelector('.pm-page-body')?.scrollTop;
  if (scrolled) holder.querySelectorAll('.pm-page-body').forEach((body) => { body.scrollTop = scrolled; });

  const hidden = [...stage.querySelectorAll<HTMLElement>('[data-leaf]')].filter(({ dataset }) => dataset.leaf !== String(right) && dataset.leaf !== String(left));
  for (const page of hidden) page.style.opacity = '0';

  let paper = layDown(turned);
  let goal = paper.angle;
  let held = true;
  const direction = turned ? -1 : 1;
  let frame = 0;
  let last = 0;
  let owed = 0;

  const draw = () => {
    const angles = stripAngles(paper, count);
    let x = 0;
    let z = 0;
    strips.forEach(({ strip, shades }, index) => {
      const angle = angles[index] ?? 0;
      strip.style.transform = `translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${-angle}rad)`;
      x += size * Math.cos(angle);
      z += size * Math.sin(angle);
      // Shaded from one edge of the strip to the other, so the bend looks round.
      const before = (angle + (angles[index - 1] ?? angle)) / 2;
      const after = (angle + (angles[index + 1] ?? angle)) / 2;
      const [face, reverse] = shades;
      const dark = (at: number) => (0.5 * (1 - Math.cos(Math.min(at, Math.PI / 2)))).toFixed(3);
      const over = angle > Math.PI / 2;
      if (face && !over) [face[0].style.opacity, face[1].style.opacity] = [dark(before), dark(after)];
      if (reverse && over) [reverse[0].style.opacity, reverse[1].style.opacity] = [dark(Math.PI - after), dark(Math.PI - before)];
    });
    // Until the page the reader now has is in sight, a tap would reach a dish they do not see.
    const clear = !held && (goal > 0 ? x <= 0 : x > width * 0.97);
    stage.toggleAttribute('data-lifted', !clear);
    cast.style.transform = `scaleX(${between((x + Math.sign(x) * z * 0.35) / width, -1, 1).toFixed(3)})`;
    cast.style.opacity = between(z / width, 0, 0.8).toFixed(3);
  };

  const finish = () => {
    cancelAnimationFrame(frame);
    holder.replaceChildren();
    stage.removeAttribute('data-lifted');
    for (const page of hidden) page.style.opacity = '';
    onDone();
  };
  const tick = (now: number) => {
    // After a pause, for example in a hidden tab, it goes on from where it was.
    owed += Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    for (; owed >= STEP; owed -= STEP) paper = stepPaper(paper, goal, direction, held, stock, STEP);
    if (!held && isAtRest(paper, goal)) return finish();
    draw();
    frame = requestAnimationFrame(tick);
  };
  draw();
  frame = requestAnimationFrame(tick);

  return {
    front,
    pull: (angle) => { goal = angle; held = true; },
    fall: (over) => { goal = over ? Math.PI : 0; held = false; },
    finish,
  };
}
