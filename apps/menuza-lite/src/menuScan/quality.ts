import type { Grey } from './clean';

export type PhotoProblem = 'dark' | 'blurred';
const WIDTH = 1000;
/** Below these a photo is worth taking again. On sample cards, readable photos measured 30 or more and blurred ones 11 or less. The owner always decides. */
const DARK = 90;
const BLURRED = 25;

/** The picture at about 1000 points wide, so that the limits mean the same for every camera. */
function shrink({ data, width, height }: Grey): Grey {
  const scale = width / WIDTH;
  const high = Math.max(1, Math.round(height / scale));
  const small = new Uint8Array(WIDTH * high);
  const step = Math.max(1, Math.floor(scale));
  for (let y = 0; y < high; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const [left, top] = [Math.min(width - 1, Math.floor(x * scale)), Math.min(height - 1, Math.floor(y * scale))];
      let [sum, count] = [0, 0];
      for (let dy = 0; dy < step && top + dy < height; dy += 1) for (let dx = 0; dx < step && left + dx < width; dx += 1) [sum, count] = [sum + (data[(top + dy) * width + left + dx] ?? 0), count + 1];
      small[y * WIDTH + x] = sum / count;
    }
  }
  return { data: small, width: WIDTH, height: high };
}

export function measure(page: Grey): { mean: number; bright: number; sharp: number } {
  const { data, width, height } = shrink(page);
  const counts = new Uint32Array(256);
  let total = 0;
  for (const level of data) {
    total += level;
    counts[level] = (counts[level] ?? 0) + 1;
  }
  let bright = 255;
  for (let seen = 0; bright > 0; bright -= 1) {
    seen += counts[bright] ?? 0;
    if (seen > data.length * 0.01) break;
  }
  let [sum, squares, count] = [0, 0, 0];
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const at = y * width + x;
      const edge = (data[at - 1] ?? 0) + (data[at + 1] ?? 0) + (data[at - width] ?? 0) + (data[at + width] ?? 0) - 4 * (data[at] ?? 0);
      sum += edge;
      squares += edge * edge;
      count += 1;
    }
  }
  return { mean: total / data.length, bright, sharp: count ? squares / count - (sum / count) ** 2 : 0 };
}

/** Darkness comes first, because a dim photo also looks blurred. A black card in good light has bright print and is fine. */
export function photoProblem(page: Grey): PhotoProblem | null {
  const { mean, bright, sharp } = measure(page);
  if (mean < DARK && bright < 105) return 'dark';
  return sharp < BLURRED ? 'blurred' : null;
}
