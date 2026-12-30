import type { Grey } from './clean';
import { around, type Box } from './layout';

const TILES = 44;

interface Tiles {
  /** Tiles with print. */
  on: Uint8Array;
  /** Those of them where the print is lighter than the ground. */
  light: Uint8Array;
  /** The brightness of the ground, or -1 where there is no plain ground. */
  ground: Int16Array;
  across: number;
  down: number;
  tile: number;
}

/** Where the print is, tile by tile: a plain ground with sharp marks on it. Wood and cloth have no plain ground. */
export function printTiles({ data, width, height }: Grey): Tiles {
  const tile = Math.max(12, Math.round(Math.max(width, height) / TILES));
  const [across, down] = [Math.ceil(width / tile), Math.ceil(height / tile)];
  const on = new Uint8Array(across * down);
  const light = new Uint8Array(across * down);
  const ground = new Int16Array(across * down).fill(-1);
  for (let ty = 0; ty < down; ty += 1) {
    for (let tx = 0; tx < across; tx += 1) {
      const [left, top, right, bottom] = [tx * tile, ty * tile, Math.min(width, (tx + 1) * tile), Math.min(height, (ty + 1) * tile)];
      const counts = new Uint32Array(256);
      let total = 0;
      for (let y = top; y < bottom; y += 1) for (let x = left; x < right; x += 1) { counts[data[y * width + x] ?? 0]! += 1; total += 1; }
      const at = (share: number) => {
        let seen = 0;
        for (let level = 0; level < 256; level += 1) if ((seen += counts[level] ?? 0) >= total * share) return level;
        return 255;
      };
      const [low, middle, high] = [at(0.02), at(0.5), at(0.98)];
      const contrast = Math.max(middle - low, high - middle);
      if (contrast < 34) {
        ground[ty * across + tx] = middle;
        continue;
      }
      // Half of the tile is within a narrow band: the paper.
      let plain = 0;
      for (let level = Math.max(0, middle - Math.round(contrast * 0.22)); level <= Math.min(255, middle + contrast * 0.22); level += 1) plain += counts[level] ?? 0;
      if (plain > total * 0.5) ground[ty * across + tx] = middle;
      const edge = middle - low > high - middle ? middle - contrast / 2 : middle + contrast / 2;
      let changes = 0;
      let lines = 0;
      for (let y = top; y < bottom; y += 2) {
        let own = 0;
        for (let x = left + 1; x < right; x += 1) if (((data[y * width + x] ?? 0) > edge) !== ((data[y * width + x - 1] ?? 0) > edge)) own += 1;
        if (own >= 2) { lines += 1; changes += own; }
      }
      if (plain > total * 0.5 && lines >= 3 && changes / lines >= 2.5) {
        on[ty * across + tx] = 1;
        light[ty * across + tx] = middle - low < high - middle ? 1 : 0;
      }
    }
  }
  return { on, light, ground, across, down, tile };
}

export interface Card {
  /** The card's place in the photo, in points. */
  box: Box;
  /** Light print on a dark ground. */
  dark: boolean;
  /** Turns everything that is not on the card into paper. */
  onlyCard: (page: Grey) => void;
}

