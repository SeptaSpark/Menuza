/** A word as the reader found it, with its place on the page and how sure the reader is, from 0 to 100. */
export interface Word { text: string; sure: number; x0: number; y0: number; x1: number; y1: number }
export interface Box { x0: number; y0: number; x1: number; y1: number }

/** One line of one column. */
export interface Row extends Box {
  words: Word[];
  /** Read from the right end of the line. Two when a dish has two sizes. */
  prices: (Box & { text: string; sure: number; mark: string; signed: boolean; paise: boolean })[];
  /** Where a price would stand on this line. Null if the column has no prices. */
  priceBox: Box | null;
  /** The price could also belong to the line above or below. */
  crowded: boolean;
}

const READABLE = /[\dA-Za-z₹\u0B80-\u0BFF]/;
const LETTER = /[A-Za-z\u0B80-\u0BE5]/;
/** Lines whose numbers are never prices: phone numbers, tax and licence numbers, dates, opening times and addresses. */
export const NOT_A_DISH = new RegExp([
  '\\b(ph|phone|mob|mobile|cell|tel|call|whatsapp|gst|gstin|fssai|lic|licen[cs]e|reg\\.? ?no|www|email|table no|pin ?code|pin|timings?|hours|w\\.?e\\.?f)\\b', '@', '\\d{5}[\\s-]?\\d{5}', '\\b0\\d{2,4}[\\s-]\\d{3,4}[\\s-]?\\d{4}',
  '\\bopen(ing)?\\b.*\\d', '\\d\\s*([ap]\\.?m\\.?)(\\W|$)', '\\b(est|estd|since|established)\\b\\W*(19|20)\\d\\d', '\\beffect(ive)?\\b', '\\btax(es)?\\b', '\\b(jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\\W+20\\d\\d\\b', '\\b\\d{1,2}[/.-]\\d{1,2}[/.-](\\d{4}|\\d{2})\\b', '\\b[1-9]\\d{2} ?0\\d{2}$', '\\b[1-9]\\d{5}$',
].join('|'), 'i');
/** Letters that look like digits. Only trusted where a price stands, and never without the owner. */
const LOOKS_LIKE: Record<string, string> = { O: '0', o: '0', D: '0', Q: '0', I: '1', l: '1', '|': '1', S: '5', s: '5', B: '8', G: '6', b: '6', g: '9', Z: '2', z: '2' };
export const asDigits = (text: string) => text.replace(/[OoDQIl|SsBGbgZz]/g, (letter) => LOOKS_LIKE[letter] ?? letter);
const height = ({ y0, y1 }: Box) => y1 - y0;
const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** The rupee sign is new to the reader, which takes it for one of these. */
const RUPEE = /^(₹|rs\.?|inr|re\.?|ரூ\.?|[%€$£&?=<~FTXZ*])\s*[:.]?\s*(?=\d)/i;
/** What stands before the digits of a price. */
export const priceMark = (text: string) => RUPEE.exec(text)?.[0] ?? '';

/** "120.00" and "120-00": rupees and paise. */
export const hasPaise = (text: string) => /\d[.,=–—-]\s?[0Oo]{2}\D*$/.test(text);

