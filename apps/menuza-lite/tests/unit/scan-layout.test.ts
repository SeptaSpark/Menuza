import { describe, expect, it } from 'vitest';
import { cleanPage, isDark } from '../../src/menuScan/clean';
import { cut, type Engine } from '../../src/menuScan/engine';
import { findColumns, priceMark, readPrice, toRows, type Word } from '../../src/menuScan/layout';
import { photoProblem } from '../../src/menuScan/quality';
import { readPage } from '../../src/menuScan/readPage';

/** One line of print: each word with where it starts. Letters are 20 high and 10 wide. */
const line = (y: number, ...words: [x: number, text: string, sure?: number][]): Word[] =>
  words.map(([x0, text, sure = 95]) => ({ text, sure, x0, y0: y, x1: x0 + text.length * 10, y1: y + 20 }));
const summary = (words: Word[]) => toRows(words).map((row) => `${row.words.map(({ text }) => text).join(' ')} = ${row.prices.map(({ text }) => text).join('/')}`);

describe('prices on a card', () => {
  it.each([['₹1,200/-', '1200'], ['Rs.120', '120'], ['110.00', '110'], ['ரூ.45', '45'], ['120/-', '120'], ['%45', '45'], ['62.50', '62.5'], ['105-00', '105'], ['105=00', '105']])('reads %s as %s', (text, price) => expect(readPrice(text)).toBe(price));
  it.each(['Idli', '6S', '1 pc', '0', '9840012345', '7AM', ''])('does not take "%s" for a price', (text) => expect(readPrice(text)).toBeNull());
  it('knows what stands before the digits', () => expect(['₹45', 'F130', '130'].map(priceMark)).toEqual(['₹', 'F', '']));
});

describe('lines of a card', () => {
  it('keeps the number in a name, and leaves out the phone number', () => {
    expect(summary([...line(0, [0, 'Ph:'], [50, '98400'], [110, '12345']), ...line(50, [0, 'Chicken'], [80, '65'], [300, '180']), ...line(90, [0, 'Fish'], [50, 'Fry'], [300, '₹'], [320, '200'])]))
      .toEqual(['Ph: 98400 12345 = ', 'Chicken 65 = 180', 'Fish Fry = 200']);
  });

  it('reads two columns one after the other, and two sizes', () => {
    const words = [...line(0, [0, 'Idli'], [150, '40'], [300, 'Tea'], [450, '15']), ...line(40, [0, 'Biryani'], [120, '140'], [170, '240'], [300, 'Coffee'], [450, '20']), ...line(80, [0, 'Kebab'], [120, '130/220'], [300, 'Lassi'], [450, '60'])];
    expect(findColumns(words)).toHaveLength(1);
    expect(summary(words)).toEqual(['Idli = 40', 'Biryani = 140/240', 'Kebab = 130/220', 'Tea = 15', 'Coffee = 20', 'Lassi = 60']);
  });

  it('does not take the second word of a name for a column when the first was missed', () => {
    const rows = [0, 1, 2, 3, 4, 5].flatMap((index) => line(index * 40, [0, 'Idli'], [150, '40'], ...(index % 2 ? [[300, 'Vegetable'] as [number, string]] : []), [410, 'Noodle'], [600, '220']));
    expect(findColumns(rows)).toEqual([288]);
  });

  it('keeps the number of a dish apart from the price column', () => {
    const rows = ['Idli', 'Vada', 'Dosa'].flatMap((name, index) => line(index * 40, [0, name], [400, '110-00']));
    expect(summary([...rows, ...line(120, [0, 'Paneer'], [70, '65'])])[3]).toBe('Paneer 65 = ');
  });
});

