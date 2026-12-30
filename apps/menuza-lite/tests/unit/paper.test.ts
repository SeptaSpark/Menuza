import { describe, expect, it } from 'vitest';
import { BOARD, PAGE, isAtRest, layDown, stepPaper, stripAngles, type Paper, type Stock } from '../../src/publicMenu/paper';

const STEP = 1 / 240;
/** Every position of a sheet that is let go, until it rests. */
function fall(paper: Paper, goal: number, stock: Stock = PAGE): Paper[] {
  const film = [paper];
  const direction = goal > paper.angle ? 1 : -1;
  for (let last = paper; !isAtRest(last, goal) && film.length < 2000;) film.push(last = stepPaper(last, goal, direction, false, stock, STEP));
  return film;
}
const bend = (film: Paper[]) => Math.max(...film.map(({ curl }) => Math.abs(curl)));

describe('paper of the menu book', () => {
  it.each([['turned', false, Math.PI], ['turned back', true, 0]])('lands when it is %s, in about a second', (_, lies, goal) => {
    const film = fall(layDown(lies), goal);
    expect(film.at(-1)?.angle).toBeCloseTo(goal, 1);
    expect(film.length * STEP).toBeGreaterThan(0.6);
    expect(film.length * STEP).toBeLessThan(1.3);
  });

  it('is lifted at its edge first, and the air holds the edge back while it falls', () => {
    const film = fall(layDown(false), Math.PI);
    expect(film[20]?.curl).toBeGreaterThan(0.2);
    expect(Math.min(...film.map(({ curl }) => curl))).toBeLessThan(-0.3);
  });

  it('never goes through the pages under it', () => {
    for (const paper of fall(layDown(false), Math.PI)) {
      for (const angle of stripAngles(paper, 7)) {
        expect(angle).toBeGreaterThanOrEqual(0);
        expect(angle).toBeLessThanOrEqual(Math.PI);
      }
    }
  });

  it('bends a page far more than the hard cover', () => {
    expect(bend(fall(layDown(false), Math.PI))).toBeGreaterThan(5 * bend(fall(layDown(false), Math.PI, BOARD)));
  });

  it('follows a finger, and falls back when it is let go early', () => {
    let paper = layDown(false);
    for (let step = 0; step < 120; step += 1) paper = stepPaper(paper, 1, 1, true, PAGE, STEP);
    const edge = stripAngles(paper, 7).at(-1) ?? 0;
    expect(edge).toBeGreaterThan(paper.angle);
    expect(paper.angle).toBeGreaterThan(0.1);
    expect(fall(paper, 0).at(-1)?.angle).toBeCloseTo(0, 1);
  });
});
