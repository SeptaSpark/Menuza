import type { CateringMode, MenuItem } from '../../types';
import type { ItemDraft } from '../../validation';

const amount = (value: number | null) => (value === null ? '' : String(value));

export function toItemDraft(item: MenuItem, mode: CateringMode): ItemDraft {
  const { id: _id, businessId: _businessId, position: _position, ...fields } = item;
  return {
    ...fields, guestPrice: amount(item.guestPrice), onCatering: item.guestPrice !== null,
    // Its price is the one for functions, which must not become a restaurant price by itself.
    price: item.onMenu || mode === 'only' ? String(item.price) : '', servingG: amount(item.servingG), calories: amount(item.calories),
    proteinG: amount(item.proteinG), carbsG: amount(item.carbsG), fatG: amount(item.fatG), fibreG: amount(item.fibreG), sodiumMg: amount(item.sodiumMg),
  };
}

export function newItemDraft(categoryId: string, forCatering: boolean): ItemDraft {
  return {
    categoryId, nameEn: '', nameTa: '', descriptionEn: '', descriptionTa: '', price: '', guestPrice: '', onMenu: !forCatering, onCatering: forCatering, foodType: 'veg', available: true,
    imagePath: null, ingredients: '', allergens: '', servingG: '', calories: '', proteinG: '', carbsG: '', fatG: '', fibreG: '', sodiumMg: '',
  };
}
