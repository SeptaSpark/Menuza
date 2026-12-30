import { makePdf, type PdfCode, type PdfImage, type PdfItem, type PdfPage } from './pdf';
import { qrRuns } from './qr';

export type StickerDesign = 'royal' | 'ivory' | 'plain';
export type StickerShape = 'card' | 'round' | 'tent';
export type StickerFormat = 'small' | 'medium' | 'large' | 'round-small' | 'round-medium' | 'round-large' | 'tent';
export interface Sticker { url: string; name: string; table: string | null }
export interface StickerLook { design: StickerDesign; /** The menu's two main colours. */ theme: string; deep: string; logo: CanvasImageSource & { width: number; height: number } | null }

interface Format { shape: StickerShape; /** Of the cut paper, in millimetres. */ width: number; height: number; across: number; down: number; dpi: number }
export const STICKER_FORMATS: Record<StickerFormat, Format> = {
  small: { shape: 'card', width: 60, height: 85, across: 3, down: 3, dpi: 300 },
  medium: { shape: 'card', width: 90, height: 127.5, across: 2, down: 2, dpi: 300 },
  large: { shape: 'card', width: 180, height: 255, across: 1, down: 1, dpi: 200 },
  'round-small': { shape: 'round', width: 60, height: 60, across: 3, down: 4, dpi: 300 },
  'round-medium': { shape: 'round', width: 90, height: 90, across: 2, down: 3, dpi: 300 },
  'round-large': { shape: 'round', width: 180, height: 180, across: 1, down: 1, dpi: 200 },
  // Two faces of 110, and a flap of 30 at each end. The flaps are glued together as the foot.
  tent: { shape: 'tent', width: 90, height: 280, across: 2, down: 1, dpi: 300 },
};
/** Millimetres from the top of the unfolded table tent. */
export const TENT = { flap: 30, face: 110, folds: [30, 140, 250] };
const A4 = { width: 210, height: 297 };
/** Space between stickers on a sheet. */
const GAP = 3;
/** Print shops cut through colour that runs this far past the edge. */
const BLEED = 3;

const INK = '#24060d';
const GOLD = '#c9a35c';
const GOLD_LIGHT = '#ecd39a';
const SERIF = "'Marcellus', 'Noto Serif Tamil Variable', 'Anek Tamil Variable', serif";
const SANS = "'Anek Tamil Variable', 'Nirmala UI', sans-serif";
const SCAN_EN = 'Scan to see our menu';
const SCAN_TA = 'மெனுவைப் பார்க்க ஸ்கேன் செய்யுங்கள்';

interface Square { x: number; y: number; size: number }
interface Line { y: number; size: number }
interface Name { /** The baseline and letter size on one line, then on two. */ one: Line; two: Line & { step: number }; width: number; twoWidth: number }
interface Layout {
  height: number; badge: { y: number; radius: number } | null; name: Name;
  /** The white square with the code, without and with a table number under it. */
  plain: Square; withTable: Square;
  /** Measured from the end of the white square. */
  english: Line; tamil: Line;
  table: { y: number; height: number; size: number; width: number };
}
/** Everything is drawn on a grid 600 units wide. */
const WIDTH = 600;
const LAYOUTS: Record<StickerShape, Layout> = {
  card: {
    height: 850, badge: { y: 92, radius: 42 }, name: { one: { y: 200, size: 50 }, two: { y: 174, size: 40, step: 44 }, width: 480, twoWidth: 480 },
    plain: { x: 90, y: 252, size: 420 }, withTable: { x: 125, y: 246, size: 350 },
    english: { y: 52, size: 36 }, tamil: { y: 92, size: 25 }, table: { y: 710, height: 66, size: 40, width: 480 },
  },
  tent: {
    height: (WIDTH * TENT.face) / 90, badge: { y: 82, radius: 35 }, name: { one: { y: 172, size: 46 }, two: { y: 150, size: 36, step: 38 }, width: 480, twoWidth: 480 },
    plain: { x: 125, y: 212, size: 350 }, withTable: { x: 155, y: 212, size: 290 },
    english: { y: 48, size: 34 }, tamil: { y: 84, size: 24 }, table: { y: 610, height: 62, size: 38, width: 480 },
  },
  // The circle leaves less room towards the top and bottom, so the longer Tamil line comes first.
  round: {
    height: 600, badge: null, name: { one: { y: 124, size: 38 }, two: { y: 96, size: 28, step: 32 }, width: 340, twoWidth: 290 },
    plain: { x: 160, y: 147, size: 280 }, withTable: { x: 167, y: 150, size: 266 },
    english: { y: 72, size: 29 }, tamil: { y: 36, size: 20 }, table: { y: 502, height: 44, size: 27, width: 180 },
  },
};
export const faceHeight = (shape: StickerShape) => LAYOUTS[shape].height / WIDTH;

