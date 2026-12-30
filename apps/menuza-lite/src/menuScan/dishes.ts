import { TEMPLATES } from '../templates/starters';
import type { FoodType } from '../types';
import type { ReadPage, ReadRow } from './readPage';
import { NOT_A_DISH, readPrice, type Box } from './layout';

export interface ScannedDish {
  nameEn: string;
  nameTa: string;
  /** As text, for the owner to correct. '' if it could not be read. */
  price: string;
  /** What the price may be instead, if there were two ways to read it. */
  otherPrice: string | null;
  priceSure: boolean;
  nameSure: boolean;
  /** Null: the card does not say, so the owner must. */
  foodType: FoodType | null;
  /** Where on the page it was read. */
  place: Box;
  page: number;
}
export interface ScannedSection { nameEn: string; nameTa: string; dishes: ScannedDish[] }

const TAMIL = /[\u0B80-\u0BFF]/;
const MEAT = /\b(chicken|chiken|mutton|lamb|beef|pork|fish|meen|prawns?|shrimp|crab|squid|nethili|vanjaram|keema|kheema|kozhi|non[\s-]?veg|quail|duck|turkey|kadai fry)\b|சிக்கன்|மட்டன்|மீன்|இறால்|நண்டு|கோழி|ஆட்டு|காடை|கணவாய்|நெத்திலி|வஞ்சிரம்|அசைவ/i;
const EGG = /\b(eggs?|omelet(te)?|muttai|kalaki)\b|முட்டை|ஆம்லெட்|கலக்கி/i;
const SIZES = /^(half|full|small|medium|large|regular|qtr|quarter|single|double|mini|s|m|l)$/i;
const COLUMN_HEAD = /^((menu|card|items?|rates?|prices?|amount|name|particulars|qty|rs)\W*)+$/i;
const SURE_NAME = 65;

const plain = (text: string) => text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const known = new Map<string, { nameEn: string; nameTa: string; foodType: FoodType | null }>();
const knownSections = new Map<string, { nameEn: string; nameTa: string; foodType: null }>();
for (const { sections } of TEMPLATES) {
  for (const { nameEn, nameTa, dishes } of sections) {
    for (const name of [nameEn, nameTa]) if (name) knownSections.set(plain(name), { nameEn, nameTa, foodType: null });
    for (const dish of dishes) for (const name of [dish.nameEn, dish.nameTa]) if (name) known.set(plain(name), dish);
  }
}

/** How many letters differ, up to `limit`. */
function difference(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) row.push(Math.min((row[j - 1] ?? 0) + 1, (before[j] ?? 0) + 1, (before[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1)));
    before = row;
  }
  return before[b.length] ?? limit + 1;
}

/** The same words, allowing one wrong letter in a long word. "Veg" and "Egg" are different dishes, so short words must match. */
function sameWords(a: string, b: string): boolean {
  const [left, right] = [a.split(' '), b.split(' ')];
  return left.length === right.length && left.every((word, index) => {
    const other = right[index] ?? '';
    return word === other || (Math.min(word.length, other.length) >= 5 && difference(word, other, 1) <= 1);
  });
}

function lookUp<T>(names: Map<string, T>, name: string): T | null {
  const wanted = plain(name);
  if (!wanted) return null;
  const exact = names.get(wanted);
  if (exact) return exact;
  const close = [...new Set([...names].filter(([other]) => sameWords(wanted, other)).map(([, dish]) => dish))];
  return close.length === 1 ? close[0] ?? null : null;
}

/** English and Tamil stand beside each other on many cards. A number belongs to the words before it. */
function splitLanguages(words: { text: string }[]): { en: string; ta: string } {
  const parts = { en: [] as string[], ta: [] as string[] };
  let side: 'en' | 'ta' = 'en';
  for (const { text } of words) {
    if (TAMIL.test(text)) side = 'ta';
    else if (/[A-Za-z]/.test(text)) side = 'en';
    parts[side].push(text);
  }
  const tidy = (list: string[]) => list.join(' ').replace(/^[^\p{L}\p{N}(]+|[^\p{L}\p{M}\p{N})]+$/gu, '').replace(/\s+/g, ' ').trim();
  return {
    // A capital I and a small l look like a 1 at the start of a word.
    en: tidy(parts.en).replace(/^[a-z] (?=[A-Z])/, '').replace(/(^|\s)[1|!](?=[a-z]{2})/g, '$1I').replace(/;(?=\s|$)/g, 'i').replace(/(\d\s?)pes\b/gi, '$1pcs'),
    ta: tidy(parts.ta),
  };
}

