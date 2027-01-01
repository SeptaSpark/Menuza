export type Language = 'en' | 'ta';
export type FoodType = 'veg' | 'non_veg' | 'egg';
export type Theme = 'burgundy' | 'coffee' | 'leaf' | 'chilli';
export type BusinessStatus = 'draft' | 'published';

/** Food for functions: not offered, offered beside the normal menu, or the only thing this business does. */
export type CateringMode = 'off' | 'also' | 'only';

export interface TimeRange { open: string; close: string }
/** Seven days, Sunday first. An empty day is closed. */
export type OpeningHours = TimeRange[][];

export interface PublicBusiness {
  id: string;
  slug: string;
  name: string;
  description: string;
  descriptionTa: string;
  address: string;
  phone: string;
  /** International format, digits only. */
  whatsapp: string;
  openingHours: OpeningHours;
  logoPath: string | null;
  coverPath: string | null;
  defaultLanguage: Language;
  theme: Theme;
  /** "#rrggbb", used instead of the theme's colour. */
  brandColor: string | null;
  /** The built-in menu template in use. See templates/looks.ts. */
  template: string | null;
  /** '' when there is none. */
  googleReviewUrl: string;
  catering: CateringMode;
  /** The smallest function it takes, and how many days ahead it must be asked. */
  cateringMinGuests: number;
  cateringNoticeDays: number;
  status: BusinessStatus;
}
/** `suspended`: an administrator has paused the menu, so customers cannot see it even when published.
    `allowedTemplates`: the menu templates the SeptaMenu team lets it use.
    `listed`: whether it appears in the directory while published. */
export type Business = PublicBusiness & { ownerId: string; suspended: boolean; allowedTemplates: string[]; listed: boolean; createdAt: string };
/** Without `listed`, a new restaurant gets the default of the database: not listed. */
export type BusinessInput = Omit<PublicBusiness, 'id'> & { listed?: boolean };

/** One restaurant in the public directory. Never holds a phone number or anything about the owner. */
export type DirectoryEntry = Pick<PublicBusiness, 'slug' | 'name' | 'description' | 'descriptionTa' | 'address' | 'openingHours' | 'logoPath' | 'coverPath' | 'theme' | 'brandColor' | 'catering'>;

export interface PublicCategory { id: string; nameEn: string; nameTa: string }
export interface Category extends PublicCategory { businessId: string; position: number; enabled: boolean }
export type CategoryInput = Pick<Category, 'nameEn' | 'nameTa' | 'enabled'>;

export interface PublicItem {
  id: string;
  categoryId: string;
  nameEn: string;
  nameTa: string;
  descriptionEn: string;
  descriptionTa: string;
  price: number;
  /** What one guest at a function pays. null: not offered for catering. See utils/catering.ts. */
  guestPrice: number | null;
  /** false: made only for functions. It is on the catering menu and never on the restaurant's own. */
  onMenu: boolean;
  foodType: FoodType;
  available: boolean;
  imagePath: string | null;
  ingredients: string;
  allergens: string;
  servingG: number | null;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fibreG: number | null;
  sodiumMg: number | null;
}
export interface MenuItem extends PublicItem { businessId: string; position: number }
export type MenuItemInput = Omit<PublicItem, 'id'>;

/** Dishes sold together at one price. A dish listed twice is served twice. */
export interface PublicCombo { id: string; nameEn: string; nameTa: string; price: number; itemIds: string[] }
export interface Combo extends PublicCombo { businessId: string; enabled: boolean }
export type ComboInput = Omit<PublicCombo, 'id'> & { enabled: boolean };

/** A ready-made menu for functions. `price` is for one guest. */
export interface PublicPackage { id: string; nameEn: string; nameTa: string; aboutEn: string; aboutTa: string; price: number; itemIds: string[] }
export interface CateringPackage extends PublicPackage { businessId: string; enabled: boolean }
export type PackageInput = Omit<PublicPackage, 'id'> & { enabled: boolean };

export interface RestaurantTable { id: string; businessId: string; code: string }

/** What a customer receives. Hidden categories, their dishes, and combos and packages with such dishes are already left out. */
export interface PublicMenu {
  business: PublicBusiness;
  categories: PublicCategory[];
  items: PublicItem[];
  combos: PublicCombo[];
  packages: PublicPackage[];
}

export type AnalyticsEvent = {
  businessId: string;
  language: Language;
  tableCode: string | null;
} & ({ type: 'menu_open' | 'language_select' | 'whatsapp_click' } | { type: 'item_view'; itemId: string });

/** null = since the beginning; the series is then empty. */
export type AnalyticsDays = 1 | 7 | 30 | null;
export interface AnalyticsSummary {
  menuOpens: number;
  itemViews: number;
  whatsappClicks: number;
  openedIn: Record<Language, number>;
  switchedTo: Record<Language, number>;
  /** bucket is "HH:MM" for one day, "YYYY-MM-DD" otherwise. */
  series: { bucket: string; opens: number }[];
  topItems: { itemId: string; nameEn: string; views: number }[];
  tables: { code: string; opens: number; whatsappClicks: number }[];
}

/** One restaurant as the SeptaMenu team sees it. The figures cover the last 30 days. */
export interface AdminBusiness {
  id: string;
  slug: string;
  name: string;
  phone: string;
  status: BusinessStatus;
  suspended: boolean;
  template: string | null;
  allowedTemplates: string[];
  logoPath: string | null;
  theme: Theme;
  brandColor: string | null;
  /** Names of the tables that have a code, in reading order. */
  tables: string[];
  createdAt: string;
  ownerName: string;
  ownerEmail: string;
  dishes: number;
  menuOpens: number;
  whatsappClicks: number;
}

export type TicketCategory = 'menu' | 'qr' | 'orders' | 'account' | 'fault' | 'other';
export type TicketPriority = 'low' | 'normal' | 'high';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export interface TicketInput { subject: string; category: TicketCategory; priority: TicketPriority; message: string }
/** What the SeptaMenu team sets. */
export interface TicketAnswer { status: TicketStatus; adminReply: string }
/** An owner's question to the SeptaMenu team, with at most one reply. */
export interface Ticket extends TicketInput, TicketAnswer {
  id: string;
  businessId: string;
  createdAt: string;
  updatedAt: string;
  /** null until it is resolved or closed. */
  resolvedAt: string | null;
}
export type AdminTicket = Ticket & { businessName: string; phone: string; ownerName: string; ownerEmail: string };

export interface AdminOverview {
  /** Newest first. */
  businesses: AdminBusiness[];
  /** Accounts that have not set up a restaurant yet, newest first. */
  waiting: { id: string; name: string; email: string; createdAt: string }[];
  /** Latest first. */
  problems: SeenProblem[];
  /** Newest first: every unfinished one, and the 200 finished last. */
  tickets: AdminTicket[];
}

/** Something that broke. Holds no personal details: see services/problems.ts. */
export interface Problem { kind: 'crash' | 'service'; message: string; page: string }
export type SeenProblem = Problem & { id: string; count: number; lastSeen: string };

/** An authenticator app being connected. `key` is what `uri` holds, for typing by hand. */
export interface SecondStepSetup { id: string; key: string; uri: string }

export interface SessionUser { id: string; email: string; fullName: string }
