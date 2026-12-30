import type { CateringMode, Language, MenuItem, PublicBusiness, PublicItem, PublicMenu, PublicPackage } from '../types';
import { lineTotal, sumTotals } from './money';

export type CateringSettings = Pick<PublicBusiness, 'catering' | 'cateringMinGuests' | 'cateringNoticeDays'>;
/** What a new business starts with. The numbers match the defaults in supabase/migrations. */
export const NO_CATERING: CateringSettings = { catering: 'off', cateringMinGuests: 25, cateringNoticeDays: 3 };

export const MEMBERS_MAX = 10_000;
export const NOTICE_MAX = 90;
/** Keeps the WhatsApp link short enough for every phone. */
export const DISHES_MAX = 60;
export const PACKAGE_MIN = 2;
export const PACKAGE_MAX = DISHES_MAX;
const YEARS_AHEAD = 2;

export const OCCASIONS = ['wedding', 'reception', 'engagement', 'babyshower', 'birthday', 'housewarming', 'office', 'temple', 'other'] as const;
export const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
export type Occasion = (typeof OCCASIONS)[number];
export type Meal = (typeof MEALS)[number];

/** A dish offered for functions, at its price for one guest. */
export type Offer = PublicItem & { perGuest: number };

export function cateringOffers(menu: PublicMenu): Offer[] {
  const { catering } = menu.business;
  if (catering === 'only') return menu.items.filter((item) => item.available).map((item) => ({ ...item, perGuest: item.price }));
  // Sold out today says nothing about a function next month: the owner takes a dish out on the catering page.
  if (catering === 'also') return menu.items.flatMap((item) => (item.guestPrice === null ? [] : [{ ...item, perGuest: item.guestPrice }]));
  return [];
}

/** The restaurant's own menu, without the dishes made only for functions. */
export const restaurantMenu = (menu: PublicMenu): PublicMenu => ({ ...menu, items: menu.items.filter((item) => item.onMenu) });
/** The same for the owner. A business that only caters has one menu, with everything on it. */
export const onOwnMenu = (mode: CateringMode, items: MenuItem[]) => (mode === 'only' ? items : items.filter((item) => item.onMenu));

/** What the owner gets for a dish at a function, or null when it is not on the catering menu. */
export const ratePerPerson = (mode: CateringMode, item: MenuItem): number | null => (mode === 'only' ? item.price : item.guestPrice);

/** A ready-made menu with its dishes looked up. Left out when one of them is not offered. */
export type Pack = PublicPackage & { dishes: Offer[] };
export function cateringPacks(menu: PublicMenu, offers = cateringOffers(menu)): Pack[] {
  return menu.packages.flatMap((pack) => {
    const dishes = pack.itemIds.flatMap((id) => offers.find((offer) => offer.id === id) ?? []);
    return dishes.length === pack.itemIds.length ? [{ ...pack, dishes }] : [];
  });
}

/** A dish on the customer's leaf, with the price they were shown. An empty name: known only by its code in a link. */
export interface Chosen { id: string; perGuest: number; nameEn: string; nameTa: string }
export const choose = ({ id, perGuest, nameEn, nameTa }: Offer): Chosen => ({ id, perGuest, nameEn, nameTa });
/** The package a customer chose, with the price and dishes they were shown. */
export type ChosenPack = Chosen & { itemIds: string[] };
export const choosePack = ({ id, price, nameEn, nameTa, itemIds }: Pack): ChosenPack => ({ id, perGuest: price, nameEn, nameTa, itemIds });

export interface Plan {
  /** As typed. Empty until the customer says how many people will eat; nothing is assumed. */
  members: string;
  /** "2027-01-10", or '' while not decided. The same goes for the next two. */
  date: string;
  meal: Meal | '';
  occasion: Occasion | '';
  pack: ChosenPack | null;
  /** Beside those in the package. */
  dishes: Chosen[];
  note: string;
}
export const EMPTY_PLAN: Plan = { members: '', date: '', meal: '', occasion: '', pack: null, dishes: [], note: '' };