describe('numbers that are not prices', () => {
  const next = [...line(100, [0, 'Idli'], [300, '40']), ...line(140, [0, 'Vada'], [300, '45'])];
  it.each(['Ph 044 2345 6789', '98400 12345', 'GSTIN 33ABCDE1234F1Z5', 'FSSAI 12419002000123', 'Licence No 4521', 'Since 1985', 'Prices from 01/04/2025', 'Open 7 AM to 10', 'Chennai 600 017', 'Chennai 600017', 'Water 500 ml', 'Sweets 1 kg', 'Idli 2 pcs', 'Mixture 250 g'])('leaves "%s" alone', (text) => {
    let x = 0;
    const words = text.split(' ').map((word): [number, string] => { const at = x; x += word.length * 10 + 10; return [at, word]; });
    expect(toRows([...line(0, ...words), ...next])[0]?.prices).toEqual([]);
  });

  it('reads letters as digits only in the price column, and never for sure', () => {
    const rows = toRows([...next, ...line(180, [0, 'Fish'], [50, 'Fry'], [290, 'l8O']), ...line(220, [0, 'Rose'], [60, 'Milk'])]);
    expect(rows[2]?.prices).toMatchObject([{ text: '180', sure: 0 }]);
    expect(rows[3]?.prices).toEqual([]);
  });
});

describe('photo and strip', () => {
  const texture = (paper: number, ink: number, soft = 1) => {
    const data = new Uint8Array(1000 * 1000);
    for (let i = 0; i < data.length; i += 1) data[i] = paper + (ink - paper) * (0.5 + 0.5 * Math.sin((i % 1000) / soft));
    return { data, width: 1000, height: 1000 };
  };
  it('warns about a dark photo first, then a blurred one, and accepts a black card', () => {
    expect(photoProblem(texture(70, 10, 40))).toBe('dark');
    expect(photoProblem(texture(230, 60, 40))).toBe('blurred');
    expect(photoProblem(texture(230, 30))).toBeNull();
    expect(photoProblem(texture(10, 160))).toBeNull();
  });

  it('reads a long strip in pieces and keeps each line once', () => {
    const page = { data: new Uint8Array(400 * 2400).fill(255), width: 400, height: 2400 };
    const all = Array.from({ length: 40 }, (_, index) => line(30 + index * 58, [0, 'Dish'], [300, String(100 + index)])).flat();
    for (const { x0, x1, y0, y1 } of all) for (let y = y0; y < y1; y += 1) page.data.fill(0, y * 400 + x0, y * 400 + x1);
    const heights: number[] = [];
    const engine: Engine = {
      tilt: () => 0, readDigits: () => [],
      readPage: (part) => {
        heights.push(part.height);
        const lines = Array.from({ length: part.height }, (_, y) => (part.data[y * part.width + 20] ?? 255) < 140);
        const first = lines.indexOf(true);
        const starts = lines.flatMap((ink, y) => (ink && !lines[y - 1] ? [y] : []));
        return starts.flatMap((y) => line(y, [12, 'Dish'], [312, String(100 + y - first)]));
      },
    };
    const { rows } = readPage(page, engine);
    expect(heights.length).toBeGreaterThan(2);
    expect(Math.max(...heights)).toBeLessThan(900);
    expect(rows).toHaveLength(40);
  });
});