/** "₹ 1,200/-", "Rs.120", "120.00" and "120-00" as "1200", "120", "120" and "120"; null if it is no price. */
export function readPrice(text: string): string | null {
  const clean = text.replace(RUPEE, '').replace(/^[^\dA-Za-z₹]+/, '').replace(RUPEE, '').replace(/(?<=\d)[=–—-]\s?[0Oo]{2}\D{0,2}$/, '').replace(/[/=]?[-–—=]*[.,:;|]*$/, '').replace(/,(?=\d{3}\b)/g, '');
  // "017" is the end of a PIN code.
  if (!/^(?!0\d)\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
  const price = Number(clean);
  return price >= 1 && price <= 100_000 ? String(price) : null;
}

/** Puts words that stand beside each other into lines. The reader itself keeps prices apart from the names they belong to. */
export function toLines(words: Word[]): Word[][] {
  const lines: Word[][] = [];
  for (const word of [...words].sort((a, b) => a.x0 - b.x0)) {
    const centre = (word.y0 + word.y1) / 2;
    let best: { line: Word[]; off: number } | null = null;
    for (const line of lines) {
      const last = line.at(-1)!;
      if (word.x0 < last.x1 - height(word) * 0.5) continue;
      const off = Math.abs(centre - (last.y0 + last.y1) / 2);
      if (off < Math.min(height(word), height(last)) * 0.55 + Math.abs(height(word) - height(last)) * 0.3 && (!best || off < best.off)) best = { line, off };
    }
    if (best) best.line.push(word);
    else lines.push([word]);
  }
  return lines.sort((a, b) => (a[0]?.y0 ?? 0) - (b[0]?.y0 ?? 0));
}

/** "130/220" as two words. */
function twoPrices(word: Word): Word[] {
  const [, first = '', second = ''] = /^(\S*?\d{2,5})(?:\/-)?[/|](\D{0,3}\d{2,5}(?:\/-)?)$/.exec(word.text) ?? [];
  if (!readPrice(first) || !readPrice(second)) return [word];
  const cut = (word.x1 - word.x0) / (first.length + second.length + 0.6);
  return [{ ...word, text: first, x1: word.x0 + cut * first.length }, { ...word, text: second, x0: word.x1 - cut * second.length }];
}

/** Splits what the reader saw into columns, top to bottom and left to right, and finds the prices. */
export function toRows(found: Word[], edges = findColumns(found)): Row[] {
  const tidy = toLines(found.flatMap(twoPrices).filter(({ text }) => READABLE.test(text)));
  const size = middle(tidy.flat().map(height)) || 1;
  return [...edges, Infinity].flatMap((edge, column) => {
    const from = edges[column - 1] ?? -Infinity;
    const inside = tidy.map((words) => words.filter(({ x0 }) => x0 >= from && x0 < edge)).filter((words) => words.length);
    return withPrices(inside.sort((a, b) => (a[0]?.y0 ?? 0) - (b[0]?.y0 ?? 0)), size);
  });
}

/** The lower edge of a title that runs across the columns. */
export function titleBottom(found: Word[], edges: number[]): number {
  const lines = toLines(found.filter(({ text }) => READABLE.test(text)));
  const priced = Math.min(...lines.filter((words) => words.length > 1 && readPrice(words.at(-1)?.text ?? '')).map((words) => around(words).y0));
  return Math.max(0, ...lines.filter((words) => {
    const { y1 } = around(words);
    return y1 < priced && edges.some((edge) => words.some((word, index) => word.x0 < edge && Math.max(word.x1, index + 1 < words.length && (words[index + 1]?.x0 ?? 0) - word.x1 < height(word) * 0.8 ? words[index + 1]?.x0 ?? 0 : 0) > edge));
  }).map((words) => around(words).y1));
}

/** Where the second and later columns begin. */
export function findColumns(found: Word[]): number[] {
  const tidy = toLines(found.filter(({ text }) => READABLE.test(text)));
  const size = middle(tidy.flat().map(height)) || 1;
  // Text that starts well after a price belongs to the next column.
  const starts: number[] = [];
  for (const words of tidy) {
    words.forEach((word, index) => {
      const before = words[index - 1];
      if (before && readPrice(before.text) && LETTER.test(word.text) && word.x0 - before.x1 > size * 0.9) starts.push(word.x0);
    });
  }
  starts.sort((a, b) => a - b);
  const columns: number[][] = [];
  for (const start of starts) {
    const last = columns.at(-1);
    if (last && start - (last.at(-1) ?? 0) < size * 3) last.push(start);
    else columns.push([start]);
  }
  // A few words after a number inside a column are not another column.
  const most = Math.max(0, ...columns.map((group) => group.length));
  const prices = tidy.flat().filter(({ text }) => readPrice(text));
  const edges: number[] = [];
  for (const group of columns.filter(({ length }) => length >= Math.max(2, most * 0.2))) {
    const edge = (group[0] ?? 0) - size * 0.6;
    // Every column has its own prices. Without them this is the second word of names whose first word was missed.
    const before = edges.at(-1) ?? -Infinity;
    if (prices.filter(({ x0 }) => x0 > before && x0 < edge).length >= Math.max(2, group.length * 0.3)) edges.push(edge);
  }
  return edges;
}

function withPrices(lines: Word[][], size: number): Row[] {
  const rows = lines.map((words): Row => {
    const box = around(words);
    const row: Row = { ...box, words: [...words], prices: [], priceBox: null, crowded: false };
    if (NOT_A_DISH.test(words.map(({ text }) => text).join(' '))) return row;
    while (row.words.length > 1) {
      const last = row.words.at(-1);
      const price = last && readPrice(last.text);
      if (!last || !price) break;
      const before = row.words.at(-2);
      // "Chicken 65" has a number of its own; a price stands apart from the name.
      if (row.prices.length && before && LETTER.test(before.text) && last.x0 - before.x1 < size * 0.7) break;
      row.words.pop();
      row.prices.unshift({ ...last, text: price, mark: priceMark(last.text), signed: Boolean(priceMark(last.text)), paise: hasPaise(last.text) });
      if (row.prices.length === 2) break;
    }
    // "₹" or "Rs." read as a word of its own, or as a digit.
    const stray = row.prices.length === 2 ? row.prices.findIndex(({ text }) => Number(text) < 10) : -1;
    if (stray >= 0) {
      row.prices.splice(stray, 1);
      const [price] = row.prices;
      if (price) price.sure = 0;
    }
    while (row.prices.length && row.words.length > 1 && /^(₹|rs\.?|inr|ரூ\.?|[%€$£&?=<~FTXZ*|:.-]+)$/i.test(row.words.at(-1)?.text ?? '')) {
      row.words.pop();
      for (const price of row.prices) price.signed = true;
    }
    if (!row.words.some(({ text }) => LETTER.test(text))) row.prices = [];
    return row;
  });
  // Where the prices of this column stand.
  const priced = lines.map((words, index) => ({ words, row: rows[index] })).filter(({ row }) => row?.prices.length);
  if (priced.length < 2) return rows;
  const right = middle(priced.map(({ words }) => words.at(-1)?.x1 ?? 0));
  const left = middle(priced.map(({ words, row }) => words.at(-(row?.prices.length ?? 1))?.x0 ?? 0));
  const centre = (box: Box) => (box.y0 + box.y1) / 2;
  for (const [index, row] of rows.entries()) {
    const [price] = row.prices;
    const [name, number] = (lines[index] ?? []).slice(-2);
    // "Paneer 65", with its price lost: the number stands by the name and far from the other prices.
    if (!price || row.prices.length > 1 || price.signed || !name || !number || number.x0 - name.x1 > size * 0.9 || number.x1 > left - size * 1.5) continue;
    row.words.push(number);
    row.prices = [];
  }
  for (const row of rows) {
    const last = row.words.at(-1);
    if (row.prices.length || row.words.length < 2 || !last || NOT_A_DISH.test(row.words.map(({ text }) => text).join(' '))) continue;
    // "SO" in the price column is 50.
    const price = last.x0 > left - size * 1.5 && Math.abs(last.x1 - right) < size * 2 && last.text.length >= 2 ? readPrice(asDigits(last.text)) : null;
    if (!price) continue;
    row.words.pop();
    row.prices.push({ ...last, text: price, sure: 0, mark: '', signed: false, paise: false });
  }
  for (const [index, row] of rows.entries()) {
    const last = row.words.at(-1);
    const line = lines[index] ?? [];
    const y = line.at(-1) ?? row;
    const own = row.prices.length ? line.at(-row.prices.length)?.x0 ?? left : left;
    if (row.prices.length && last) {
      // The nearest other text on the left must be clearly further away than the name on this line.
      const off = Math.abs(centre(y) - centre(last));
      const others = rows.filter((other) => other !== row && other.words.length).map((other) => Math.abs(centre(y) - centre(other.words.at(-1) ?? other)));
      row.crowded = off > size * 0.45 || Math.min(...others) < off * 2 + size * 0.3;
    }
    row.priceBox = { x0: Math.max(Math.min(left - size * 1.2, own - size * 0.4), row.prices.length ? (last?.x1 ?? 0) + 2 : 0), x1: right + size * 1.2, y0: Math.min(y.y0, y.y1 - size) - size * 0.25, y1: y.y1 + size * 0.25 };
  }
  return rows;
}

export function around(boxes: Box[]): Box {
  return {
    x0: Math.min(...boxes.map(({ x0 }) => x0)), y0: Math.min(...boxes.map(({ y0 }) => y0)),
    x1: Math.max(...boxes.map(({ x1 }) => x1)), y1: Math.max(...boxes.map(({ y1 }) => y1)),
  };
}