/** "250" and "1,500" are numbers of people; "12.5", "0" and "many" are not. */
export function parseMembers(text: string): number | null {
  const clean = text.trim().replace(/,/g, '');
  return /^[1-9]\d{0,6}$/.test(clean) ? Number(clean) : null;
}

export function membersProblem(text: string, minimum: number): 'missing' | 'few' | 'many' | null {
  if (!text.trim()) return 'missing';
  const members = parseMembers(text);
  if (members === null) return 'missing';
  return members < minimum ? 'few' : members > MEMBERS_MAX ? 'many' : null;
}

const DAY = 86_400_000;
/** The day `ahead` days from now in India, as "2027-01-10", whatever the customer's phone is set to. */
export const indianDay = (now: number, ahead = 0) => new Date(now + 330 * 60_000 + ahead * DAY).toISOString().slice(0, 10);
export const lastDay = (now: number) => indianDay(now, YEARS_AHEAD * 365);

export function dateProblem(date: string, noticeDays: number, now: number): 'unreadable' | 'soon' | 'far' | null {
  if (!date) return null;
  if (!isDate(date)) return 'unreadable';
  return date < indianDay(now, noticeDays) ? 'soon' : date > lastDay(now) ? 'far' : null;
}
function isDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const time = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === date;
}

const DATES: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  ta: new Intl.DateTimeFormat('ta-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
};
export const longDate = (language: Language, date: string) => DATES[language].format(new Date(`${date}T00:00:00Z`));

export interface Quotation { lines: { name: string; perGuest: number; amount: number; includes?: string[] }[]; perGuest: number; total: number }
/** The package comes first, as one line that says what is in it. */
export function quote(dishes: Chosen[], members: number, pack: ChosenPack | null = null, inPack: { nameEn: string }[] = []): Quotation {
  const lines: Quotation['lines'] = [
    ...(pack ? [{ name: pack.nameEn, perGuest: pack.perGuest, amount: lineTotal(pack.perGuest, members), includes: inPack.map((dish) => dish.nameEn) }] : []),
    ...dishes.map(({ nameEn, perGuest }) => ({ name: nameEn, perGuest, amount: lineTotal(perGuest, members) })),
  ];
  return { lines, perGuest: sumTotals(lines.map((line) => line.perGuest)), total: sumTotals(lines.map((line) => line.amount)) };
}

export type PlanChange = { kind: 'price'; dish: Chosen; now: number } | { kind: 'gone'; dish: Chosen };
/** How the chosen dishes differ from what the caterer offers now. */
export function planChanges(dishes: Chosen[], offers: Offer[]): PlanChange[] {
  return dishes.flatMap((dish): PlanChange[] => {
    const offer = offers.find((candidate) => candidate.id === dish.id);
    if (!offer) return [{ kind: 'gone', dish }];
    return offer.perGuest === dish.perGuest ? [] : [{ kind: 'price', dish, now: offer.perGuest }];
  });
}
/** The same leaf at today's prices, without what is gone. */
export const updated = (dishes: Chosen[], offers: Offer[]): Chosen[] =>
  dishes.flatMap((dish) => offers.filter((offer) => offer.id === dish.id).map(choose));

