import type { PublicCategory, PublicCombo, PublicItem, PublicMenu } from '../types';
import { comboText } from '../utils/combo';
import type { Quantities } from './useCart';

/** A combo with its dishes looked up. It is sold out as soon as one of them is. */
export type MenuCombo = PublicCombo & { dishes: PublicItem[]; available: boolean };
/** Anything that can be put in an order. Only a combo has `dishes`. */
export type Orderable = Pick<PublicItem, 'id' | 'nameEn' | 'nameTa' | 'price' | 'available'> & { imagePath?: string | null; dishes?: PublicItem[]; itemIds?: string[] };
/** What the customer agreed to: the price, and for a combo its dishes. */
export interface Seen { price: number; itemIds?: string[] }
export const sameDishes = (a: Seen, b: Seen) => [...(a.itemIds ?? [])].sort().join() === [...(b.itemIds ?? [])].sort().join();

export const COMBOS = 'combos';
/** The first and last page of the book. Category ids are UUIDs, so these cannot clash with one. */
export const COVER = 'cover';
export const VISIT = 'visit';
const COMBO_SECTION: PublicCategory = { id: COMBOS, nameEn: 'Combos', nameTa: 'காம்போ' };

export function menuCombos(menu: PublicMenu): MenuCombo[] {
  return menu.combos.map((combo) => {
    const dishes = combo.itemIds.flatMap((id) => menu.items.find((item) => item.id === id) ?? []);
    return { ...combo, dishes, available: dishes.length === combo.itemIds.length && dishes.every((dish) => dish.available) };
  });
}
const orderables = (menu: PublicMenu): Orderable[] => [...menu.items, ...menuCombos(menu)];

export interface MenuSection { category: PublicCategory; items: PublicItem[]; combos: MenuCombo[] }

const plain = (text: string) => text.normalize('NFC').toLowerCase();

/** Combos first, then dishes grouped by category, keeping those that match every word typed. Empty groups are left out. */
export function buildSections(menu: PublicMenu, query: string, vegOnly: boolean): MenuSection[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const found = (texts: string[]) => {
    const text = plain(texts.join(' '));
    return words.every((word) => text.includes(word));
  };
  const allowed = (item: PublicItem) => !vegOnly || item.foodType === 'veg';
  const matches = (item: PublicItem) => allowed(item) && found([item.nameEn, item.nameTa, item.descriptionEn, item.descriptionTa]);
  const combos = menuCombos(menu).filter((combo) =>
    combo.dishes.every(allowed) && found([combo.nameEn, combo.nameTa, ...combo.dishes.flatMap((dish) => [dish.nameEn, dish.nameTa])]));
  return [
    { category: COMBO_SECTION, items: [], combos },
    ...menu.categories.map((category) => ({ category, items: menu.items.filter((item) => item.categoryId === category.id && matches(item)), combos: [] })),
  ].filter((section) => section.items.length + section.combos.length > 0);
}

export interface CartLine { item: Orderable; quantity: number }

/** The name in the message to the restaurant: a combo also says what is in it. */
export const orderName = (item: Orderable) =>
  (item.dishes ? `${item.nameEn} (${comboText(item.dishes, (dish) => dish.nameEn)})` : item.nameEn);

export function cartLines(menu: PublicMenu, quantities: Quantities): CartLine[] {
  const all = orderables(menu);
  return Object.entries(quantities).flatMap(([id, quantity]) => {
    const item = all.find((candidate) => candidate.id === id);
    return item?.available ? [{ item, quantity }] : [];
  });
}

const same = (a: Seen, b: Seen) => a.price === b.price && sameDishes(a, b);

export type CartChange =
  /** A new price, new dishes in a combo, or both. `from` is what the customer last agreed to. */
  | { kind: 'changed'; id: string; item: Orderable; from: Seen }
  | { kind: 'soldOut'; id: string; item: Orderable }
  /** `item` is null when the dish went before this page was loaded, so its name is unknown. */
  | { kind: 'removed'; id: string; item: Orderable | null };

/** What differs, for the dishes in the cart, between the menu the customer saw and the latest one. */
export function findChanges(seen: PublicMenu, latest: PublicMenu, quantities: Quantities): CartChange[] {
  const [seenRows, latestRows] = [orderables(seen), orderables(latest)];
  return Object.keys(quantities).flatMap((id): CartChange[] => {
    const before = seenRows.find((item) => item.id === id) ?? null;
    const now = latestRows.find((item) => item.id === id);
    if (!now) return [{ kind: 'removed', id, item: before }];
    if (!now.available) return [{ kind: 'soldOut', id, item: now }];
    return before && !same(before, now) ? [{ kind: 'changed', id, item: now, from: { price: before.price, itemIds: before.itemIds } }] : [];
  });
}

/** Adds newly found changes to ones the customer has not acknowledged yet, one entry per dish. */
export function mergeChanges(pending: CartChange[], found: CartChange[]): CartChange[] {
  const byDish = new Map(pending.map((change) => [change.id, change]));
  for (const change of found) {
    const earlier = byDish.get(change.id);
    const merged = change.kind === 'changed' && earlier?.kind === 'changed' ? { ...change, from: earlier.from } : change;
    if (merged.kind === 'changed' && same(merged.from, merged.item)) byDish.delete(change.id);
    else byDish.set(change.id, merged);
  }
  return [...byDish.values()];
}
