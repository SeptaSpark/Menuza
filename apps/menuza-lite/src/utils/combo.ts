import type { FoodType } from '../types';
import { sumTotals } from './money';

export const COMBO_MIN = 2;
export const COMBO_MAX = 12;

/** Each dish once, with how many of it, in the order they were added. */
export function countIds(itemIds: string[]): [id: string, count: number][] {
  const counts = new Map<string, number>();
  for (const id of itemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts];
}

/** "2 x Idli + Filter Coffee" */
export function comboText<T extends { id: string }>(dishes: T[], name: (dish: T) => string): string {
  return countIds(dishes.map((dish) => dish.id))
    .map(([id, count]) => {
      const dish = dishes.find((candidate) => candidate.id === id);
      return dish ? `${count > 1 ? `${count} x ` : ''}${name(dish)}` : '';
    })
    .join(' + ');
}

/** What the dishes cost when ordered one by one. */
export const regularPrice = (dishes: { price: number }[]) => sumTotals(dishes.map((dish) => dish.price));

/** The strictest mark wins: one non-veg dish makes the whole combo non-veg. */
export function comboFoodType(dishes: { foodType: FoodType }[]): FoodType {
  return (['non_veg', 'egg'] as const).find((type) => dishes.some((dish) => dish.foodType === type)) ?? 'veg';
}