const titled = (text: string) => (text.length > 3 && text === text.toUpperCase() && /[A-Z]/.test(text) ? text.toLowerCase().replace(/(^|[\s(/&-])\p{L}/gu, (start) => start.toUpperCase()) : text);

/** Tamil that was read as English letters: "Q&M&g". */
const isJunk = (text: string) => /[A-Za-z][&[\]{}|<>@#$%^*=_~]|[&[\]{}|<>@#$%^*=_~][A-Za-z]/.test(text);

function nameOf(all: ReadRow['words']) {
  const words = all.filter(({ text }) => !isJunk(text));
  let lost = words.length < all.length;
  let { en, ta } = splitLanguages(words);
  // "Mutton Biryani tol Lett பிரியாணி": the start and the end belong to a dish it knows, so the middle was Tamil.
  const parts = en.split(' ');
  for (let count = parts.length - 1; ta && count >= 2 && !known.has(plain(en)); count -= 1) {
    const dish = known.get(plain(parts.slice(0, count).join(' ')));
    if (!dish?.nameTa || dish.nameTa.split(' ').at(-1) !== ta.split(' ').at(-1)) continue;
    en = parts.slice(0, count).join(' ');
    ta = dish.nameTa;
    lost = true;
  }
  const match = lookUp(known, en) ?? lookUp(known, ta);
  const exact = Boolean(match && (known.get(plain(en)) || known.get(plain(ta))));
  const nameEn = titled(en) || match?.nameEn || '';
  const nameTa = (lost && exact && match?.nameTa) || ta || match?.nameTa || '';
  const both = `${nameEn} ${nameTa}`;
  const foodType: FoodType | null = MEAT.test(both) ? 'non_veg' : EGG.test(both) ? 'egg' : match?.foodType ?? null;
  // The other language must name the same dish.
  const agrees = !lost && (!en || plain(en) === plain(match?.nameEn ?? '')) && (!ta || plain(ta) === plain(match?.nameTa ?? ''));
  const nameSure = Boolean(nameEn) && ((exact && (agrees || nameTa === match?.nameTa && plain(en) === plain(match?.nameEn ?? ''))) || (!match && !lost && words.every(({ sure }) => sure >= SURE_NAME)));
  return { nameEn: nameEn.slice(0, 80).trim(), nameTa: nameTa.slice(0, 80).trim(), foodType, nameSure };
}

const tall = ({ words }: ReadRow) => Math.max(0, ...words.map(({ y0, y1 }) => y1 - y0));

/** Puts the dishes of all pages under their headings. Lines that are neither are left out. */
export function toSections(pages: ReadPage[]): ScannedSection[] {
  const sections: ScannedSection[] = [];
  let heading = { nameEn: '', nameTa: '' };
  let section: ScannedSection | null = null;
  let sizes: string[] = [];
  let last: ReadRow | null = null;

  pages.forEach(({ rows }, page) => {
    last = null;
    const hasPrices = rows.some((row) => row.prices.length);
    for (const row of rows) {
      const words = row.words.filter(({ text }) => /[\p{L}\p{N}]/u.test(text));
      const labels = words.filter(({ text }) => SIZES.test(plain(text))).map(({ text }) => titled(text.replace(/[^A-Za-z]/g, '')));
      const text = words.map((word) => word.text).join(' ');
      if (!row.prices.length) {
        if (NOT_A_DISH.test(row.words.map((word) => word.text).join(' '))) continue;
        // "Half  Full" above two columns of prices.
        if (labels.length === 2 && words.length <= 3) {
          sizes = labels;
          continue;
        }
        // A dish that the reader found, with a price it could not read.
        const { en, ta } = splitLanguages(words);
        const isDish = (list: typeof words) => {
          const name = splitLanguages(list);
          return Boolean(lookUp(known, name.en || name.ta)) && !lookUp(knownSections, name.en || name.ta);
        };
        const end = words.at(-1)?.text ?? '';
        const lostPrice = words.length > 1 && (/^[A-Za-z₹]{0,2}\d{2,}\D{0,2}$/.test(end) || (end.length < 4 && isDish(words.slice(0, -1))));
        if ((last || heading.nameEn || heading.nameTa) && hasPrices && (lostPrice || isDish(words)) && words.some(({ sure }) => sure > 50)) {
          add(lostPrice ? { ...row, words: words.slice(0, -1) } : row, [''], page);
          last = row;
          continue;
        }
        const letters = text.replace(/[^\p{L}]/gu, '').length;
        const capitals = /[A-Z]{3}/.test(text) && text === text.toUpperCase();
        // "Crisp dosa with potato masala"
        const sentence = words.slice(1).filter((word) => /^[a-z]{3}/.test(word.text)).length >= 2;
        const below: boolean = last !== null && !capitals && (sentence || tall(row) < tall(last) * 0.8);
        if (letters < 3 || words.length > 6 || below || !words.some(({ sure }) => sure > 25)) continue;
        // The heads of a table: "Item", "Rate".
        if (COLUMN_HEAD.test(en) && !ta) continue;
        const match = lookUp(knownSections, en) ?? lookUp(knownSections, ta);
        heading = { nameEn: titled(en) || match?.nameEn || '', nameTa: ta || match?.nameTa || '' };
        section = null;
        sizes = [];
        continue;
      }
      if (text.replace(/[^\p{L}]/gu, '').length < 2) continue;
      add(row, row.prices, page, row.others);
      last = row;
    }
  });

  function add(row: ReadRow, prices: string[], page: number, others: (string | null)[] = []) {
    if (!section) {
      section = { nameEn: heading.nameEn.slice(0, 60).trim(), nameTa: heading.nameTa.slice(0, 60).trim(), dishes: [] };
      sections.push(section);
    }
    const name = nameOf(row.words);
    const { x0, y0, x1, y1 } = row;
    prices.forEach((price, index) => {
      const size = prices.length > 1 ? sizes[index] ?? '' : '';
      section?.dishes.push({
        ...name, nameEn: size && name.nameEn ? `${name.nameEn} (${size})` : name.nameEn, nameTa: name.nameTa && size ? `${name.nameTa} (${size})` : name.nameTa,
        // Two prices without a heading need the owner to say what they are.
        nameSure: name.nameSure && (prices.length === 1 || Boolean(size)), price: !row.priceSure && Number(price) < 10 ? '' : readPrice(price) ?? '', otherPrice: row.priceSure ? null : others[index] ?? null, priceSure: row.priceSure, place: { x0, y0, x1, y1 }, page,
      });
    });
  }

  // Headings that continue on another page or column.
  return sections.reduce<ScannedSection[]>((all, next) => {
    const same = all.find((other) => next.nameEn && plain(other.nameEn) === plain(next.nameEn));
    if (same) same.dishes.push(...next.dishes);
    else all.push(next);
    return all;
  }, []);
}
