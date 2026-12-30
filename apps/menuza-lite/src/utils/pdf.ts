import type { Run } from './qr';

/** All lengths are in millimetres, measured from the top left corner of the page. */
export interface PdfCode { runs: Run[]; x: number; y: number; /** Side of the whole code, blank border included. */ size: number; module: number; /** Upside down, for the far side of a folded card. */ turned?: boolean }
export interface PdfItem { image: number; x: number; y: number; width: number; height: number; codes: PdfCode[]; /** The dashed line to cut along. */ cut?: 'box' | 'circle'; /** Distances from the top where the paper is folded. */ folds?: number[] }
export interface PdfPage { width: number; height: number; /** How far the page runs past the line where it is cut. */ bleed: number; items: PdfItem[] }
export interface PdfImage { jpeg: Uint8Array; width: number; height: number }

const POINTS = 72 / 25.4;
/** #24060d, the colour of every code. */
const CODE_COLOUR = '0.141 0.024 0.051 rg';
const CUT_LINE = '0.6 G 0.15 w [1.5 1.5] 0 d';
const n = (value: number) => String(Number(value.toFixed(3)));

/** Four curves that make a circle. */
function circle(x: number, y: number, radius: number): string {
  const k = radius * 0.5523;
  const curve = (...points: number[]) => `${points.map(n).join(' ')} c`;
  return [
    `${n(x + radius)} ${n(y)} m`,
    curve(x + radius, y + k, x + k, y + radius, x, y + radius), curve(x - k, y + radius, x - radius, y + k, x - radius, y),
    curve(x - radius, y - k, x - k, y - radius, x, y - radius), curve(x + k, y - radius, x + radius, y - k, x + radius, y),
  ].join(' ');
}

function drawing(page: PdfPage): string {
  // From here on, one unit is a millimetre and y runs downwards.
  const lines = [`${n(POINTS)} 0 0 ${n(-POINTS)} 0 ${n(page.height * POINTS)} cm`];
  for (const { image, x, y, width, height, codes, cut, folds = [] } of page.items) {
    lines.push(`q ${n(width)} 0 0 ${n(-height)} ${n(x)} ${n(y + height)} cm /Im${image} Do Q`);
    for (const code of codes) {
      const unit = code.turned ? -code.module : code.module;
      const shift = code.turned ? code.size : 0;
      lines.push(`q ${n(unit)} 0 0 ${n(unit)} ${n(code.x + shift)} ${n(code.y + shift)} cm ${CODE_COLOUR}`);
      lines.push(`${code.runs.map(([column, row, length]) => `${column} ${row} ${length} 1 re`).join(' ')} f Q`);
    }
    if (cut === 'box') lines.push(`q ${CUT_LINE} ${n(x)} ${n(y)} ${n(width)} ${n(height)} re S Q`);
    if (cut === 'circle') lines.push(`q ${CUT_LINE} ${circle(x + width / 2, y + height / 2, width / 2)} s Q`);
    for (const fold of folds) lines.push(`q 0.6 G 0.15 w ${n(x)} ${n(y + fold)} m ${n(x + width)} ${n(y + fold)} l S Q`);
  }
  return lines.join('\n');
}

/** A small PDF of pictures with the codes drawn on top as shapes, so they stay sharp at any size. */
export function makePdf(images: PdfImage[], pages: PdfPage[]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (dictionary: string, stream?: Uint8Array) => {
    offsets.push(length);
    add(`${offsets.length} 0 obj\n${dictionary}\n`);
    if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); }
    add('endobj\n');
  };
  // 1 is the catalogue, 2 the page list, then the images, then a page and its drawing by turns.
  const firstPage = 3 + images.length;
  const box = (page: PdfPage, inset: number) => `[${[inset, inset, page.width - inset, page.height - inset].map((side) => n(side * POINTS)).join(' ')}]`;

  add('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${firstPage + index * 2} 0 R`).join(' ')}] >>`);
  for (const { jpeg, width, height } of images) {
    object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  }
  pages.forEach((page, index) => {
    const used = [...new Set(page.items.map((item) => item.image))].map((image) => `/Im${image} ${3 + image} 0 R`).join(' ');
    object(`<< /Type /Page /Parent 2 0 R /MediaBox ${box(page, 0)} /TrimBox ${box(page, page.bleed)} /Resources << /XObject << ${used} >> >> /Contents ${firstPage + index * 2 + 1} 0 R >>`);
    const content = encoder.encode(drawing(page));
    object(`<< /Length ${content.length} >>`, content);
  });
  const table = length;
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}`);
  add(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);

  const file = new Uint8Array(length);
  let at = 0;
  for (const part of parts) { file.set(part, at); at += part.length; }
  return file;
}
