import type { TessBaseAPI, TessModule } from 'tesseract.js-core/tesseract-core-simd-lstm.js';
import type { Grey } from './clean';
import type { Box, Word } from './layout';

const LSTM_ONLY = 1;
/** How the reader takes a picture apart. */
const PAGE = '6';
const ONE_LINE = '7';

/** Reads words from a page, and digits from places on it. */
export interface Engine {
  tilt: (page: Grey) => number;
  readPage: (page: Grey) => Word[];
  readDigits: (part: Grey) => Word[];
}

export function createEngine(core: TessModule, languages: Record<'eng' | 'tam', Uint8Array>): Engine {
  for (const [name, data] of Object.entries(languages)) core.FS.writeFile(`./${name}.traineddata`, data);
  const open = (names: string, settings: Record<string, string>): TessBaseAPI => {
    const api = new core.TessBaseAPI();
    if (api.Init(null, names, LSTM_ONLY) !== 0) throw new Error('The text reader did not start.');
    for (const [name, value] of Object.entries(settings)) api.SetVariable(name, value);
    return api;
  };
  const text = open('eng+tam', { tessedit_pageseg_mode: PAGE, preserve_interword_spaces: '1' });
  // On its own, so that a digit cannot be taken for a Tamil letter that looks like it.
  const digits = open('eng', { tessedit_pageseg_mode: ONE_LINE, tessedit_char_whitelist: '0123456789.,/-₹Rs' });

  const show = (api: TessBaseAPI, { data, width, height }: Grey) => {
    const head = new TextEncoder().encode(`P5\n${width} ${height}\n255\n`);
    const file = new Uint8Array(head.length + data.length);
    file.set(head);
    file.set(data, head.length);
    core.FS.writeFile('/input', file);
    if (api.SetImageFile(1, 0) === 1) throw new Error('The text reader could not open the picture.');
  };
  const read = (api: TessBaseAPI) => {
    if (api.Recognize(null) !== 0) return [];
    return parseTable(api.GetTSVText(0));
  };
  return {
    tilt: (page) => {
      show(text, page);
      text.FindLines();
      return text.GetGradient();
    },
    readPage: (page) => {
      show(text, page);
      return read(text);
    },
    readDigits: (part) => {
      show(digits, part);
      return read(digits);
    },
  };
}

/** The reader's own table: level, page, block, paragraph, line, word, left, top, width, height, confidence, text. */
function parseTable(table: string): Word[] {
  const words: Word[] = [];
  for (const row of table.split('\n')) {
    const cells = row.split('\t');
    if (cells[0] !== '5') continue;
    const [left = 0, top = 0, width = 0, height = 0, sure = 0] = cells.slice(6, 11).map(Number);
    // Two invisible joiners follow many Tamil letters in what the reader writes.
    const text = cells.slice(11).join(' ').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    if (text) words.push({ text, sure, x0: left, y0: top, x1: left + width, y1: top + height });
  }
  return words;
}

export const EDGE = 12;
/** A part of a page with a white edge, larger or smaller. */
export function cut({ data, width, height }: Grey, box: Box, scale: number): Grey {
  const [x0, y0] = [Math.max(0, Math.round(box.x0)), Math.max(0, Math.round(box.y0))];
  const [across, down] = [Math.max(1, Math.min(width, Math.round(box.x1)) - x0), Math.max(1, Math.min(height, Math.round(box.y1)) - y0)];
  const wide = Math.round(across * scale) + EDGE * 2;
  const high = Math.round(down * scale) + EDGE * 2;
  const part = new Uint8Array(wide * high).fill(255);
  for (let y = 0; y < high - EDGE * 2; y += 1) {
    for (let x = 0; x < wide - EDGE * 2; x += 1) part[(y + EDGE) * wide + x + EDGE] = pointAt(data, width, height, x0 + x / scale, y0 + y / scale);
  }
  return { data: part, width: wide, height: high };
}

function pointAt(data: Uint8Array, width: number, height: number, x: number, y: number): number {
  const [left, top] = [Math.floor(x), Math.floor(y)];
  if (left < 0 || top < 0 || left >= width - 1 || top >= height - 1) return 255;
  const [fx, fy, at] = [x - left, y - top, top * width + left];
  return Math.round(((data[at] ?? 255) * (1 - fx) + (data[at + 1] ?? 255) * fx) * (1 - fy) + ((data[at + width] ?? 255) * (1 - fx) + (data[at + width + 1] ?? 255) * fx) * fy);
}
