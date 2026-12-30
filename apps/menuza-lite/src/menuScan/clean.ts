/** Greyscale pixels, one byte each: 0 is black, 255 white. */
export interface Grey { data: Uint8Array; width: number; height: number }

/** The size that print is measured against. A long strip has no larger print than a page of the same width. */
const span = (width: number, height: number) => Math.min(Math.max(width, height), Math.min(width, height) * 1.5);

/** Makes the paper white and the print dark, whatever the shadows, and takes out dotted lines and rules. */
export function cleanPage(page: Grey, dark = isDark(page)): Grey {
  const even = evenLight(dark ? { ...page, data: page.data.map((level) => 255 - level) } : page);
  removeLeaders(even);
  return even;
}

/** Light print on a dark card. Only places with print count: there, light and dark change many times along a line. */
export function isDark({ data, width, height }: Grey): boolean {
  const tile = Math.max(24, Math.round(span(width, height) / 40));
  let votes = 0;
  for (let top = 0; top + tile <= height; top += tile) {
    for (let left = 0; left + tile <= width; left += tile) {
      let [low, high] = [255, 0];
      for (let y = top; y < top + tile; y += 2) {
        for (let x = left; x < left + tile; x += 2) {
          const level = data[y * width + x] ?? 0;
          low = Math.min(low, level);
          high = Math.max(high, level);
        }
      }
      if (high - low < 60) continue;
      const half = (low + high) / 2;
      let [changes, lines, light, seen] = [0, 0, 0, 0];
      for (let y = top; y < top + tile; y += 2) {
        let before: boolean | null = null;
        let own = 0;
        for (let x = left; x < left + tile; x += 1) {
          const bright = (data[y * width + x] ?? 0) > half;
          if (before !== null && bright !== before) own += 1;
          before = bright;
          light += bright ? 1 : 0;
          seen += 1;
        }
        if (own) lines += 1;
        changes += own;
      }
      // The edge of the card or a shadow changes once or twice.
      if (lines >= tile / 8 && changes / lines >= 3) votes += light < seen / 2 ? 1 : -1;
    }
  }
  return votes > 0;
}

/** Compares each point with the paper around it, so that a shadow over half the page does not matter. */
function evenLight({ data, width, height }: Grey): Grey {
  // The brightest part of each tile is paper.
  const tile = Math.max(16, Math.round(span(width, height) / 60));
  const across = Math.ceil(width / tile);
  const down = Math.ceil(height / tile);
  const paper = new Float32Array(across * down);
  for (let ty = 0; ty < down; ty += 1) {
    for (let tx = 0; tx < across; tx += 1) {
      const counts = new Uint32Array(256);
      let total = 0;
      for (let y = ty * tile; y < Math.min(height, (ty + 1) * tile); y += 2) {
        for (let x = tx * tile; x < Math.min(width, (tx + 1) * tile); x += 2) {
          counts[data[y * width + x] ?? 0]! += 1;
          total += 1;
        }
      }
      let level = 255;
      for (let seen = 0; level > 0; level -= 1) {
        seen += counts[level] ?? 0;
        if (seen > total * 0.15) break;
      }
      paper[ty * across + tx] = level;
    }
  }
  const at = (tx: number, ty: number) => paper[Math.max(0, Math.min(down - 1, ty)) * across + Math.max(0, Math.min(across - 1, tx))] ?? 255;
  const result = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const fy = y / tile - 0.5;
    const ty = Math.floor(fy);
    for (let x = 0; x < width; x += 1) {
      const fx = x / tile - 0.5;
      const tx = Math.floor(fx);
      const top = at(tx, ty) * (1 - fx + tx) + at(tx + 1, ty) * (fx - tx);
      const bottom = at(tx, ty + 1) * (1 - fx + tx) + at(tx + 1, ty + 1) * (fx - tx);
      const level = top * (1 - fy + ty) + bottom * (fy - ty);
      // Three quarters of the paper's brightness is still paper-ish; below 0.35 is ink.
      const share = (data[y * width + x] ?? 0) / Math.max(24, level);
      result[y * width + x] = Math.max(0, Math.min(255, Math.round(((share - 0.35) / 0.5) * 255)));
    }
  }
  return { data: result, width, height };
}

const size = ({ x0, x1, y0, y1 }: Omit<Mark, 'points'>) => Math.max(x1 - x0, y1 - y0) + 1;
interface Mark { x0: number; y0: number; x1: number; y1: number; points: number[] }

/** The dots or the line between a dish and its price read as letters and digits. Single dots stay: Tamil needs them. */
function removeLeaders({ data, width, height }: Grey): void {
  const small = Math.max(3, Math.round(span(width, height) / 160));
  const seen = new Uint8Array(width * height);
  const dots: Mark[] = [];
  const wipe = (mark: Mark) => {
    for (const point of mark.points) {
      for (const near of [point, point - 1, point + 1, point - width, point + width]) if (near >= 0 && near < data.length) data[near] = 255;
    }
  };
  for (let start = 0; start < data.length; start += 1) {
    if (seen[start] || (data[start] ?? 255) > 150) continue;
    const mark: Mark = { x0: width, y0: height, x1: 0, y1: 0, points: [] };
    const queue = [start];
    seen[start] = 1;
    for (let point = queue.pop(); point !== undefined; point = queue.pop()) {
      const x = point % width;
      const y = (point - x) / width;
      mark.points.push(point);
      mark.x0 = Math.min(mark.x0, x);
      mark.x1 = Math.max(mark.x1, x);
      mark.y0 = Math.min(mark.y0, y);
      mark.y1 = Math.max(mark.y1, y);
      for (const [next, inside] of [[point - 1, x > 0], [point + 1, x < width - 1], [point - width, y > 0], [point + width, y < height - 1]] as const) {
        if (inside && !seen[next] && (data[next] ?? 255) <= 150) {
          seen[next] = 1;
          queue.push(next);
        }
      }
    }
    const wide = mark.x1 - mark.x0 + 1;
    const high = mark.y1 - mark.y0 + 1;
    // A rule: long, and thin for its slope.
    if (wide > small * 8 && mark.points.length < wide * small * 0.7 && high < wide / 8) wipe(mark);
    // The lines of a table or a frame: large and nearly empty.
    else if (wide > small * 10 && high > small * 10 && mark.points.length < wide * high * 0.12) wipe(mark);
    // The frame around a heading, which hides the heading from the reader.
    else if (wide > small * 8 && high > small * 2 && mark.points.length < wide * high * 0.2) wipe(mark);
    // A dot is round and filled. Small letters are neither.
    else if (wide <= small && high <= small && Math.max(wide, high) <= Math.min(wide, high) * 1.8 + 1 && mark.points.length >= wide * high * 0.6) dots.push(mark);
  }
  dots.sort((a, b) => a.x0 - b.x0);
  const used = new Set<Mark>();
  dots.forEach((first, index) => {
    if (used.has(first)) return;
    const run = [first];
    for (let next = index + 1; next < dots.length; next += 1) {
      const last = run[run.length - 1]!;
      const dot = dots[next]!;
      if (dot.x0 - last.x1 > small * 2.5) break;
      // Dots have room between them. Small bold letters do not.
      if (!used.has(dot) && dot.x0 - last.x1 > size(last) * 0.4 && Math.abs(dot.y1 - last.y1) <= Math.max(1, small / 4) && Math.abs(size(dot) - size(first)) <= Math.max(1, size(first) * 0.4)) run.push(dot);
    }
    if (run.length < 5) return;
    run.forEach((dot) => { used.add(dot); wipe(dot); });
  });
}
