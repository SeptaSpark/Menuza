/** A sheet of paper held at the spine. Angles are in radians: 0 lies on the right, PI lies turned on the left. */
export interface Paper {
  angle: number;
  speed: number;
  /** How far the free edge is ahead of the spine. Behind it when negative. */
  curl: number;
  curlSpeed: number;
  /** How firmly the edge is pulled: 1 in the fingers, fading once it is let go. */
  grip: number;
}

export interface Stock { spring: number; bend: number }
/** A page is light and limp. The cover is heavy board and hardly bends. */
export const PAGE: Stock = { spring: 6.6, bend: 1 };
export const BOARD: Stock = { spring: 5.6, bend: 0.1 };

const LEAD = 1.9;
const AIR = 0.13;
const CURL_SPRING = 14;

export const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export const layDown = (turned: boolean): Paper => ({ angle: turned ? Math.PI : 0, speed: 0, curl: 0, curlSpeed: 0, grip: 1 });

/** Moves the sheet on by a moment. `direction` is 1 when it is being turned, -1 when it is turned back. */
export function stepPaper(paper: Paper, goal: number, direction: 1 | -1, held: boolean, stock: Stock, seconds: number): Paper {
  // In the fingers it follows closely. Let go, it swings over by itself, slowly at first while only the edge is lifted.
  const spring = held ? 22 : stock.spring * (1 - 0.6 * paper.grip);
  const damping = held ? 1 : 0.8;
  // The fingers hold the edge, so the spine stays behind by part of the bend.
  const target = held ? between(goal - paper.curl * 0.5, 0, Math.PI) : goal;
  let speed = paper.speed + (spring * spring * (target - paper.angle) - 2 * damping * spring * paper.speed) * seconds;
  let angle = paper.angle + speed * seconds;
  // It lands on the other pages and does not bounce.
  if (angle <= 0 || angle >= Math.PI) {
    angle = between(angle, 0, Math.PI);
    speed = 0;
  }
  const grip = held ? 1 : paper.grip * Math.exp(-5 * seconds);
  // The pull bends the edge forwards. The air holds it back, the more the faster it goes.
  const bent = stock.bend * (direction * LEAD * grip * Math.sin(between(angle + direction * 0.5, 0.35, Math.PI - 0.35)) - AIR * speed);
  const curlSpeed = paper.curlSpeed + (CURL_SPRING ** 2 * (bent - paper.curl) - 1.2 * CURL_SPRING * paper.curlSpeed) * seconds;
  return { angle, speed, curl: paper.curl + curlSpeed * seconds, curlSpeed, grip };
}

/** The angle of each strip from the spine to the edge. No strip can go through the pages under it. */
export const stripAngles = ({ angle, curl }: Paper, strips: number): number[] =>
  Array.from({ length: strips }, (_, index) => between(angle + curl * ((index + 0.5) / strips) ** 1.4, 0, Math.PI));

export const isAtRest = (paper: Paper, goal: number) =>
  Math.abs(paper.angle - goal) < 0.01 && Math.abs(paper.speed) < 0.1 && Math.abs(paper.curl) < 0.03 && Math.abs(paper.curlSpeed) < 0.4;
