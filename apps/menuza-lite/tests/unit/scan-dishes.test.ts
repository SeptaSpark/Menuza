import { level } from '../../src/menuScan/flat';
import { describe, expect, it } from 'vitest';
import { toSections } from '../../src/menuScan/dishes';
import { canConfirm, findProblems, NO_DRAFT, toAdd, withScan } from '../../src/menuScan/draft';
import type { ReadRow } from '../../src/menuScan/readPage';

const row = (index: number, text: string, prices: string[] = [], { sure = 95, high = 20, priceSure = true } = {}): ReadRow => {
  const words = text.split(' ').map((word, at) => ({ text: word, sure, x0: at * 80, y0: index * 40, x1: at * 80 + 70, y1: index * 40 + high }));
  return { words, prices, others: [], gap: null, priceSure, x0: 0, y0: index * 40, x1: 500, y1: index * 40 + high };
};
const read = (...rows: ReadRow[]) => toSections([{ rows, lie: level(500, 900) }]);
const only = (text: string, options = {}) => {
  const dish = read(row(0, text, ['50'], options))[0]?.dishes[0];
  if (!dish) throw new Error('No dish');
  return dish;
};

describe('dishes from a card', () => {
  it('puts them under headings, and leaves out titles and descriptions', () => {
    const sections = read(row(0, 'MARINA MESS'), row(1, 'TIFFIN'), row(2, 'Masala Dosa', ['110']), row(3, 'Crisp dosa with potato masala'), row(4, 'Ghee Roast', ['130']), row(5, 'DRINKS'), row(6, 'Filter Coffee', ['35']));
    expect(sections.map(({ nameEn, dishes }) => [nameEn, dishes.map((dish) => dish.nameEn)])).toEqual([['Tiffin', ['Masala Dosa', 'Ghee Roast']], ['Drinks', ['Filter Coffee']]]);
  });

  it('makes two dishes of two sizes, and asks when the sizes have no name', () => {
    const [section] = read(row(0, 'Biryani'), row(1, 'Half Full'), row(2, 'Mutton Biryani', ['190', '340']));
    expect(section?.dishes.map(({ nameEn, price, nameSure }) => [nameEn, price, nameSure])).toEqual([['Mutton Biryani (Half)', '190', true], ['Mutton Biryani (Full)', '340', true]]);
    expect(read(row(0, 'Mutton Biryani', ['190', '340']))[0]?.dishes.every((dish) => !dish.nameSure)).toBe(true);
  });

  it('keeps English and Tamil apart, with the number beside each', () => {
    expect(only('Chicken 65 சிக்கன் 65')).toMatchObject({ nameEn: 'Chicken 65', nameTa: 'சிக்கன் 65', foodType: 'non_veg', nameSure: true });
  });

  it('fills the other language only for a dish it knows', () => {
    expect(only('Masala Dosa')).toMatchObject({ nameTa: 'மசாலா தோசை', foodType: 'veg' });
    expect(only('மசாலா தோசை')).toMatchObject({ nameEn: 'Masala Dosa', foodType: 'veg' });
    expect(only('House Special Cooler')).toMatchObject({ nameTa: '', foodType: null });
    expect(only('ராஜா விருந்து')).toMatchObject({ nameEn: '', nameSure: false });
  });

  it('never confuses short words, and never calls meat or egg veg', () => {
    expect(only('Egg Biryani').foodType).toBe('egg');
    for (const name of ['Fish Curry', 'Mutton Kola Urundai', 'நண்டு மசாலா', 'Prawn Biryani']) expect(only(name).foodType, name).toBe('non_veg');
    expect(only('Eggless Cake').foodType).not.toBe('egg');
  });

  it('marks unclear names and keeps the doubt about a price', () => {
    expect(only('Hyderabdi Specal', { sure: 40 }).nameSure).toBe(false);
    expect(only('Kothu Parotta Q&M&g பரோட்டா').nameSure).toBe(false);
    expect(only('Masala Dosa', { priceSure: false }).priceSure).toBe(false);
  });

  it('keeps a known dish whose price could not be read', () => {
    const [section] = read(row(0, 'Tiffin'), row(1, 'Idli', ['40']), row(2, 'Masala Dosa'));
    expect(section?.dishes.map(({ nameEn, price }) => [nameEn, price])).toEqual([['Idli', '40'], ['Masala Dosa', '']]);
  });
});

describe('checking the dishes', () => {
  const scanned = (over = {}) => [{ nameEn: 'Tiffin', nameTa: '', dishes: [{ nameEn: 'Idli', nameTa: '', price: '40', priceSure: true, otherPrice: null, nameSure: true, foodType: 'veg' as const, picture: '', ...over }] }];
  const problems = (over: object, onMenu: string[] = []) => [...findProblems(withScan(NO_DRAFT, scanned(over)), new Set(onMenu)).values()][0];

  it('finds everything the owner must settle', () => {
    expect(problems({})).toBeUndefined();
    expect(problems({ priceSure: false })?.price).toMatch(/Compare/);
    expect(problems({ price: '' })?.price).toMatch(/Type the price/);
    expect(problems({ price: '0' })?.price).toMatch(/like 120/);
    expect(problems({ nameEn: '' })?.name).toMatch(/English/);
    expect(problems({ foodType: null })?.foodType).toBeDefined();
    expect(problems({ priceSure: false, price: '' }, ['idli'])).toBeUndefined();
  });

  it('lets a doubt be confirmed only when there is something to confirm', () => {
    const [dish] = withScan(NO_DRAFT, scanned({ priceSure: false })).dishes;
    if (!dish) throw new Error('No dish');
    expect(canConfirm(dish, { price: 'x' })).toBe(true);
    expect(canConfirm({ ...dish, price: '' }, { price: 'x' })).toBe(false);
  });

  it('joins a second page to the same category and marks repeats', () => {
    const draft = withScan(withScan(NO_DRAFT, scanned()), scanned());
    expect(draft.sections).toHaveLength(1);
    expect([...findProblems(draft, new Set()).keys()]).toEqual(['d1']);
    expect(toAdd(draft, new Set(['idli']))).toEqual([]);
  });
});
