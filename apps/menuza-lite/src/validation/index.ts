import type { BusinessInput, CategoryInput, ComboInput, MenuItemInput, OpeningHours } from '../types';
import { COMBO_MAX, COMBO_MIN } from '../utils/combo';
import { isPhone, normalizeWhatsApp } from '../utils/phone';
import { normalizeReviewLink } from '../utils/reviewLink';
import { slugError } from '../utils/slug';

/** Field name -> message. Empty means valid. The limits match the checks in supabase/migrations. */
export type FieldErrors<T> = Partial<Record<keyof T, string>>;
export type Validated<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors<T> };

function finish<T>(value: T, errors: FieldErrors<T>): Validated<T> {
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

export const PRICE_MAX = 100_000;

/** Accepts "120", "120.50", "1,200" and "1,00,000". Refuses "12,50", which might mean 12.50 or 1,250. */
export function parsePrice(text: string): number | null {
  const clean = text.trim().replace(/^₹\s*/, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+|\d{1,2}(,\d{2})*,\d{3})(\.\d{1,2})?$/.test(clean)) return null;
  const price = Number(clean.replace(/,/g, ''));
  return price <= PRICE_MAX ? price : null;
}

/** '' -> null (not supplied); otherwise a number from 0 with at most one decimal, or an error. */
export function parseOptionalAmount(text: string): { value: number | null } | { error: string } {
  const clean = text.trim();
  if (!clean) return { value: null };
  if (!/^\d{1,5}(\.\d)?$/.test(clean)) return { error: 'Enter a number from 0 to 99999, with at most one decimal, like 12.5.' };
  return { value: Number(clean) };
}

export type CategoryDraft = CategoryInput;
export function validateCategory(draft: CategoryDraft): Validated<CategoryInput> {
  const value = { ...draft, nameEn: draft.nameEn.trim(), nameTa: draft.nameTa.trim() };
  const errors: FieldErrors<CategoryInput> = {};
  if (!value.nameEn) errors.nameEn = 'Enter the category name in English.';
  else if (value.nameEn.length > 60) errors.nameEn = 'Use at most 60 characters.';
  if (value.nameTa.length > 60) errors.nameTa = 'Use at most 60 characters.';
  return finish(value, errors);
}

/** The combo form as typed: the price is still text. */
export type ComboDraft = Omit<ComboInput, 'price'> & { price: string };
export function validateCombo(draft: ComboDraft): Validated<ComboInput> {
  const errors: FieldErrors<ComboInput> = {};
  const price = parsePrice(draft.price);
  const value = { ...draft, nameEn: draft.nameEn.trim(), nameTa: draft.nameTa.trim(), price: price ?? 0 };
  if (!value.nameEn) errors.nameEn = 'Enter the combo name in English.';
  else if (value.nameEn.length > 80) errors.nameEn = 'Use at most 80 characters.';
  if (value.nameTa.length > 80) errors.nameTa = 'Use at most 80 characters.';
  if (value.itemIds.length < COMBO_MIN) errors.itemIds = `Add at least ${COMBO_MIN} dishes.`;
  else if (value.itemIds.length > COMBO_MAX) errors.itemIds = `Use at most ${COMBO_MAX} dishes.`;
  if (price === null) errors.price = 'Enter the price in rupees, like 120 or 120.50.';
  return finish(value, errors);
}

type AmountField = 'servingG' | 'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'fibreG' | 'sodiumMg';
/** The dish form as typed: numbers are still text. */
export type ItemDraft = Omit<MenuItemInput, 'price' | AmountField> & Record<'price' | AmountField, string>;

