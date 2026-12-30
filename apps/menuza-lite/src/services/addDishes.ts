import type { Category, FoodType, MenuItemInput } from '../types';
import type { MenuzaApi } from './api';

const NO_DETAILS = {
  descriptionEn: '', descriptionTa: '', guestPrice: null, onMenu: true, available: true, imagePath: null, ingredients: '', allergens: '',
  servingG: null, calories: null, proteinG: null, carbsG: null, fatG: null, fibreG: null, sodiumMg: null,
} satisfies Partial<MenuItemInput>;

/** Two dishes with this in common are the same dish. */
export const nameKey = (name: string) => name.trim().toLowerCase();

export interface NewSection { nameEn: string; nameTa: string; dishes: { nameEn: string; nameTa: string; foodType: FoodType; price: number }[] }

export async function fetchNames(api: MenuzaApi, businessId: string): Promise<{ categories: Map<string, Category>; dishes: Set<string> }> {
  const [categories, items] = await Promise.all([api.menu.listCategories(businessId), api.menu.listItems(businessId)]);
  // Of two with the same name, the one that customers see.
  const byName = [...categories].sort((a, b) => Number(a.enabled) - Number(b.enabled)).map((row) => [nameKey(row.nameEn), row] as const);
  return { categories: new Map(byName), dishes: new Set(items.filter((row) => row.onMenu).map((row) => nameKey(row.nameEn))) };
}

/**
 * Adds dishes under their categories, which it makes if needed. Dishes that are on the menu are left alone,
 * so trying again after a lost connection adds nothing twice. Gives the message to show.
 */
export async function addDishes(api: MenuzaApi, businessId: string, sections: NewSection[], onAdded: (count: number) => void = () => undefined): Promise<string> {
  const now = await fetchNames(api, businessId);
  const hidden = new Set<string>();
  const categoryFor = async ({ nameEn, nameTa }: NewSection) => {
    const known = now.categories.get(nameKey(nameEn));
    if (known) {
      if (!known.enabled) hidden.add(known.nameEn);
      return known.id;
    }
    const created = await api.menu.createCategory(businessId, { nameEn, nameTa, enabled: true });
    now.categories.set(nameKey(nameEn), created);
    return created.id;
  };
  let count = 0;
  // One after another: the order here is the order on the menu.
  for (const section of sections) {
    for (const dish of section.dishes) {
      if (!now.dishes.has(nameKey(dish.nameEn))) {
        await api.menu.createItem(businessId, { ...NO_DETAILS, ...dish, categoryId: await categoryFor(section) });
        now.dishes.add(nameKey(dish.nameEn));
      }
      count += 1;
      onAdded(count);
    }
  }
  const added = count === 1 ? '1 dish added to your menu.' : `${count} dishes added to your menu.`;
  return hidden.size ? `${added} Customers cannot see ${[...hidden].join(' or ')} yet, because you have hidden it. You can show it on the Menu page.` : added;
}
