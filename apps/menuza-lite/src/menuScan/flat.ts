import type { Grey } from './clean';

/** How a card lies in the photo. Lines of print slope by `turn`, and by `turn + fan` for each page height further down; columns likewise with `lean` and `spread`. */
export interface Lie { turn: number; fan: number; lean: number; spread: number; width: number; height: number }

export const level = (width: number, height: number): Lie => ({ turn: 0, fan: 0, lean: 0, spread: 0, width, height });

/** The point of the photo that belongs at this place of the flat page. */
export function inPhoto({ turn, fan, lean, spread, width, height }: Lie, x: number, y: number): { x: number; y: number } {
  const across = x + (lean + (spread * (x - width / 2)) / width) * (y - height / 2);
  return { x: across, y: y + (turn + (fan * (y - height / 2)) / height) * (across - width / 2) };
}

const STEEPEST = 0.36;

/** Finds the slope of the lines at the top and the bottom of the card, which differ when the photo was taken at an angle. */
export function findLie(page: Grey): Lie {
  const { width, height } = page;
  const step = Math.max(1, Math.max(width, height) / 760);
  const ink = inkPoints(page, step);
  const lie = level(width, height);
  if (ink.x.length < 200) return lie;
  const [wide, high] = [width / step, height / step];
  const lines = search({ at: ink.y, along: ink.x, size: high, length: wide, steepest: STEEPEST, most: 0.44, expected: 0, gain: 1.04, measure: contrast });
  lie.turn = lines.slope;
  lie.fan = lines.change;
  // With the lines level, the same for the edges of the columns.
  const flatY = ink.y.map((y, index) => flatten(y, (ink.x[index] ?? 0) - wide / 2, high, lines.slope, lines.change));
  const edges = columnEdges(ink.x, flatY, wide * 0.03);
  // A card that is only turned has its columns turned just as far.
  const sides = search({ at: edges.x, along: edges.y, size: wide, length: high, steepest: 0.24, most: 0.4, expected: -lie.turn, gain: 1.22, measure: crowding });
  lie.lean = sides.slope;
  lie.spread = sides.change;
  return lie;
}

/** Where a point lies once the line through it is level. */
const flatten = (at: number, off: number, size: number, slope: number, change: number) => (at - slope * off + (change * off) / 2) / (1 + (change * off) / size);

/** Points with print, on a smaller page. */
function inkPoints({ data, width, height }: Grey, step: number): { x: Float32Array; y: Float32Array } {
  const [xs, ys]: [number[], number[]] = [[], []];
  for (let y = 0; y + step <= height; y += step) {
    for (let x = 0; x + step <= width; x += step) {
      if ((data[Math.floor(y + step / 2) * width + Math.floor(x + step / 2)] ?? 255) > 110) continue;
      xs.push(x / step);
      ys.push(y / step);
    }
  }
  return { x: Float32Array.from(xs), y: Float32Array.from(ys) };
}

/** The first and last points of each stretch of print between wide blanks. Names end anywhere, but columns start and prices end in line. */
function columnEdges(xs: Float32Array, ys: Float32Array, blank: number): { x: Float32Array; y: Float32Array } {
  const rows = new Map<number, number[]>();
  xs.forEach((x, index) => {
    const row = Math.round(ys[index] ?? 0);
    const own = rows.get(row);
    if (own) own.push(x);
    else rows.set(row, [x]);
  });
  const [edgeX, edgeY]: [number[], number[]] = [[], []];
  for (const [row, own] of rows) {
    own.sort((a, b) => a - b);
    own.forEach((x, index) => {
      const [before, after] = [own[index - 1], own[index + 1]];
      if (before !== undefined && x - before < blank && after !== undefined && after - x < blank) return;
      edgeX.push(x);
      edgeY.push(row);
    });
  }
  return { x: Float32Array.from(edgeX), y: Float32Array.from(edgeY) };
}

