import type {
  AdminOverview, AnalyticsSummary, Business, BusinessInput, CateringPackage, Category, CategoryInput, Combo, ComboInput, DirectoryEntry, MenuItem, MenuItemInput,
  PackageInput, PublicBusiness, PublicCombo, PublicItem, PublicMenu, PublicPackage, RestaurantTable, Ticket,
} from '../../types';
import type { AdminJson, AnalyticsJson, BusinessRow, CategoryRow, ComboRow, DirectoryJson, ItemRow, PackageRow, PublicMenuJson, TableRow, TicketRow, TicketStateJson } from './database.types';
import { byTableCode } from '../../utils/links';
import type { TicketState } from '../api';

function toPublicBusiness(row: PublicMenuJson['business']): PublicBusiness {
  return {
    id: row.id, slug: row.slug, name: row.name, description: row.description, descriptionTa: row.description_ta,
    address: row.address, phone: row.phone, whatsapp: row.whatsapp, openingHours: row.opening_hours,
    logoPath: row.logo_path, coverPath: row.cover_path, defaultLanguage: row.default_language,
    theme: row.theme, brandColor: row.brand_color, template: row.template, googleReviewUrl: row.google_review_url, status: row.status,
    catering: row.catering, cateringMinGuests: row.catering_min_guests, cateringNoticeDays: row.catering_notice_days,
  };
}
export const toBusiness = (row: BusinessRow): Business => ({
  ...toPublicBusiness(row), ownerId: row.owner_id, suspended: row.suspended_at !== null, allowedTemplates: row.allowed_templates, listed: row.listed, createdAt: row.created_at,
});

export const toCategory = (row: CategoryRow): Category => ({
  id: row.id, businessId: row.business_id, nameEn: row.name_en, nameTa: row.name_ta,
  position: row.position, enabled: row.enabled,
});

function toPublicItem(row: PublicMenuJson['items'][number]): PublicItem {
  return {
    id: row.id, categoryId: row.category_id, nameEn: row.name_en, nameTa: row.name_ta,
    descriptionEn: row.description_en, descriptionTa: row.description_ta, price: Number(row.price),
    guestPrice: row.guest_price === null ? null : Number(row.guest_price), onMenu: row.on_menu, foodType: row.food_type, available: row.available, imagePath: row.image_path,
    ingredients: row.ingredients, allergens: row.allergens, servingG: row.serving_g, calories: row.calories,
    proteinG: row.protein_g, carbsG: row.carbs_g, fatG: row.fat_g, fibreG: row.fibre_g, sodiumMg: row.sodium_mg,
  };
}
export const toItem = (row: ItemRow): MenuItem => ({
  ...toPublicItem(row), businessId: row.business_id, position: row.position,
});

const toPublicCombo = (row: PublicMenuJson['combos'][number]): PublicCombo => ({
  id: row.id, nameEn: row.name_en, nameTa: row.name_ta, price: Number(row.price), itemIds: row.item_ids,
});
export const toCombo = (row: ComboRow): Combo => ({ ...toPublicCombo(row), businessId: row.business_id, enabled: row.enabled });

const toPublicPackage = (row: PublicMenuJson['packages'][number]): PublicPackage => ({
  id: row.id, nameEn: row.name_en, nameTa: row.name_ta, aboutEn: row.about_en, aboutTa: row.about_ta, price: Number(row.price), itemIds: row.item_ids,
});
export const toPackage = (row: PackageRow): CateringPackage => ({ ...toPublicPackage(row), businessId: row.business_id, enabled: row.enabled });

export const toTable = (row: TableRow): RestaurantTable => ({ id: row.id, businessId: row.business_id, code: row.code });

export const toDirectory = (json: DirectoryJson): DirectoryEntry[] => json.map((row) => ({
  slug: row.slug, name: row.name, description: row.description, descriptionTa: row.description_ta, address: row.address, openingHours: row.opening_hours,
  logoPath: row.logo_path, coverPath: row.cover_path, theme: row.theme, brandColor: row.brand_color, catering: row.catering,
}));

export const toTicketState = (row: TicketStateJson): TicketState => ({
  status: row.status, adminReply: row.admin_reply, resolvedAt: row.resolved_at, updatedAt: row.updated_at,
});
export const toTicket = (row: Omit<TicketRow, 'owner_id'>): Ticket => ({
  ...toTicketState(row), id: row.id, businessId: row.business_id, subject: row.subject, category: row.category, priority: row.priority,
  message: row.message, createdAt: row.created_at,
});

export const toPublicMenu = (json: PublicMenuJson): PublicMenu => ({
  business: toPublicBusiness(json.business),
  categories: json.categories.map((row) => ({ id: row.id, nameEn: row.name_en, nameTa: row.name_ta })),
  items: json.items.map(toPublicItem),
  combos: json.combos.map(toPublicCombo),
  packages: json.packages.map(toPublicPackage),
});