export type PackChange = 'price' | 'dishes' | 'gone';
/** How the chosen package differs from the caterer's now. New dishes matter more than a new price: both are then shown. */
export function packChange(pack: ChosenPack | null, packs: Pack[]): PackChange | null {
  if (!pack) return null;
  const now = packs.find((candidate) => candidate.id === pack.id);
  if (!now) return 'gone';
  if ([...now.itemIds].sort().join() !== [...pack.itemIds].sort().join()) return 'dishes';
  return now.price === pack.perGuest ? null : 'price';
}
/** The same choice on today's menu. A dish that is now in the package is not charged a second time. */
export function updatedPlan(plan: Plan, offers: Offer[], packs: Pack[]): Pick<Plan, 'pack' | 'dishes'> {
  const now = packs.find((pack) => pack.id === plan.pack?.id);
  return { pack: now ? choosePack(now) : null, dishes: updated(plan.dishes, offers).filter((dish) => !now?.itemIds.includes(dish.id)) };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/;
/** The first part of an id tells the dishes of one menu apart and keeps a shared link short. */
const codeOf = (id: string) => (UUID.test(id) ? id.slice(0, 8) : id);

/** For a link to the same leaf. It goes behind the "#", which browsers do not send anywhere. The note stays out: it may hold a name or a phone number. */
export function encodePlan(plan: Plan): string {
  const parts = new URLSearchParams();
  parts.set('members', String(parseMembers(plan.members) ?? ''));
  if (plan.date) parts.set('date', plan.date);
  if (plan.meal) parts.set('meal', plan.meal);
  if (plan.occasion) parts.set('for', plan.occasion);
  if (plan.pack) parts.set('package', codeOf(plan.pack.id));
  parts.set('dishes', plan.dishes.map((dish) => codeOf(dish.id)).join('.'));
  return parts.toString();
}

/** null when the text is not a shared leaf. Prices are never taken from a link. */
export function decodePlan(hash: string, offers: Offer[], packs: Pack[] = []): Plan | null {
  const parts = new URLSearchParams(hash.replace(/^#/, ''));
  if (!parts.has('dishes')) return null;
  const date = parts.get('date') ?? '';
  const codes = [...new Set((parts.get('dishes') ?? '').split('.').filter(Boolean))].slice(0, DISHES_MAX);
  const packCode = parts.get('package');
  const pack = packs.find((candidate) => codeOf(candidate.id) === packCode);
  return {
    members: String(parseMembers(parts.get('members') ?? '') ?? ''),
    date: isDate(date) ? date : '',
    meal: MEALS.find((meal) => meal === parts.get('meal')) ?? '',
    occasion: OCCASIONS.find((occasion) => occasion === parts.get('for')) ?? '',
    pack: pack ? choosePack(pack) : packCode ? { id: packCode, perGuest: 0, nameEn: '', nameTa: '', itemIds: [] } : null,
    dishes: codes.map((code) => {
      const offer = offers.find((candidate) => codeOf(candidate.id) === code);
      return offer ? choose(offer) : { id: code, perGuest: 0, nameEn: '', nameTa: '' };
    }),
    note: '',
  };
}

/** Reads what the browser kept. Anything that does not look right is left out. */
export function readPlan(saved: string | null): Plan {
  try {
    const value: unknown = JSON.parse(saved ?? 'null');
    if (typeof value !== 'object' || value === null) return EMPTY_PLAN;
    const { members, date, meal, occasion, pack, dishes, note } = value as Record<string, unknown>;
    return {
      members: typeof members === 'string' ? members : '',
      date: typeof date === 'string' && isDate(date) ? date : '',
      meal: MEALS.find((known) => known === meal) ?? '',
      occasion: OCCASIONS.find((known) => known === occasion) ?? '',
      pack: isChosenPack(pack) ? pack : null,
      dishes: Array.isArray(dishes) ? dishes.filter(isChosen).slice(0, DISHES_MAX) : [],
      note: typeof note === 'string' ? note : '',
    };
  } catch {
    return EMPTY_PLAN;
  }
}
const isChosenPack = (value: unknown): value is ChosenPack =>
  isChosen(value) && 'itemIds' in value && Array.isArray(value.itemIds) && value.itemIds.every((id) => typeof id === 'string');
function isChosen(value: unknown): value is Chosen {
  if (typeof value !== 'object' || value === null) return false;
  const { id, perGuest, nameEn, nameTa } = value as Record<string, unknown>;
  return typeof id === 'string' && typeof perGuest === 'number' && Number.isFinite(perGuest) && typeof nameEn === 'string' && typeof nameTa === 'string';
}
