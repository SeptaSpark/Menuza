import { ApiError } from '../services/api';
import { findCard } from './card';
import type { Grey } from './clean';
import { inPhoto } from './flat';
import type { Box } from './layout';
import { photoProblem, type PhotoProblem } from './quality';
import type { ReadPage, ReadRow } from './readPage';

export const MAX_PAGES = 10;
export const CARD_TYPES = 'image/jpeg,image/png,image/webp,application/pdf';
const MAX_BYTES = 25 * 1024 * 1024;
/** Large enough for small print, small enough for a phone's memory. */
const LONGEST = 2200;
const TOO_MANY = `Choose at most ${MAX_PAGES} pages at a time. You can scan the rest afterwards.`;

const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

export function cardFileError(file: File): string | null {
  if (/heic|heif/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) return `“${file.name}” is a HEIC picture, which this page cannot open. Take the photo from this page, or save it as JPG first.`;
  if (!isPdf(file) && !/^image\/(jpeg|png|webp)$/.test(file.type)) return `“${file.name}” is not a picture or a PDF. Choose a JPG, PNG, WebP or PDF file.`;
  if (file.size > MAX_BYTES) return `“${file.name}” is larger than 25 MB. Choose a smaller file.`;
  return null;
}

function draw(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new ApiError('unknown', 'This browser could not prepare the picture.');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

/** Each page as a picture, one at a time, so that a phone never holds them all. */
export type PageMaker = () => Promise<HTMLCanvasElement>;

/** Checks every file before any reading starts. */
export async function openPages(files: File[]): Promise<PageMaker[]> {
  for (const file of files) {
    const problem = cardFileError(file);
    if (problem) throw new ApiError('validation', problem);
  }
  if (files.length > MAX_PAGES) throw new ApiError('validation', TOO_MANY);
  const pages: PageMaker[] = [];
  for (const file of files) {
    pages.push(...(isPdf(file) ? await (await import('./pdf')).pdfPages(file, MAX_PAGES - pages.length, LONGEST, draw) : [() => picturePage(file)]));
    if (pages.length > MAX_PAGES) throw new ApiError('validation', TOO_MANY);
  }
  return pages;
}

async function picturePage(file: File): Promise<HTMLCanvasElement> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (cause) {
    throw new ApiError('validation', `“${file.name}” could not be opened as a picture. Try another one.`, { cause });
  }
  const first = drawPart(bitmap, { x0: 0, y0: 0, x1: bitmap.width, y1: bitmap.height });
  const card = findCard(toGrey(first))?.box;
  if (!card || (card.x1 - card.x0) * (card.y1 - card.y0) > first.width * first.height * 0.85) {
    bitmap.close();
    return first;
  }
  // The table around the card reads as letters, and the card alone can be drawn larger.
  const back = bitmap.width / first.width;
  first.width = 0;
  const canvas = drawPart(bitmap, { x0: card.x0 * back, y0: card.y0 * back, x1: Math.min(bitmap.width, card.x1 * back), y1: Math.min(bitmap.height, card.y1 * back) });
  bitmap.close();
  return canvas;
}

function drawPart(bitmap: ImageBitmap, { x0, y0, x1, y1 }: Box): HTMLCanvasElement {
  const [width, height] = [x1 - x0, y1 - y0];
  const longest = Math.max(width, height);
  // Small pictures are enlarged a little: the reader does better with taller letters.
  // A long strip keeps its width, up to what a phone can hold.
  const strip = longest > Math.min(width, height) * 2;
  const scale = strip ? Math.min(1400 / Math.min(width, height), 2, Math.sqrt(12_000_000 / (width * height))) : Math.min(LONGEST / longest, 2);
  const { canvas, context } = draw(width * scale, height * scale);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, x0, y0, width, height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Which photos are too dark or too blurred to read well. Files that cannot be opened are left for the reading itself to explain. */
export async function findPhotoProblems(files: File[]): Promise<Set<PhotoProblem>> {
  const problems = new Set<PhotoProblem>();
  for (const file of files) {
    if (isPdf(file) || cardFileError(file)) continue;
    try {
      const canvas = await picturePage(file);
      const problem = photoProblem(toGrey(canvas));
      canvas.width = 0;
      if (problem) problems.add(problem);
    } catch {
      continue;
    }
  }
  return problems;
}

export function toGrey(canvas: HTMLCanvasElement): Grey {
  const { width, height } = canvas;
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray(width * height * 4);
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i += 1) data[i] = ((pixels[i * 4] ?? 0) * 77 + (pixels[i * 4 + 1] ?? 0) * 150 + (pixels[i * 4 + 2] ?? 0) * 29) >> 8;
  return { data, width, height };
}

/** The line of the card a dish was read from, for the owner to compare. */
export function strip(canvas: HTMLCanvasElement, { lie }: Pick<ReadPage, 'lie'>, { gap, ...place }: Box & Pick<ReadRow, 'gap'>): string {
  const edge = (place.y1 - place.y0) * 0.35;
  const down = place.y1 - place.y0 + edge * 2;
  // The dotted line or the empty space before the price is left out, so that both stay large on a phone.
  const skip = gap && gap.to - gap.from > down * 1.5 ? gap.to - gap.from - down : 0;
  const across = place.x1 - place.x0 + edge * 4 - skip;
  const scale = Math.min(1, 900 / across, 90 / down);
  const { canvas: part, context } = draw(across * scale, down * scale);
  context.scale(scale, scale);
  const join = skip && gap ? gap.from + down / 2 - place.x0 + edge * 2 : across;
  const middle = (place.y0 + place.y1) / 2;
  const start = inPhoto(lie, place.x0, middle);
  const end = inPhoto(lie, place.x1, middle);
  for (const [from, to, moved] of [[0, join, 0], [join, across, skip]] as const) {
    if (to <= from) continue;
    context.save();
    context.beginPath();
    context.rect(from, 0, to - from, down);
    context.clip();
    context.translate(edge * 2 - moved, down / 2);
    context.rotate(-Math.atan2(end.y - start.y, end.x - start.x));
    context.drawImage(canvas, -start.x, -start.y);
    context.restore();
  }
  return part.toDataURL('image/jpeg', 0.75);
}
