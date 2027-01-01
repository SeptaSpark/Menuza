import type { MenuzaApi } from '../services/api';
import type { Business, MenuItem } from '../types';
import { slugify } from './slug';
import type { ZipEntry } from './zip';

type Cell = string | number | null;

/** A table that Excel and Google Sheets open with Tamil intact. */
export function toCsv(rows: Cell[][]): string {
  const cell = (value: Cell) => {
    if (typeof value === 'number') return String(value);
    // A spreadsheet would run text that starts like a formula.
    const text = /^[=+\-@\t\r]/.test(value ?? '') ? `'${value}` : (value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

const TYPES = { veg: 'Veg', non_veg: 'Non-veg', egg: 'Egg' } as const;
const yes = (value: boolean) => (value ? 'Yes' : 'No');

/** Everything the restaurant typed and uploaded, read fresh. A picture that cannot be fetched is counted, not fatal. */
export async function menuBackup(api: MenuzaApi, business: Business, at: Date): Promise<{ entries: ZipEntry[]; dishes: number; missing: number }> {
  const [categories, items, combos, packages, tables] = await Promise.all([
    api.menu.listCategories(business.id), api.menu.listItems(business.id), api.menu.listCombos(business.id), api.menu.listPackages(business.id), api.tables.list(business.id),
  ]);

  const wanted: { path: string; name: string }[] = [];
  const picture = (path: string | null, title: string) => {
    if (!path) return '';
    const name = `pictures/${String(wanted.length + 1).padStart(3, '0')}-${slugify(title) || 'picture'}.${path.split('.').pop() ?? 'webp'}`;
    wanted.push({ path, name });
    return name;
  };
  const logo = picture(business.logoPath, 'logo');
  const cover = picture(business.coverPath, 'cover');
  const pictureOf = new Map(items.map((item) => [item.id, picture(item.imagePath, item.nameEn)]));

  const pictures: ZipEntry[] = [];
  const queue = [...wanted];
  let missing = 0;
  const fetchNext = async (): Promise<void> => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      try {
        pictures.push({ name: next.name, bytes: await api.images.download(next.path) });
      } catch {
        missing++;
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, fetchNext));
  pictures.sort((a, b) => a.name.localeCompare(b.name));

  const place = new Map(categories.map((category, index) => [category.id, index]));
  const inOrder = [...items].sort((a, b) => (place.get(a.categoryId) ?? 0) - (place.get(b.categoryId) ?? 0) || a.position - b.position);
  const dishRow = (item: MenuItem): Cell[] => {
    const category = categories.find((row) => row.id === item.categoryId);
    return [
      category?.nameEn ?? '', category?.nameTa ?? '', yes(category?.enabled ?? false), item.nameEn, item.nameTa, item.descriptionEn, item.descriptionTa,
      item.price, yes(item.onMenu), item.guestPrice, TYPES[item.foodType], yes(!item.available), item.ingredients, item.allergens,
      item.servingG, item.calories, item.proteinG, item.carbsG, item.fatG, item.fibreG, item.sodiumMg, pictureOf.get(item.id) ?? '',
    ];
  };
  const text = (name: string, content: string): ZipEntry => ({ name, bytes: new TextEncoder().encode(content) });
  const day = at.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const nameOf = (id: string) => items.find((item) => item.id === id)?.nameEn ?? 'Deleted dish';

  return {
    dishes: items.length,
    missing,
    entries: [
      text('READ ME.txt', [
        `Menu backup of ${business.name}, saved on ${day}.`, '',
        'dishes.csv     Every dish. Opens in Excel or Google Sheets.',
        'combos.csv     Every combo.',
        'packages.csv   Every catering package.',
        'pictures       Your logo, cover and dish photos.',
        'backup.json    An exact copy, with your restaurant details, hours and tables. Keep it: SeptaMenu can use it to put your menu back.',
        '', 'Changing these files does not change your menu on SeptaMenu.', '',
      ].join('\r\n')),
      text('dishes.csv', toCsv([
        ['Category', 'Category in Tamil', 'Category shown', 'Dish', 'Dish in Tamil', 'Description', 'Description in Tamil', 'Price (INR)', 'On restaurant menu', 'Catering price per person (INR)', 'Type', 'Sold out',
          'Ingredients', 'Allergens', 'Serving (g)', 'Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fibre (g)', 'Sodium (mg)', 'Picture'],
        ...inOrder.map(dishRow),
      ])),
      text('combos.csv', toCsv([
        ['Combo', 'Combo in Tamil', 'Price (INR)', 'Dishes', 'Shown'],
        ...combos.map((combo) => [combo.nameEn, combo.nameTa, combo.price, combo.itemIds.map(nameOf).join(' + '), yes(combo.enabled)]),
      ])),
      text('packages.csv', toCsv([
        ['Package', 'Package in Tamil', 'Description', 'Description in Tamil', 'Price per person (INR)', 'Dishes', 'Shown'],
        ...packages.map((pack) => [pack.nameEn, pack.nameTa, pack.aboutEn, pack.aboutTa, pack.price, pack.itemIds.map(nameOf).join(' + '), yes(pack.enabled)]),
      ])),
      text('backup.json', JSON.stringify({
        format: 'menuza-backup', version: 1, savedAt: at.toISOString(), business, categories, items, combos, packages, tables,
        pictures: Object.fromEntries(wanted.map(({ path, name }) => [path, name])), logo, cover,
      }, null, 2)),
      ...pictures,
    ],
  };
}