/** Where the code sits: the modules start inside the blank border that scanners need. */
function codeArea(sticker: Sticker, shape: StickerShape) {
  const area = LAYOUTS[shape][sticker.table ? 'withTable' : 'plain'];
  const { runs, count } = qrRuns(sticker.url, 'Q');
  return { ...area, runs, module: area.size / count };
}

/** Canvas only uses a font that has already been fetched. */
export async function loadStickerFonts(name: string): Promise<void> {
  await Promise.all([
    document.fonts?.load("40px 'Marcellus'", name),
    document.fonts?.load("600 40px 'Noto Serif Tamil Variable'", name + SCAN_TA),
    document.fonts?.load("600 40px 'Anek Tamil Variable'", name + SCAN_TA + SCAN_EN),
  ]);
}

/** The most even split into two lines. */
function twoLines(name: string): string[] {
  const words = name.split(/\s+/);
  let best = [name];
  let shortest = Infinity;
  for (let at = 1; at < words.length; at++) {
    const lines = [words.slice(0, at).join(' '), words.slice(at).join(' ')];
    const longest = Math.max(...lines.map((line) => line.length));
    if (longest < shortest) { shortest = longest; best = lines; }
  }
  return best;
}

function drawName(context: CanvasRenderingContext2D, name: string, colour: string, place: Name): void {
  const font = (size: number) => `${/[\u0B80-\u0BFF]/.test(name) ? 600 : 400} ${size}px ${SERIF}`;
  context.fillStyle = colour;
  context.font = font(place.one.size);
  let lines = context.measureText(name).width <= place.width ? [name] : twoLines(name);
  if (lines.length === 1 && context.measureText(name).width > place.width * 1.5) {
    // One very long word. Cut between letters, never between a Tamil letter and its sign.
    const letters = [...new Intl.Segmenter().segment(name)].map(({ segment }) => segment);
    lines = [letters.slice(0, letters.length / 2).join(''), letters.slice(letters.length / 2).join('')];
  }
  const { y, size: largest, step } = lines.length > 1 ? place.two : { ...place.one, step: 0 };
  const width = lines.length > 1 ? place.twoWidth : place.width;
  let size = largest;
  context.font = font(size);
  while (size > largest / 2 && lines.some((line) => context.measureText(line).width > width)) context.font = font(--size);
  lines.forEach((line, index) => context.fillText(line, WIDTH / 2, y + index * step, width));
}

function drawBadge(context: CanvasRenderingContext2D, name: string, logo: StickerLook['logo'], fill: string, ink: string, { y, radius }: { y: number; radius: number }): void {
  const x = WIDTH / 2;
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = logo ? '#fff' : fill;
  context.fill();
  if (logo) {
    context.clip();
    // A wide or tall logo is shown whole. One that is nearly square fills the circle.
    const whole = Math.max(logo.width, logo.height) > 1.2 * Math.min(logo.width, logo.height);
    const scale = whole ? (radius * 1.88) / Math.hypot(logo.width, logo.height) : (radius * 2) / Math.min(logo.width, logo.height);
    context.drawImage(logo, x - (logo.width * scale) / 2, y - (logo.height * scale) / 2, logo.width * scale, logo.height * scale);
  } else {
    context.fillStyle = ink;
    context.font = `400 ${radius * 1.1}px ${SERIF}`;
    context.fillText([...name.trim()][0]?.toUpperCase() ?? '', x, y + radius * 0.38);
  }
  context.restore();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.stroke();
}