describe('reading each price again', () => {
  const page = { data: new Uint8Array(600 * 300).fill(255), width: 600, height: 300 };
  const engine = (words: Word[], again: string, sure = 95): Engine => ({ tilt: () => 0, readPage: () => words, readDigits: () => [{ text: again, sure, x0: 0, y0: 0, x1: 1, y1: 1 }] });
  const card = (price: string, sure?: number) => [...line(50, [0, 'Idli'], [400, price, sure]), ...line(120, [0, 'Vada'], [400, price, sure])];
  const read = (words: Word[], again: string, sure?: number) => readPage(page, engine(words, again, sure)).rows.map((row) => [row.prices.join(), row.priceSure]);

  it('trusts a price only when every reading agrees and is sure', () => {
    expect(read(card('45'), '45')).toEqual([['45', true], ['45', true]]);
    expect(read(card('45'), '46')).toEqual([['46', false], ['46', false]]);
    expect(read(card('45', 40), '45')[0]).toEqual(['45', false]);
    expect(read(card('45'), '45', 40)[0]).toEqual(['45', false]);
  });

  it('offers both values when a price is far out of line with its neighbours', () => {
    const words = [40, 60, 745, 55, 50].flatMap((price, index) => line(index * 45, [0, 'Dish'], [400, String(price)]));
    let turn = 0;
    const { rows } = readPage(page, { ...engine(words, ''), readDigits: () => [{ text: words[Math.floor(turn++ / 2) * 2 + 1]?.text ?? '', sure: 95, x0: 0, y0: 0, x1: 1, y1: 1 }] });
    expect(rows.map(({ prices, others, priceSure }) => [prices[0], others[0], priceSure])).toEqual([['40', null, true], ['60', null, true], ['745', '45', false], ['55', null, true], ['50', null, true]]);
  });

  it('never trusts a price that was missing at first, or that stands between two lines', () => {
    expect(read([...card('45'), ...line(200, [0, 'Pongal'])], '45')[2]).toEqual(['45', false]);
    const [idli, price] = line(50, [0, 'Idli'], [400, '45']) as [Word, Word];
    expect(read([idli, { ...price, y0: 60, y1: 80 }, ...line(120, [0, 'Vada'], [400, '30'])], '45')[0]).toEqual(['45', false]);
  });

  it('suspects a rupee sign when every price begins with the same digit', () => {
    const words = [245, 230, 260, 290, 275, 285].flatMap((price, index) => line(index * 45, [0, 'Dish'], [400, String(price)]));
    const { rows } = readPage(page, { ...engine(words, ''), readDigits: (() => { let turn = 0; return () => [{ text: words[Math.floor(turn++ / 2) * 2 + 1]?.text ?? '', sure: 95, x0: 0, y0: 0, x1: 1, y1: 1 }]; })() });
    expect(rows[0]).toMatchObject({ prices: ['45'], others: ['245'] });
    expect(rows.map((row) => [row.prices[0], row.priceSure])).toEqual([['45', false], ['30', false], ['60', false], ['90', false], ['75', false], ['85', false]]);
  });
});

describe('cleaning the page', () => {
  const paper = (level: number, ink: number) => {
    const page = { data: new Uint8Array(400 * 400).fill(level), width: 400, height: 400 };
    for (let y = 100; y < 130; y += 1) for (let x = 50; x < 58; x += 1) page.data[y * 400 + x] = ink;
    for (let dot = 0; dot < 12; dot += 1) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) page.data[(126 + dy) * 400 + 90 + dot * 7 + dx] = ink;
    return page;
  };
  it.each([['dark print on a grey page', 170, 40], ['light print on a dark card', 30, 220]])('keeps letters and drops dotted lines: %s', (_, level, ink) => {
    const { data } = cleanPage(paper(level, ink), level < ink);
    expect(data[115 * 400 + 54]).toBeLessThan(60);
    expect(data[126 * 400 + 90 + 21]).toBeGreaterThan(200);
    expect(data[300 * 400 + 300]).toBeGreaterThan(240);
  });

  it('cuts a part out with a white edge', () => {
    const part = cut({ data: new Uint8Array(100).fill(0), width: 10, height: 10 }, { x0: 2, y0: 2, x1: 6, y1: 6 }, 2);
    expect([part.width, part.height, part.data[0], part.data[14 * part.width + 14]]).toEqual([32, 32, 255, 0]);
  });
});

describe('finding light print on dark paper', () => {
  const page = (paper: number, ink: number, table: number) => {
    const data = new Uint8Array(480 * 480).fill(table);
    for (let y = 60; y < 420; y += 1) for (let x = 60; x < 420; x += 1) data[y * 480 + x] = y % 24 < 12 && x % 9 < 3 && x > 90 && x < 300 ? ink : paper;
    return { data, width: 480, height: 480 };
  };
  it('looks at the print, not at the table around the card', () => {
    expect(isDark(page(240, 30, 60))).toBe(false);
    expect(isDark(page(20, 220, 60))).toBe(true);
    expect(isDark(page(20, 220, 230))).toBe(true);
  });
});
