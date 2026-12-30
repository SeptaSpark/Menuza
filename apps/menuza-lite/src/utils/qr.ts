import qrcode from 'qrcode-generator';

/** Blank modules around the code. Scanners need four. */
const QUIET = 4;

export interface QrLabel { title: string; subtitle: string }

/** A row of dark modules: the column and row where it starts, and its length. */
export type Run = [column: number, row: number, length: number];

/** The dark modules on a grid of `count` units, blank border included. 'Q' still reads when a quarter of the code is worn off, 'M' when 15% is. */
export function qrRuns(url: string, level: 'M' | 'Q'): { count: number; runs: Run[] } {
  const qr = qrcode(0, level);
  qr.addData(url);
  qr.make();
  const modules = qr.getModuleCount();
  const runs: Run[] = [];
  for (let row = 0; row < modules; row++) {
    for (let column = 0; column < modules; column++) {
      if (!qr.isDark(row, column)) continue;
      let length = 1;
      while (column + length < modules && qr.isDark(row, column + length)) length++;
      runs.push([column + QUIET, row + QUIET, length]);
      column += length;
    }
  }
  return { count: modules + QUIET * 2, runs };
}

/** One SVG path for the dark modules, on a grid of `size` units including the quiet zone. */
export function qrPath(url: string): { size: number; path: string } {
  const { count, runs } = qrRuns(url, 'M');
  return { size: count, path: runs.map(([column, row, length]) => `M${column} ${row}h${length}v1h-${length}z`).join('') };
}

const FONT = "'Anek Tamil Variable', 'Noto Sans Tamil', 'Nirmala UI', system-ui, sans-serif";
const escapeXml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The name on one line, or in smaller letters on two of about equal length, with the size to use for each. */
function titleLines(title: string): { text: string; y: number; size: number }[] {
  if (title.length <= 27) return [{ text: title, y: 1050, size: 64 }];
  const words = title.split(/\s+/);
  const longest = (at: number) => Math.max(words.slice(0, at).join(' ').length, words.slice(at).join(' ').length);
  let split = 1;
  for (let at = 2; at < words.length; at++) if (longest(at) < longest(split)) split = at;
  if (words.length < 2) return [{ text: title, y: 1050, size: 64 }];
  return [{ text: words.slice(0, split).join(' '), y: 1025, size: 46 }, { text: words.slice(split).join(' '), y: 1077, size: 46 }];
}

/** A standalone file with the label underneath, for a print shop. */
export function qrSvgFile(url: string, label: QrLabel): string {
  const { size, path } = qrPath(url);
  const scale = 1000 / size;
  // textLength only squeezes names that would otherwise run off the card.
  const fit = (text: string, perLetter: number) => (text.length * perLetter > 920 ? ' textLength="920" lengthAdjust="spacingAndGlyphs"' : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1180" width="1000" height="1180">`
    + `<rect width="1000" height="1180" fill="#fff"/><path transform="scale(${scale})" d="${path}" fill="#24060d"/>`
    + `<g fill="#24060d" text-anchor="middle" font-family="${FONT}">`
    + titleLines(label.title).map(({ text, y, size: letters }) => `<text x="500" y="${y}" font-size="${letters}" font-weight="700"${fit(text, letters * 0.53)}>${escapeXml(text)}</text>`).join('')
    + `<text x="500" y="1125" font-size="44"${fit(label.subtitle, 23)}>${escapeXml(label.subtitle)}</text></g></svg>`;
}

export async function qrPngFile(url: string, label: QrLabel): Promise<Blob> {
  const { size, path } = qrPath(url);
  const canvas = document.createElement('canvas');
  // Whole pixels per module keep the edges sharp.
  const module = Math.ceil(1000 / size);
  const width = module * size;
  canvas.width = width;
  canvas.height = Math.round(width * 1.18);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#24060d';
  context.save();
  context.scale(module, module);
  context.fill(new Path2D(path));
  context.restore();
  context.textAlign = 'center';
  for (const { text, y, size: letters } of titleLines(label.title)) {
    context.font = `700 ${(width * letters) / 1000}px ${FONT}`;
    context.fillText(text, width / 2, (width * y) / 1000, width * 0.92);
  }
  context.font = `400 ${width * 0.044}px ${FONT}`;
  context.fillText(label.subtitle, width / 2, width * 1.125, width * 0.92);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image'))), 'image/png'));
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** "T01", 5 -> T01..T05. Continues after codes already in use. */
export function nextTableCodes(existing: string[], count: number): string[] {
  const used = new Set(existing);
  const codes: string[] = [];
  for (let n = 1; codes.length < count; n++) {
    const code = `T${String(n).padStart(2, '0')}`;
    if (!used.has(code)) codes.push(code);
  }
  return codes;
}