/** One side of a sticker, on the 600 unit grid. `edge` is how far the colour runs past it, sideways and up and down. */
function drawFace(context: CanvasRenderingContext2D, sticker: Sticker, look: StickerLook, shape: StickerShape, edge: { x: number; y: number }, withCode: boolean): void {
  const layout = LAYOUTS[shape];
  const { height } = layout;
  const dark = look.design === 'royal';
  const plain = look.design === 'plain';
  const line = plain ? INK : GOLD;

  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  let ground: string | CanvasGradient = plain ? '#fff' : '#fbf6e9';
  if (dark) {
    ground = context.createRadialGradient(WIDTH / 2, height * 0.24, 40, WIDTH / 2, height * 0.47, height * 0.82);
    ground.addColorStop(0, look.theme);
    ground.addColorStop(1, look.deep);
  }
  context.fillStyle = ground;
  context.fillRect(-edge.x, -edge.y, WIDTH + edge.x * 2, height + edge.y * 2);

  context.strokeStyle = line;
  const frame = (inset: number, lineWidth: number) => {
    context.lineWidth = lineWidth;
    if (shape !== 'round') return context.strokeRect(inset, inset, WIDTH - inset * 2, height - inset * 2);
    context.beginPath();
    context.arc(WIDTH / 2, height / 2, WIDTH / 2 - inset, 0, Math.PI * 2);
    context.stroke();
  };
  if (!plain) frame(shape === 'round' ? 27 : 33, 1.2);
  frame(shape === 'round' ? 18 : 24, 3);
  context.lineWidth = 3;
  if (layout.badge) drawBadge(context, sticker.name, look.logo, plain ? '#fff' : dark ? INK : look.deep, plain ? INK : GOLD_LIGHT, layout.badge);
  drawName(context, sticker.name, plain ? INK : dark ? GOLD_LIGHT : look.deep, layout.name);

  const { x, y, size, runs, module } = codeArea(sticker, shape);
  context.fillStyle = '#fff';
  context.fillRect(x, y, size, size);
  context.lineWidth = 2.5;
  context.strokeRect(x - 5, y - 5, size + 10, size + 10);
  if (withCode) {
    context.fillStyle = INK;
    context.beginPath();
    for (const [column, row, length] of runs) context.rect(x + column * module, y + row * module, length * module, module);
    context.fill();
  }

  context.fillStyle = dark ? '#fff' : INK;
  context.font = `600 ${layout.english.size}px ${SANS}`;
  context.fillText(SCAN_EN, WIDTH / 2, y + size + layout.english.y, 500);
  context.font = `500 ${layout.tamil.size}px ${SANS}`;
  context.fillText(SCAN_TA, WIDTH / 2, y + size + layout.tamil.y, 500);
  if (sticker.table) {
    const { table } = layout;
    context.font = `700 ${table.size}px ${SANS}`;
    const label = `Table ${sticker.table}`;
    const wide = Math.min(table.width, context.measureText(label).width + table.size * 1.6);
    const box = [(WIDTH - wide) / 2, table.y, wide, table.height] as const;
    context.fillStyle = plain ? '#fff' : GOLD;
    context.fillRect(...box);
    if (plain) context.strokeRect(...box);
    context.fillStyle = INK;
    context.fillText(label, WIDTH / 2, table.y + table.height / 2 + table.size * 0.35, wide - 16);
  }
}

/** One side, filling a canvas `width` pixels wide. A round one leaves the corners empty. */
export function drawSticker(context: CanvasRenderingContext2D, sticker: Sticker, look: StickerLook, shape: StickerShape, width: number): void {
  const scale = width / WIDTH;
  context.save();
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, WIDTH, LAYOUTS[shape].height);
  if (shape === 'round') clipCircle(context);
  drawFace(context, sticker, look, shape, { x: 0, y: 0 }, true);
  context.restore();
}

function clipCircle(context: CanvasRenderingContext2D): void {
  context.beginPath();
  context.arc(WIDTH / 2, WIDTH / 2, WIDTH / 2, 0, Math.PI * 2);
  context.clip();
}

const toBlob = (canvas: HTMLCanvasElement, type: 'image/png' | 'image/jpeg') => new Promise<Blob>((resolve, reject) =>
  canvas.toBlob((made) => (made ? resolve(made) : reject(new Error('Could not create the image'))), type, 0.95));

function newCanvas(width: number, height: number): CanvasRenderingContext2D {
  const context = Object.assign(document.createElement('canvas'), { width: Math.round(width), height: Math.round(height) }).getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  return context;
}

/** One side as a picture, to send on WhatsApp or put in another design. */
export async function stickerPng(sticker: Sticker, look: StickerLook, format: StickerFormat): Promise<Blob> {
  await loadStickerFonts(sticker.name);
  const { shape, width, dpi } = STICKER_FORMATS[format];
  const pixels = (width * dpi) / 25.4;
  const context = newCanvas(pixels, pixels * faceHeight(shape));
  drawSticker(context, sticker, look, shape, pixels);
  return toBlob(context.canvas, 'image/png');
}

