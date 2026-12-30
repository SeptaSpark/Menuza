import type { MenuItem } from '../../types';
import type { ItemDraft } from '../../validation';

const amount = (value: number | null) => (value === null ? '' : String(value));

export function toItemDraft(item: MenuItem): ItemDraft {
  const { id: _id, businessId: _businessId, position: _position, ...fields } = item;
  return {
    ...fields, price: String(item.price), servingG: amount(item.servingG), calories: amount(item.calories),
    proteinG: amount(item.proteinG), carbsG: amount(item.carbsG), fatG: amount(item.fatG), fibreG: amount(item.fibreG), sodiumMg: amount(item.sodiumMg),
  };
}

export function newItemDraft(categoryId: string): ItemDraft {
  return {
    categoryId, nameEn: '', nameTa: '', descriptionEn: '', descriptionTa: '', price: '', foodType: 'veg', available: true,
    imagePath: null, ingredients: '', allergens: '', servingG: '', calories: '', proteinG: '', carbsG: '', fatG: '', fibreG: '', sodiumMg: '',
  };
}
