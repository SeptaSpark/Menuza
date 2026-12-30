import type { MenuItem } from '../../types';

export type DishStatus = 'all' | 'available' | 'sold_out' | 'no_tamil';
export interface DishFilter { search: string; categoryId: string; status: DishStatus }
export const NO_FILTER: DishFilter = { search: '', categoryId: '', status: 'all' };

export const STATUS_LABELS: Record<DishStatus, string> = { all: 'All dishes', available: 'Available', sold_out: 'Sold out', no_tamil: 'No Tamil name' };
export function toDishStatus(value: string | null): DishStatus {
  return value === 'available' || value === 'sold_out' || value === 'no_tamil' ? value : 'all';
}

export function isFiltering({ search, categoryId, status }: DishFilter): boolean {
  return Boolean(search.trim() || categoryId) || status !== 'all';
}

export function matches(item: MenuItem, { search, categoryId, status }: DishFilter): boolean {
  if (categoryId && item.categoryId !== categoryId) return false;
  if (status === 'available' && !item.available) return false;
  if (status === 'sold_out' && item.available) return false;
  if (status === 'no_tamil' && item.nameTa) return false;
  // NFC: the same Tamil letter can be typed as one character or two.
  const plain = (text: string) => text.normalize('NFC').toLowerCase();
  return plain(`${item.nameEn} ${item.nameTa}`).includes(plain(search.trim()));
}