export const toAnalytics = (json: AnalyticsJson): AnalyticsSummary => ({
  menuOpens: json.menu_opens, itemViews: json.item_views, whatsappClicks: json.whatsapp_clicks,
  openedIn: json.opened_in, switchedTo: json.switched_to, series: json.series,
  topItems: json.top_items.map((row) => ({ itemId: row.item_id, nameEn: row.name_en, views: row.views })),
  tables: json.tables.map((row) => ({ code: row.code, opens: row.opens, whatsappClicks: row.whatsapp_clicks })),
});

export const toAdminOverview = (json: AdminJson): AdminOverview => ({
  businesses: json.businesses.map((row) => ({
    id: row.id, slug: row.slug, name: row.name, phone: row.phone, status: row.status, suspended: row.suspended,
    createdAt: row.created_at, template: row.template, allowedTemplates: row.allowed_templates, logoPath: row.logo_path, theme: row.theme, brandColor: row.brand_color,
    tables: [...row.tables].sort(byTableCode), ownerName: row.owner_name, ownerEmail: row.owner_email,
    dishes: row.dishes, menuOpens: row.menu_opens, whatsappClicks: row.whatsapp_clicks,
  })),
  waiting: json.waiting.map((row) => ({ id: row.id, name: row.name, email: row.email, createdAt: row.created_at })),
  problems: json.problems.map(({ last_seen, ...row }) => ({ ...row, lastSeen: last_seen })),
  tickets: json.tickets.map((row) => ({ ...toTicket(row), businessName: row.business_name, phone: row.phone, ownerName: row.owner_name, ownerEmail: row.owner_email })),
});

const BUSINESS_COLUMNS = {
  slug: 'slug', name: 'name', description: 'description', descriptionTa: 'description_ta', address: 'address',
  phone: 'phone', whatsapp: 'whatsapp', openingHours: 'opening_hours', logoPath: 'logo_path', coverPath: 'cover_path',
  defaultLanguage: 'default_language', theme: 'theme', brandColor: 'brand_color', template: 'template', googleReviewUrl: 'google_review_url', status: 'status',
  catering: 'catering', cateringMinGuests: 'catering_min_guests', cateringNoticeDays: 'catering_notice_days', listed: 'listed',
} as const satisfies Record<keyof BusinessInput, keyof BusinessRow>;

const CATEGORY_COLUMNS = {
  nameEn: 'name_en', nameTa: 'name_ta', enabled: 'enabled',
} as const satisfies Record<keyof CategoryInput, keyof CategoryRow>;

const COMBO_COLUMNS = {
  nameEn: 'name_en', nameTa: 'name_ta', price: 'price', itemIds: 'item_ids', enabled: 'enabled',
} as const satisfies Record<keyof ComboInput, keyof ComboRow>;

const PACKAGE_COLUMNS = {
  nameEn: 'name_en', nameTa: 'name_ta', aboutEn: 'about_en', aboutTa: 'about_ta', price: 'price', itemIds: 'item_ids', enabled: 'enabled',
} as const satisfies Record<keyof PackageInput, keyof PackageRow>;

const ITEM_COLUMNS = {
  categoryId: 'category_id', nameEn: 'name_en', nameTa: 'name_ta', descriptionEn: 'description_en',
  descriptionTa: 'description_ta', price: 'price', guestPrice: 'guest_price', onMenu: 'on_menu', foodType: 'food_type', available: 'available',
  imagePath: 'image_path', ingredients: 'ingredients', allergens: 'allergens', servingG: 'serving_g',
  calories: 'calories', proteinG: 'protein_g', carbsG: 'carbs_g', fatG: 'fat_g', fibreG: 'fibre_g', sodiumMg: 'sodium_mg',
} as const satisfies Record<keyof MenuItemInput, keyof ItemRow>;

type Renamed<T, M extends Record<keyof T, string>> = { [K in keyof T as M[K]]: T[K] };

/** Renames known fields only, so a stray property can never reach the database. */
function rename<T extends object, M extends Record<keyof T, string>>(columns: M, value: Partial<T>): Partial<Renamed<T, M>> {
  const entries = (Object.keys(columns) as (keyof T)[])
    .filter((field) => value[field] !== undefined)
    .map((field) => [columns[field], value[field]]);
  return Object.fromEntries(entries) as Partial<Renamed<T, M>>;
}

export const businessColumns = (value: Partial<BusinessInput>) => rename<BusinessInput, typeof BUSINESS_COLUMNS>(BUSINESS_COLUMNS, value);
export const categoryColumns = (value: Partial<CategoryInput>) => rename<CategoryInput, typeof CATEGORY_COLUMNS>(CATEGORY_COLUMNS, value);
export const comboColumns = (value: Partial<ComboInput>) => rename<ComboInput, typeof COMBO_COLUMNS>(COMBO_COLUMNS, value);
export const packageColumns = (value: Partial<PackageInput>) => rename<PackageInput, typeof PACKAGE_COLUMNS>(PACKAGE_COLUMNS, value);
export const itemColumns = (value: Partial<MenuItemInput>) => rename<MenuItemInput, typeof ITEM_COLUMNS>(ITEM_COLUMNS, value);
