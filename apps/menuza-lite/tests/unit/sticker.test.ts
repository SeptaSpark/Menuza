import { describe, expect, it } from 'vitest';
import { makePdf, type PdfPage } from '../../src/utils/pdf';
import { sheetPlan, STICKER_FORMATS } from '../../src/utils/sticker';

describe('sticker sheets', () => {
  it('fill the page with copies of one sticker', () => {
    expect(sheetPlan(1, 'small')).toEqual([Array(9).fill(0)]);
    expect(sheetPlan(1, 'large')).toEqual([[0]]);
  });
  it('hold as many round stickers and table tents as fit', () => {
    expect([sheetPlan(1, 'round-small'), sheetPlan(1, 'round-medium'), sheetPlan(1, 'tent')].map((sheets) => sheets[0]?.length)).toEqual([12, 6, 2]);
  });
  it('stay inside the edge that home printers leave blank', () => {
    for (const { width, height, across, down } of Object.values(STICKER_FORMATS)) {
      expect(210 - width * across - 3 * (across - 1)).toBeGreaterThanOrEqual(12);
      expect(297 - height * down - 3 * (down - 1)).toBeGreaterThanOrEqual(12);
    }
  });
  it('hold every table once', () => {
    expect(sheetPlan(11, 'small').map((sheet) => sheet.length)).toEqual([9, 2]);
    expect(sheetPlan(5, 'medium').flat()).toEqual([0, 1, 2, 3, 4]);
  });
});

it('writes a PDF whose index points at every object, in real sizes', () => {
  const page: PdfPage = {
    width: 66, height: 91, bleed: 3,
    items: [{ image: 0, x: 0, y: 0, width: 66, height: 91, codes: [{ runs: [[4, 4, 7]], x: 10, y: 20, size: 45, module: 1 }] }],
  };
  const text = Buffer.from(makePdf([{ jpeg: new Uint8Array([255, 216, 255, 217]), width: 1, height: 1 }], [page, page])).toString('latin1');
  const table = Number(/startxref\n(\d+)/.exec(text)?.[1]);
  expect(text.slice(table, table + 4)).toBe('xref');
  const offsets = [...text.slice(table).matchAll(/(\d{10}) 00000 n/g)].map((match) => Number(match[1]));
  expect(offsets).toHaveLength(7);
  offsets.forEach((offset, index) => expect(text.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true));
  // 66 x 91 mm in points, cut to 60 x 85.
  expect(text).toContain('/MediaBox [0 0 187.087 257.953] /TrimBox [8.504 8.504 178.583 249.449]');
  expect(text).toContain('/Count 2');
});