/** The whole piece of paper without its codes, which the PDF adds as shapes. */
async function paper(sticker: Sticker, look: StickerLook, format: Format, bleed: number): Promise<PdfImage> {
  const perMm = format.dpi / 25.4;
  const context = newCanvas((format.width + bleed * 2) * perMm, (format.height + bleed * 2) * perMm);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  const scale = (format.width * perMm) / WIDTH;
  const edge = bleed * perMm / scale;
  context.setTransform(scale, 0, 0, scale, bleed * perMm, bleed * perMm);
  if (format.shape === 'tent') {
    const unit = WIDTH / format.width;
    context.fillStyle = '#6d6d6d';
    context.textAlign = 'center';
    context.font = `500 24px ${SANS}`;
    context.fillText('1. Fold this end in', WIDTH / 2, (TENT.flap / 2) * unit + 8);
    context.fillText('2. Fold in and glue onto the first end', WIDTH / 2, (format.height - TENT.flap / 2) * unit + 8);
    // The far side stands on its head until the paper is folded.
    context.save();
    context.translate(WIDTH, (TENT.flap + TENT.face) * unit);
    context.rotate(Math.PI);
    drawFace(context, sticker, look, 'tent', { x: edge, y: 0 }, false);
    context.restore();
    context.translate(0, (TENT.flap + TENT.face) * unit);
    drawFace(context, sticker, look, 'tent', { x: edge, y: 0 }, false);
  } else {
    if (format.shape === 'round' && !bleed) clipCircle(context);
    drawFace(context, sticker, look, format.shape, { x: edge, y: edge }, false);
  }
  const blob = await toBlob(context.canvas, 'image/jpeg');
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), width: context.canvas.width, height: context.canvas.height };
}

/** The codes on one piece of paper, in millimetres from its corner. */
function codesOn(sticker: Sticker, format: Format): PdfCode[] {
  const { x, y, size, runs, module } = codeArea(sticker, format.shape);
  const unit = format.width / WIDTH;
  const code = { runs, x: x * unit, y: y * unit, size: size * unit, module: module * unit };
  if (format.shape !== 'tent') return [code];
  const middle = TENT.flap + TENT.face;
  return [{ ...code, y: middle + code.y }, { ...code, x: format.width - code.x - code.size, y: middle - code.y - code.size, turned: true }];
}

/** Which sticker goes on each place of each A4 sheet. One sticker alone fills its sheet with copies. */
export function sheetPlan(stickers: number, format: StickerFormat): number[][] {
  const { across, down } = STICKER_FORMATS[format];
  const places = across * down;
  if (stickers === 1) return [Array<number>(places).fill(0)];
  return Array.from({ length: Math.ceil(stickers / places) }, (_, sheet) =>
    Array.from({ length: Math.min(places, stickers - sheet * places) }, (_place, index) => sheet * places + index));
}

/** `sheet` is A4 with cutting lines. `shop` has one sticker on each page, with extra colour to cut through. */
export async function stickerPdf(stickers: Sticker[], look: StickerLook, formatName: StickerFormat, kind: 'sheet' | 'shop'): Promise<Blob> {
  const format = STICKER_FORMATS[formatName];
  const bleed = kind === 'shop' ? BLEED : 0;
  const { width, height, across, down, shape } = format;
  if (stickers[0]) await loadStickerFonts(stickers[0].name);
  const images: PdfImage[] = [];
  // One at a time: fifty large canvases at once are too much for a phone.
  for (const sticker of stickers) images.push(await paper(sticker, look, format, bleed));
  const place = (index: number, x: number, y: number): PdfItem[] => {
    const sticker = stickers[index];
    if (!sticker) return [];
    return [{
      image: index, x, y, width: width + bleed * 2, height: height + bleed * 2,
      codes: codesOn(sticker, format).map((code) => ({ ...code, x: x + bleed + code.x, y: y + bleed + code.y })),
      ...(kind === 'sheet' && { cut: shape === 'round' ? 'circle' : 'box' }),
      ...(shape === 'tent' && { folds: TENT.folds.map((fold) => fold + bleed) }),
    }];
  };
  const left = (A4.width - width * across - GAP * (across - 1)) / 2;
  const top = (A4.height - height * down - GAP * (down - 1)) / 2;
  const pages: PdfPage[] = kind === 'shop'
    ? stickers.map((_, index) => ({ width: width + bleed * 2, height: height + bleed * 2, bleed, items: place(index, 0, 0) }))
    : sheetPlan(stickers.length, formatName).map((sheet) => ({
      ...A4, bleed: 0,
      items: sheet.flatMap((index, at) => place(index, left + (at % across) * (width + GAP), top + Math.floor(at / across) * (height + GAP))),
    }));
  return new Blob([makePdf(images, pages)], { type: 'application/pdf' });
}