export function validateItem(draft: ItemDraft): Validated<MenuItemInput> {
  const errors: FieldErrors<MenuItemInput> = {};
  const text = {
    nameEn: draft.nameEn.trim(), nameTa: draft.nameTa.trim(),
    descriptionEn: draft.descriptionEn.trim(), descriptionTa: draft.descriptionTa.trim(),
    ingredients: draft.ingredients.trim(), allergens: draft.allergens.trim(),
  };
  if (!text.nameEn) errors.nameEn = 'Enter the dish name in English.';
  const limits: [keyof typeof text, number][] = [
    ['nameEn', 80], ['nameTa', 80], ['descriptionEn', 400], ['descriptionTa', 400], ['ingredients', 400], ['allergens', 200],
  ];
  for (const [field, max] of limits) if (text[field].length > max) errors[field] = `Use at most ${max} characters.`;
  if (!draft.categoryId) errors.categoryId = 'Choose a category.';

  const price = parsePrice(draft.price);
  if (price === null) errors.price = 'Enter the price in rupees, like 120 or 120.50.';

  const amount = (field: AmountField): number | null => {
    const parsed = parseOptionalAmount(draft[field]);
    if ('error' in parsed) {
      errors[field] = parsed.error;
      return null;
    }
    return parsed.value;
  };
  return finish(
    {
      ...draft, ...text, price: price ?? 0,
      servingG: amount('servingG'), calories: amount('calories'), proteinG: amount('proteinG'),
      carbsG: amount('carbsG'), fatG: amount('fatG'), fibreG: amount('fibreG'), sodiumMg: amount('sodiumMg'),
    },
    errors,
  );
}

export function hoursError(hours: OpeningHours): string | null {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const day of hours) {
    for (const { open, close } of day) {
      if (!time.test(open) || !time.test(close)) return 'Fill in both the opening and closing time.';
      if (open === close) return 'Opening and closing time cannot be the same.';
    }
    // "HH:MM" sorts as text. Only the last range of a day may run past midnight.
    const sorted = [...day].sort((a, b) => a.open.localeCompare(b.open));
    const overlaps = sorted.some((range, index) => {
      const next = sorted[index + 1];
      return next !== undefined && (range.close < range.open || range.close > next.open);
    });
    if (overlaps) return 'These opening times overlap. Change one of them.';
  }
  return null;
}

/** Images are saved separately, so they are not part of this form. */
export type BusinessDraft = Omit<BusinessInput, 'logoPath' | 'coverPath' | 'status'>;
export function validateBusiness(draft: BusinessDraft): Validated<BusinessDraft> {
  const errors: FieldErrors<BusinessDraft> = {};
  const whatsapp = normalizeWhatsApp(draft.whatsapp);
  const googleReviewUrl = normalizeReviewLink(draft.googleReviewUrl);
  const value: BusinessDraft = {
    ...draft, googleReviewUrl: googleReviewUrl ?? draft.googleReviewUrl,
    name: draft.name.trim(), slug: draft.slug.trim(), description: draft.description.trim(),
    descriptionTa: draft.descriptionTa.trim(), address: draft.address.trim(), phone: draft.phone.trim(),
    whatsapp: whatsapp ?? draft.whatsapp,
  };
  if (value.name.length < 2) errors.name = 'Enter your restaurant’s name.';
  else if (value.name.length > 80) errors.name = 'Use at most 80 characters.';
  const slugProblem = slugError(value.slug);
  if (slugProblem) errors.slug = slugProblem;
  if (value.description.length > 300) errors.description = 'Use at most 300 characters.';
  if (value.descriptionTa.length > 300) errors.descriptionTa = 'Use at most 300 characters.';
  if (value.address.length < 5) errors.address = 'Enter the address customers should come to.';
  else if (value.address.length > 250) errors.address = 'Use at most 250 characters.';
  if (!isPhone(value.phone)) errors.phone = 'Enter a phone number, like +91 98400 12345.';
  if (!whatsapp) errors.whatsapp = 'Enter a WhatsApp number, like 98400 12345 or +91 98400 12345.';
  if (googleReviewUrl === null) errors.googleReviewUrl = 'Paste the review link Google gives you, like https://g.page/r/…/review.';
  const hoursProblem = hoursError(value.openingHours);
  if (hoursProblem) errors.openingHours = hoursProblem;
  return finish(value, errors);
}

export function emailError(email: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : 'Enter an email address, like name@example.com.';
}
export const PASSWORD_MIN = 8;
export function passwordError(password: string): string | null {
  return password.length >= PASSWORD_MIN ? null : `Use at least ${PASSWORD_MIN} characters.`;
}
