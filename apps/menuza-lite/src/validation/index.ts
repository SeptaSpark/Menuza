import type { BusinessInput, CategoryInput, ComboInput, MenuItemInput, OpeningHours, PackageInput, TicketInput } from '../types';
import { PACKAGE_MAX, PACKAGE_MIN, type CateringSettings } from '../utils/catering';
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

export type PackageDraft = Omit<PackageInput, 'price'> & { price: string };
export function validatePackage(draft: PackageDraft): Validated<PackageInput> {
  const errors: FieldErrors<PackageInput> = {};
  const price = parsePrice(draft.price);
  const value = { ...draft, nameEn: draft.nameEn.trim(), nameTa: draft.nameTa.trim(), aboutEn: draft.aboutEn.trim(), aboutTa: draft.aboutTa.trim(), price: price ?? 0 };
  if (!value.nameEn) errors.nameEn = 'Enter the package name in English.';
  for (const [field, max] of [['nameEn', 80], ['nameTa', 80], ['aboutEn', 300], ['aboutTa', 300]] as const) if (value[field].length > max) errors[field] = `Use at most ${max} characters.`;
  if (value.itemIds.length < PACKAGE_MIN) errors.itemIds = `Choose at least ${PACKAGE_MIN} dishes.`;
  else if (value.itemIds.length > PACKAGE_MAX) errors.itemIds = `Use at most ${PACKAGE_MAX} dishes.`;
  if (price === null) errors.price = 'Enter the price for one person in rupees, like 350.';
  return finish(value, errors);
}

type AmountField = 'servingG' | 'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'fibreG' | 'sodiumMg';
/** The dish form as typed: numbers are still text. */
export type ItemDraft = Omit<MenuItemInput, 'price' | 'guestPrice' | AmountField> & Record<'price' | 'guestPrice' | AmountField, string> & { onCatering: boolean };

export function validateItem({ onCatering, ...draft }: ItemDraft): Validated<MenuItemInput> {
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

  if (!draft.onMenu && !onCatering) errors.onMenu = 'Choose at least one menu.';
  const guestPrice = onCatering ? parsePrice(draft.guestPrice) : null;
  if (onCatering && guestPrice === null) errors.guestPrice = 'Enter the price for one person in rupees, like 45 or 45.50.';
  // A dish made only for functions has one price, so that it is right if the business later only caters.
  const price = draft.onMenu ? parsePrice(draft.price) : guestPrice;
  if (draft.onMenu && price === null) errors.price = 'Enter the price in rupees, like 120 or 120.50.';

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
      ...draft, ...text, price: price ?? 0, guestPrice,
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

/** Images, catering and the place in the directory are saved separately, so they are not part of this form. */
export type BusinessDraft = Omit<BusinessInput, 'logoPath' | 'coverPath' | 'status' | 'listed' | keyof CateringSettings>;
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

export const SUBJECT_MAX = 120;
export const MESSAGE_MAX = 2000;
export function validateTicket(draft: TicketInput): Validated<TicketInput> {
  const errors: FieldErrors<TicketInput> = {};
  const value = { ...draft, subject: draft.subject.trim(), message: draft.message.trim() };
  if (value.subject.length < 3) errors.subject = 'Say in a few words what it is about.';
  else if (value.subject.length > SUBJECT_MAX) errors.subject = `Use at most ${SUBJECT_MAX} characters.`;
  if (value.message.length < 10) errors.message = 'Describe it in a sentence or two, so that we can help.';
  else if (value.message.length > MESSAGE_MAX) errors.message = `Use at most ${MESSAGE_MAX} characters. You have ${value.message.length}.`;
  return finish(value, errors);
}

export function emailError(email: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : 'Enter an email address, like name@example.com.';
}
export const PASSWORD_MIN = 8;
export function passwordError(password: string): string | null {
  return password.length >= PASSWORD_MIN ? null : `Use at least ${PASSWORD_MIN} characters.`;
}