/** Print makes full and empty lines. They differ most at the right slope. */
function contrast(counts: Float32Array): number {
  let sum = 0;
  for (let index = 1; index < counts.length; index += 1) sum += ((counts[index] ?? 0) - (counts[index - 1] ?? 0)) ** 2;
  return sum;
}

/** Letters start a little apart, even in line. The more of them stand together, the better. */
function crowding(counts: Float32Array): number {
  let sum = 0;
  for (let index = 1; index < counts.length - 1; index += 1) sum += ((counts[index - 1] ?? 0) + (counts[index] ?? 0) + (counts[index + 1] ?? 0)) ** 2;
  return sum;
}

interface Search {
  at: Float32Array;
  along: Float32Array;
  size: number;
  length: number;
  steepest: number;
  most: number;
  /** The slope to keep unless another one lines the print up `gain` times better. */
  expected: number;
  gain: number;
  measure: (counts: Float32Array) => number;
}

/** The slope at which the print lines up best. */
function search({ at: all, along: allAlong, size, length, steepest, most, expected, gain, measure }: Search): { slope: number; change: number } {
  // Enough to see the lines; more only takes longer.
  const keep = Math.max(1, Math.floor(all.length / 24_000));
  const [at, along] = [all.filter((_, index) => index % keep === 0), allAlong.filter((_, index) => index % keep === 0)];
  const counts = new Float32Array(Math.ceil(size * 1.5) + 2);
  const shift = size * 0.25;
  const score = (slope: number, change: number) => {
    counts.fill(0);
    for (let index = 0; index < at.length; index += 1) {
      const place = flatten(at[index] ?? 0, (along[index] ?? 0) - length / 2, size, slope, change) + shift;
      const low = Math.floor(place);
      if (low < 0 || low + 1 >= counts.length) continue;
      counts[low]! += 1 - (place - low);
      counts[low + 1]! += place - low;
    }
    return measure(counts);
  };
  const start = { slope: expected, change: 0, score: score(expected, 0) };
  let best = start;
  const look = (slopes: number, changes: number, slopeStep: number, changeStep: number) => {
    const middle = best;
    for (let s = -slopes; s <= slopes; s += 1) {
      for (let c = -changes; c <= changes; c += 1) {
        const [slope, change] = [middle.slope + s * slopeStep, middle.change + c * changeStep];
        if (Math.abs(slope) > Math.max(steepest, Math.abs(expected)) || Math.abs(change) > most) continue;
        const found = score(slope, change);
        if (found > best.score) best = { slope, change, score: found };
      }
    }
  };
  const closer = () => {
    look(4, 0, 0.004, 0);
    look(4, 0, 0.001, 0);
  };
  look(Math.round((steepest + Math.abs(expected)) / 0.012), 0, 0.012, 0);
  closer();
  const even = best.score > start.score * gain ? best : start;
  best = start;
  look(Math.round((steepest + Math.abs(expected)) / 0.012), Math.round(most / 0.04), 0.012, 0.04);
  look(4, 4, 0.004, 0.012);
  look(4, 4, 0.001, 0.003);
  return best.score > even.score * gain ? best : even;
}

/** The page as if photographed from straight above. */
export function layFlat({ data, width, height }: Grey, lie: Lie): Grey {
  const flat = new Uint8Array(width * height).fill(255);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const from = inPhoto(lie, x, y);
      const [left, top] = [Math.floor(from.x), Math.floor(from.y)];
      if (left < 0 || top < 0 || left >= width - 1 || top >= height - 1) continue;
      const [fx, fy, at] = [from.x - left, from.y - top, top * width + left];
      flat[y * width + x] = Math.round(((data[at] ?? 255) * (1 - fx) + (data[at + 1] ?? 255) * fx) * (1 - fy) + ((data[at + width] ?? 255) * (1 - fx) + (data[at + width + 1] ?? 255) * fx) * fy);
    }
  }
  return { data: flat, width, height };
}
