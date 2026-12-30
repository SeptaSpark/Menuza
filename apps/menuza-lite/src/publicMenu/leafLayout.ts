/** Sizes and places are parts of a hundred of the leaf, so it can be drawn at any width. The leaf is RATIO times as wide as high. */
export const RATIO = 1.8;
export interface Served<T> { dish: T; x: number; y: number; size: number }

/** Rice and breads go at the bottom, as they are served; everything else along the top. */
const MAIN = /\b(rice|biriyani|biryani|briyani|pulao|pulav|meals?|sadam|satham|pongal|idl[iy]s?|idiy?appam|dosa[is]?|uttapam|oothappam|appam|parottas?|porottas?|poori|puri|chapathi|chapati|roti|naan|noodles|upma|kichadi|khichdi|variety rice)\b/i;
export const isMain = (nameEn: string) => MAIN.test(nameEn);

const GAP = 1;
const CENTRE = 43;

function row<T>(dishes: T[], size: number, y: number): Served<T>[] {
  const start = CENTRE - (dishes.length * size + (dishes.length - 1) * GAP) / 2 + size / 2;
  return dishes.map((dish, index) => ({ dish, size, y, x: start + index * (size + GAP) }));
}
/** One row of larger servings while they fit, otherwise two rows of six small ones. */
function half<T>(dishes: T[], sizes: { upTo: number; size: number; y: number }[], small: [number, number]): Served<T>[] {
  const large = sizes.find(({ upTo }) => dishes.length <= upTo);
  return large ? row(dishes, large.size, large.y) : [...row(dishes.slice(0, 6), SMALL, small[0]), ...row(dishes.slice(6, HALF), SMALL, small[1])];
}
const SMALL = 11;
const HALF = 12;

/** Lays the dishes on the leaf. `left` is how many did not fit. */
export function layLeaf<T extends { nameEn: string }>(dishes: T[]): { served: Served<T>[]; left: number } {
  const mains = dishes.filter((dish) => isMain(dish.nameEn));
  const sides = dishes.filter((dish) => !isMain(dish.nameEn));
  const top = sides.slice(0, HALF);
  // Dishes that find no room in their own half take what is free in the other.
  const bottom = [...mains, ...sides.slice(HALF)].slice(0, HALF);
  const served = [
    ...half(top, [{ upTo: 5, size: 15, y: 27 }, { upTo: 6, size: 12, y: 27 }], [16.5, 37.5]),
    ...half(bottom, [{ upTo: 3, size: 20, y: 73 }, { upTo: 5, size: 15, y: 72 }, { upTo: 6, size: 12, y: 72 }], [62.5, 83]),
  ];
  return { served, left: dishes.length - served.length };
}