/** Finds the card in the photo. Null if there is too little print to tell. */
export function findCard(photo: Grey): Card | null {
  const { on, light, ground, across, down, tile } = printTiles(photo);
  // Print stands close together; specks on a table do not.
  const close = on.map((is, at) => {
    if (!is) return 0;
    const [x, y] = [at % across, Math.floor(at / across)];
    let near = 0;
    for (let ny = Math.max(0, y - 1); ny <= Math.min(down - 1, y + 1); ny += 1) for (let nx = Math.max(0, x - 1); nx <= Math.min(across - 1, x + 1); nx += 1) near += on[ny * across + nx] ?? 0;
    return near >= 4 ? 1 : 0;
  });
  const seen = new Uint8Array(on.length);
  const groups: (Box & { count: number; tiles: number[] })[] = [];
  for (let start = 0; start < close.length; start += 1) {
    if (!close[start] || seen[start]) continue;
    const group = { count: 0, tiles: [] as number[], x0: across, y0: down, x1: 0, y1: 0 };
    const queue = [start];
    seen[start] = 1;
    for (let at = queue.pop(); at !== undefined; at = queue.pop()) {
      const [x, y] = [at % across, Math.floor(at / across)];
      group.count += close[at] ?? 0;
      group.tiles.push(at);
      group.x0 = Math.min(group.x0, x);
      group.x1 = Math.max(group.x1, x + 1);
      group.y0 = Math.min(group.y0, y);
      group.y1 = Math.max(group.y1, y + 1);
      // A lone price beside the print belongs to it. From there it goes no further.
      const reach = close[at] ? 3 : 0;
      for (let ny = Math.max(0, y - reach); ny <= Math.min(down - 1, y + reach); ny += 1) {
        for (let nx = Math.max(0, x - reach); nx <= Math.min(across - 1, x + reach); nx += 1) {
          const next = ny * across + nx;
          if (on[next] && !seen[next]) {
            seen[next] = 1;
            queue.push(next);
          }
        }
      }
    }
    groups.push(group);
  }
  const most = Math.max(0, ...groups.map(({ count }) => count));
  if (most < 12) return null;
  const main = groups.filter(({ count }) => count >= most * 0.12);
  // Specks beside the card may have joined the print. Those on the paper come back with it.
  const tiles = main.flatMap((group) => group.tiles).filter((at) => close[at]);
  const spread = (start: number[], goes: (from: number, to: number) => boolean) => {
    const reached = new Uint8Array(on.length);
    const open = [...start];
    for (const at of start) reached[at] = 1;
    for (let at = open.pop(); at !== undefined; at = open.pop()) {
      const x = at % across;
      for (const next of [at - across, at + across, x > 0 ? at - 1 : -1, x < across - 1 ? at + 1 : -1]) {
        if (next < 0 || next >= on.length || reached[next] || !goes(at, next)) continue;
        reached[next] = 1;
        open.push(next);
      }
    }
    return reached;
  };
  // From the print, over the paper to its edge: a price can stand far from everything else. Shade changes slowly, the table at once.
  const paper = spread(tiles, (from, to) => (ground[from] ?? -1) >= 0 && (ground[to] ?? -1) >= 0 && Math.abs((ground[to] ?? 0) - (ground[from] ?? 0)) <= 20);
  for (const at of tiles) {
    const [x, y] = [at % across, Math.floor(at / across)];
    for (let ny = Math.max(0, y - 1); ny <= Math.min(down - 1, y + 1); ny += 1) paper.fill(1, ny * across + Math.max(0, x - 1), ny * across + Math.min(across, x + 2));
  }
  // What the paper surrounds, such as a picture or thick print, is on the card too.
  const rim = [...paper.keys()].filter((at) => !paper[at] && (at < across || at >= on.length - across || at % across === 0 || at % across === across - 1));
  const outside = spread(rim, (_, to) => !paper[to]);
  const card = [...paper.keys()].filter((at) => !outside[at]);
  const { x0, y0, x1, y1 } = around(card.map((at) => ({ x0: at % across, y0: Math.floor(at / across), x1: (at % across) + 1, y1: Math.floor(at / across) + 1 })));
  const box = { x0: Math.max(0, (x0 - 1) * tile), y0: Math.max(0, (y0 - 1) * tile), x1: Math.min(photo.width, (x1 + 1) * tile), y1: Math.min(photo.height, (y1 + 1) * tile) };
  return {
    box,
    dark: tiles.filter((at) => light[at]).length > tiles.length / 2,
    onlyCard: ({ data, width, height }) => {
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += tile) if (outside[Math.floor(y / tile) * across + x / tile]) data.fill(255, y * width + x, y * width + Math.min(width, x + tile));
      }
    },
  };
}
