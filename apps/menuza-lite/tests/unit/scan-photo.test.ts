import { describe, expect, it } from 'vitest';
import { findCard } from '../../src/menuScan/card';
import type { Grey } from '../../src/menuScan/clean';
import type { ScannedDish } from '../../src/menuScan/dishes';
import { findLie, inPhoto, layFlat, level, type Lie } from '../../src/menuScan/flat';
import { readable } from '../../src/menuScan/scan';

const [WIDTH, HEIGHT] = [900, 1200];
const page = (paper = 255): Grey => ({ data: new Uint8Array(WIDTH * HEIGHT).fill(paper), width: WIDTH, height: HEIGHT });

/** A card with a name of uneven length and a price on each line, as small upright strokes. */
function printed(sheet: Grey, { left = 100, right = 800, top = 100, bottom = 1100, ink = 20 } = {}): Grey {
  for (let y = top, row = 0; y < bottom; y += 40, row += 1) {
    const name = 160 + ((row * 67) % 190);
    for (let x = left; x < right; x += 1) {
      const inside = x < left + name || x >= right - 60;
      if (inside && (x - left) % 10 < 4) for (let down = 0; down < 18; down += 1) sheet.data[(y + down) * WIDTH + x] = ink;
    }
  }
  return sheet;
}

/** The flat card as a camera sees it that lies like this. */
function photographed(flat: Grey, lie: Lie): Grey {
  const photo = page();
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      if ((flat.data[y * WIDTH + x] ?? 255) > 128) continue;
      const at = inPhoto(lie, x, y);
      for (const dx of [0, 1]) for (const dy of [0, 1]) photo.data[(Math.floor(at.y) + dy) * WIDTH + Math.floor(at.x) + dx] = 20;
    }
  }
  return photo;
}

describe('laying a photographed card flat', () => {
  it('leaves a straight card alone, even with names of uneven length', () => {
    const { turn, fan, lean, spread } = findLie(printed(page()));
    expect([turn, fan, lean, spread].every((slope) => Math.abs(slope) === 0)).toBe(true);
  });

  it('finds how far a card is turned', () => {
    const lie = findLie(photographed(printed(page()), { ...level(WIDTH, HEIGHT), turn: 0.05, lean: -0.05 }));
    expect(lie.turn).toBeCloseTo(0.05, 2);
    expect(lie.lean).toBeCloseTo(-0.05, 2);
    expect(Math.abs(lie.spread)).toBeLessThan(0.05);
  });

  it('levels the lines of a card photographed at an angle', () => {
    const photo = photographed(printed(page()), { ...level(WIDTH, HEIGHT), turn: 0.06, fan: -0.12 });
    const emptyLines = ({ data }: Grey) => Array.from({ length: 900 }, (_, index) => data.subarray((index + 150) * WIDTH + 100, (index + 150) * WIDTH + 800)).filter((line) => line.every((point) => point > 128)).length;
    expect(emptyLines(photo)).toBeLessThan(50);
    expect(emptyLines(layFlat(photo, findLie(photo)))).toBeGreaterThan(250);
  });
});

describe('finding the card in the photo', () => {
  it('finds a card on a table, and clears the table', () => {
    const table = page(120);
    for (let at = 0; at < table.data.length; at += 1) table.data[at] = 90 + ((at * 7919) % 60);
    for (let y = 300; y < 1000; y += 1) table.data.fill(240, y * WIDTH + 250, y * WIDTH + 750);
    const card = findCard(printed(table, { left: 290, right: 710, top: 340, bottom: 960 }));
    expect(card?.dark).toBe(false);
    expect(card?.box.x0).toBeGreaterThan(150);
    expect(card?.box.x0).toBeLessThanOrEqual(290);
    expect(card?.box.y1).toBeGreaterThanOrEqual(960);
    expect(card?.box.y1).toBeLessThan(1100);
    const copy = page(0);
    card?.onlyCard(copy);
    expect(copy.data[20 * WIDTH + 20]).toBe(255);
    expect(copy.data[600 * WIDTH + 400]).toBe(0);
  });

  it('knows light print on a dark card, and an empty photo', () => {
    expect(findCard(printed(page(30), { ink: 230 }))?.dark).toBe(true);
    expect(findCard(page())).toBeNull();
  });
});

describe('a card that could not be read', () => {
  const dishes = (...prices: string[]) => [{ nameEn: '', nameTa: '', dishes: prices.map((price): ScannedDish => ({ nameEn: 'Dosa', nameTa: '', price, otherPrice: null, priceSure: false, nameSure: false, foodType: null, place: { x0: 0, y0: 0, x1: 1, y1: 1 }, page: 0 })) }];
  it('gives nothing when only odd lines were found', () => expect(readable(dishes('20', '', '', '', '71', ''))).toEqual([]));
  it('keeps a short card, and a long one with some prices missing', () => {
    expect(readable(dishes('40'))).toHaveLength(1);
    expect(readable(dishes('40', '50', '60', '', '', '', ''))).toHaveLength(1);
  });
});
