import type { NewSection } from '../services/addDishes';
import { nameKey } from '../services/addDishes';
import type { FoodType } from '../types';
import { parsePrice } from '../validation';
import type { CardSection } from './scan';

export interface DraftSection { id: string; nameEn: string; nameTa: string }
export interface DraftDish {
  id: string;
  sectionId: string;
  picture: string;
  include: boolean;
  nameEn: string;
  nameTa: string;
  price: string;
  otherPrice: string | null;
  foodType: FoodType | null;
  /** False while the reader's doubt stands: the owner has neither changed nor confirmed it. */
  nameSure: boolean;
  priceSure: boolean;
}
export interface Draft { sections: DraftSection[]; dishes: DraftDish[] }
export const NO_DRAFT: Draft = { sections: [], dishes: [] };

/** Adds what was read to what is already being checked. */
export function withScan(draft: Draft, scanned: CardSection[]): Draft {
  const sections = [...draft.sections];
  const dishes = [...draft.dishes];
  for (const { nameEn, nameTa, dishes: found } of scanned) {
    const name = nameEn || (nameTa ? '' : 'Menu');
    let section = sections.find((other) => (name ? nameKey(other.nameEn) === nameKey(name) : other.nameTa === nameTa));
    if (!section) {
      section = { id: `s${sections.length}`, nameEn: name, nameTa };
      sections.push(section);
    }
    for (const dish of found) dishes.push({ ...dish, id: `d${dishes.length}`, sectionId: section.id, include: true });
  }
  return { sections, dishes };
}

export interface DishProblems { name?: string; price?: string; foodType?: string }

/** What the owner still has to look at, for each dish that will be added. */
export function findProblems({ dishes }: Draft, onMenu: ReadonlySet<string>): Map<string, DishProblems> {
  const problems = new Map<string, DishProblems>();
  const names = new Set<string>();
  for (const dish of dishes) {
    const key = nameKey(dish.nameEn);
    if (!dish.include || (key && onMenu.has(key))) continue;
    const found: DishProblems = {};
    if (!key) found.name = 'Type the English name.';
    else if (names.has(key)) found.name = 'This name is here twice. Change one, or untick it.';
    else if (!dish.nameSure) found.name = 'Not read clearly. Compare it with the picture.';
    names.add(key);
    const price = parsePrice(dish.price);
    if (!dish.price.trim()) found.price = 'Could not be read. Type the price.';
    else if (!price) found.price = 'Enter a price like 120 or 120.50.';
    else if (!dish.priceSure && dish.otherPrice) found.price = 'Two ways to read it. Which one is on the card?';
    else if (!dish.priceSure) found.price = 'Not read clearly. Compare it with the picture.';
    if (!dish.foodType) found.foodType = 'Choose one.';
    if (Object.keys(found).length) problems.set(dish.id, found);
  }
  return problems;
}

/** Whether a dish has a doubt that the owner can clear by saying "this is right". */
export const canConfirm = (dish: DraftDish, problems: DishProblems) =>
  (!dish.nameSure || !dish.priceSure) && Boolean(dish.nameEn.trim()) && Boolean(parsePrice(dish.price)) && Boolean(problems.name ?? problems.price);

/** The dishes to add, in the order of the card. */
export function toAdd({ sections, dishes }: Draft, onMenu: ReadonlySet<string>): NewSection[] {
  return sections.map(({ id, nameEn, nameTa }) => ({
    nameEn: nameEn.trim(), nameTa: nameTa.trim(),
    dishes: dishes.flatMap((dish) => {
      const price = parsePrice(dish.price);
      if (dish.sectionId !== id || !dish.include || !dish.foodType || !price || onMenu.has(nameKey(dish.nameEn))) return [];
      return [{ nameEn: dish.nameEn.trim(), nameTa: dish.nameTa.trim(), foodType: dish.foodType, price }];
    }),
  })).filter((section) => section.dishes.length);
}
