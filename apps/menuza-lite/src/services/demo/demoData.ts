import type { AnalyticsEvent, Business, CateringPackage, Category, Combo, FoodType, MenuItem, RestaurantTable, SeenProblem, Ticket } from '../../types';
import { NO_CATERING } from '../../utils/catering';
import { everyDay } from '../../utils/hours';

/** Fictional restaurants for demonstrations. Never loaded when a real database is configured. */

export interface DemoAccount { id: string; email: string; fullName: string; createdAt: string; admin?: true }
export type StoredEvent = AnalyticsEvent & { at: number };
export interface DemoDb {
  accounts: DemoAccount[];
  businesses: Business[];
  oldSlugs: { slug: string; businessId: string }[];
  categories: Category[];
  items: MenuItem[];
  combos: Combo[];
  packages: CateringPackage[];
  tables: RestaurantTable[];
  events: StoredEvent[];
  problems: SeenProblem[];
  tickets: Ticket[];
}

type Dish = {
  name: [en: string, ta: string];
  about: [en: string, ta: string];
  price: number;
  /** For catering, per guest. */
  guest?: number;
  /** Not on the restaurant's own menu. The price is then the one per guest. */
  cateringOnly?: true;
  /** The id of a library photo. A dish without one has no picture. */
  photo?: string;
  type?: FoodType;
  soldOut?: true;
  ingredients?: string;
  allergens?: string;
  /** Made-up sample figures: serving g, kcal, protein, carbs, fat, fibre, sodium mg */
  nutrition?: [number, number, number, number, number, number, number];
};
type Section = { name: [en: string, ta: string]; dishes: Dish[] };

const MARINA: Section[] = [
  {
    name: ['Tiffin', 'டிபன்'],
    dishes: [
      { name: ['Ghee Podi Idli', 'நெய் பொடி இட்லி'], about: ['Mini idlis tossed in gunpowder and ghee', 'பொடியும் நெய்யும் சேர்த்த மினி இட்லி'], price: 90, photo: 'podi-idli', ingredients: 'Rice, urad dal, chilli podi, ghee', allergens: 'Dairy', nutrition: [160, 290, 8, 42, 10, 3, 480] },
      { name: ['Masala Dosa', 'மசாலா தோசை'], about: ['Crisp dosa with potato masala, sambar and two chutneys', 'உருளைக்கிழங்கு மசாலா, சாம்பார், இரண்டு சட்னியுடன்'], price: 110, photo: 'masala-dosa', ingredients: 'Rice, urad dal, potato, onion, curry leaves', nutrition: [210, 360, 8, 54, 12, 4, 620] },
      { name: ['Ven Pongal', 'வெண் பொங்கல்'], about: ['Soft rice and moong dal with pepper, cumin and cashew', 'மிளகு, சீரகம், முந்திரி சேர்த்த பொங்கல்'], price: 95, photo: 'ven-pongal', guest: 40, ingredients: 'Rice, moong dal, ghee, pepper, cashew', allergens: 'Dairy, cashew', nutrition: [250, 380, 10, 52, 14, 3, 560] },
      { name: ['Medu Vada (2)', 'மெது வடை (2)'], about: ['Fried fresh, served with coconut chutney', 'சுடச்சுட, தேங்காய் சட்னியுடன்'], price: 70, photo: 'medu-vada', guest: 30, soldOut: true, ingredients: 'Urad dal, pepper, curry leaves', nutrition: [100, 270, 9, 26, 14, 5, 430] },
    ],
  },
  {
    name: ['Starters', 'தொடக்க உணவுகள்'],
    dishes: [
      { name: ['Chicken 65', 'சிக்கன் 65'], about: ['Spicy fried chicken with curry leaves', 'கறிவேப்பிலையுடன் காரமான பொரித்த கோழி'], price: 210, photo: 'chicken-65', guest: 75, type: 'non_veg', ingredients: 'Chicken, curd, chilli, curry leaves', allergens: 'Dairy', nutrition: [180, 370, 29, 12, 23, 1, 780] },
      { name: ['Paneer Tikka', 'பன்னீர் டிக்கா'], about: ['Char-grilled paneer with capsicum and onion', 'குடைமிளகாய், வெங்காயத்துடன் சுட்ட பன்னீர்'], price: 220, photo: 'paneer-tikka', guest: 80, ingredients: 'Paneer, curd, capsicum, tikka spices', allergens: 'Dairy', nutrition: [180, 280, 16, 10, 19, 2, 410] },
      { name: ['Nethili Fry', 'நெத்திலி வறுவல்'], about: ['Crisp anchovies, straight from Kasimedu', 'காசிமேட்டிலிருந்து வந்த மொறுமொறு நெத்திலி'], price: 240, photo: 'nethili-fry', type: 'non_veg', ingredients: 'Anchovy, chilli, turmeric, rice flour', allergens: 'Fish', nutrition: [150, 310, 27, 14, 16, 1, 690] },
    ],
  },
  {
    name: ['Biryani & Meals', 'பிரியாணி & சாப்பாடு'],
    dishes: [
      { name: ['Chicken Biryani', 'சிக்கன் பிரியாணி'], about: ['Seeraga samba rice, tender chicken, onion raita', 'சீரக சம்பா அரிசி, கோழி, வெங்காய பச்சடி'], price: 260, photo: 'chicken-biryani', guest: 160, type: 'non_veg', ingredients: 'Seeraga samba rice, chicken, ghee, mint, whole spices', allergens: 'Dairy', nutrition: [350, 540, 28, 58, 21, 3, 890] },
      { name: ['Mutton Biryani', 'மட்டன் பிரியாணி'], about: ['Slow-cooked mutton in the same samba rice', 'மெதுவாக வெந்த மட்டனுடன் சீரக சம்பா'], price: 340, photo: 'mutton-biryani', guest: 230, type: 'non_veg', ingredients: 'Seeraga samba rice, mutton, ghee, mint, whole spices', allergens: 'Dairy', nutrition: [350, 610, 30, 57, 28, 3, 920] },
      { name: ['Egg Biryani', 'முட்டை பிரியாணி'], about: ['Biryani rice with two boiled eggs', 'இரண்டு வேகவைத்த முட்டைகளுடன்'], price: 180, photo: 'egg-biryani', guest: 120, type: 'egg', ingredients: 'Seeraga samba rice, egg, ghee, mint', allergens: 'Egg, dairy', nutrition: [320, 470, 16, 60, 17, 3, 780] },
      { name: ['South Indian Meals', 'தென்னிந்திய சாப்பாடு'], about: ['Rice, sambar, rasam, kootu, poriyal, curd and appalam', 'சாதம், சாம்பார், ரசம், கூட்டு, பொரியல், தயிர், அப்பளம்'], price: 150, guest: 140, allergens: 'Dairy', nutrition: [550, 720, 18, 122, 16, 11, 1150] },
    ],
  },
  {
    name: ['Parotta', 'பரோட்டா'],
    dishes: [
      { name: ['Kothu Parotta', 'கொத்து பரோட்டா'], about: ['Parotta minced on the tawa with egg and salna', 'முட்டை, சால்னாவுடன் கொத்திய பரோட்டா'], price: 180, photo: 'kothu-parotta', type: 'egg', soldOut: true, ingredients: 'Maida parotta, egg, onion, tomato, salna', allergens: 'Gluten, egg', nutrition: [280, 480, 15, 62, 18, 4, 760] },
      // No Tamil description, to show how the menu falls back.
      { name: ['Veg Kurma Parotta', 'வெஜ் குருமா பரோட்டா'], about: ['Two layered parottas with vegetable kurma', ''], price: 120, photo: 'parotta', guest: 60, ingredients: 'Maida, coconut, carrot, beans, peas', allergens: 'Gluten, coconut', nutrition: [260, 460, 10, 61, 19, 6, 680] },
    ],
  },
  {
    name: ['Beverages', 'பானங்கள்'],
    dishes: [
      { name: ['Filter Coffee', 'ஃபில்டர் காபி'], about: ['Strong decoction, frothed the old way', 'பாரம்பரிய முறையில் நுரை பொங்கும் காபி'], price: 55, photo: 'filter-coffee', ingredients: 'Coffee-chicory decoction, milk, sugar', allergens: 'Dairy', nutrition: [150, 110, 4, 14, 4, 0, 60] },
      { name: ['Rose Milk', 'ரோஸ் மில்க்'], about: ['Chilled milk with rose syrup', 'ரோஜா சிரப் சேர்த்த குளிர்ந்த பால்'], price: 60, guest: 35, allergens: 'Dairy', nutrition: [200, 170, 6, 26, 5, 0, 90] },
      { name: ['Fresh Lime Soda', 'எலுமிச்சை சோடா'], about: ['Sweet, salt or both', 'இனிப்பு, உப்பு அல்லது இரண்டும்'], price: 50, photo: 'lemon-juice' },
    ],
  },
  {
    name: ['Desserts', 'இனிப்புகள்'],
    dishes: [
      { name: ['Elaneer Payasam', 'இளநீர் பாயசம்'], about: ['Tender coconut in chilled coconut milk', 'குளிர்ந்த தேங்காய்ப் பாலில் இளநீர் வழுக்கை'], price: 110, guest: 50, allergens: 'Coconut, dairy', nutrition: [150, 240, 3, 28, 13, 2, 45] },
      { name: ['Jigarthanda', 'ஜிகர்தண்டா'], about: ['Madurai’s own: milk, sarsaparilla and ice cream', 'மதுரை ஸ்பெஷல்: பால், நன்னாரி, ஐஸ்கிரீம்'], price: 95, photo: 'jigarthanda', allergens: 'Dairy', nutrition: [250, 330, 8, 46, 12, 1, 140] },
    ],
  },
  {
    name: ['Wedding specials', 'விசேஷ உணவுகள்'],
    dishes: [
      { name: ['Vegetable Biryani', 'வெஜிடபிள் பிரியாணி'], about: ['Cooked at your hall in one large vessel', 'மண்டபத்திலேயே பெரிய பாத்திரத்தில் சமைப்பது'], price: 90, cateringOnly: true, photo: 'veg-biryani' },
      { name: ['Kesari', 'கேசரி'], about: ['The first sweet on the leaf', 'இலையில் முதல் இனிப்பு'], price: 25, cateringOnly: true, photo: 'kesari', allergens: 'Dairy, nuts' },
      { name: ['Badam Kheer', 'பாதாம் கீர்'], about: ['Served warm or chilled', 'சூடாகவோ குளிர்ச்சியாகவோ'], price: 45, cateringOnly: true, photo: 'badam-kheer', allergens: 'Dairy, nuts' },
    ],
  },
];

const MYLAPORE: Section[] = [
  {
    name: ['Coffee & Tea', 'காபி & டீ'],
    dishes: [
      { name: ['Degree Coffee', 'டிகிரி காபி'], about: ['Pure milk, first decoction', 'முதல் டிகாக்‌ஷன், சுத்தமான பால்'], price: 45, photo: 'filter-coffee', allergens: 'Dairy', nutrition: [150, 105, 4, 13, 4, 0, 55] },
      { name: ['Sukku Coffee', 'சுக்கு காபி'], about: ['Dry ginger, pepper and palm jaggery. No milk', 'சுக்கு, மிளகு, கருப்பட்டி. பால் இல்லை'], price: 40, nutrition: [150, 60, 0, 15, 0, 0, 10] },
      { name: ['Ginger Tea', 'இஞ்சி டீ'], about: ['Boiled with crushed ginger', 'இடித்த இஞ்சியுடன் கொதிக்க வைத்தது'], price: 30, photo: 'tea', allergens: 'Dairy', nutrition: [150, 85, 3, 12, 3, 0, 45] },
    ],
  },
  {
    name: ['Snacks', 'சிற்றுண்டி'],
    dishes: [
      { name: ['Keerai Vadai', 'கீரை வடை'], about: ['Crisp dal vadai with greens', 'கீரை சேர்த்த மொறுமொறு வடை'], price: 35, nutrition: [45, 125, 5, 13, 6, 3, 190] },
      { name: ['Egg Puff', 'முட்டை பஃப்ஸ்'], about: ['Baked every evening at four', 'தினமும் மாலை நான்கு மணிக்கு'], price: 30, type: 'egg', allergens: 'Gluten, egg', nutrition: [85, 260, 7, 23, 15, 1, 320] },
    ],
  },
];

/** A caterer without a dining room: every price is for one guest. */
const KAVERI: Section[] = [
  {
    name: ['Tiffin', 'டிபன்'],
    dishes: [
      { name: ['Idli', 'இட்லி'], about: ['Two soft idlis for each guest', 'ஒருவருக்கு இரண்டு இட்லி'], price: 25, photo: 'idli' },
      { name: ['Masala Dosa', 'மசாலா தோசை'], about: ['Made fresh at a live counter', 'நேரில் சுட்டுத் தரப்படும்'], price: 55, photo: 'masala-dosa' },
      { name: ['Parotta', 'பரோட்டா'], about: ['Two for each guest', 'ஒருவருக்கு இரண்டு'], price: 40, photo: 'parotta' },
    ],
  },
  {
    name: ['Rice and biryani', 'சாதம் & பிரியாணி'],
    dishes: [
      { name: ['Vegetable Biryani', 'வெஜிடபிள் பிரியாணி'], about: ['Seeraga samba rice with raita', 'சீரக சம்பா அரிசி, ரைத்தா'], price: 90, photo: 'veg-biryani' },
      { name: ['Chicken Biryani', 'சிக்கன் பிரியாணி'], about: ['Cooked over firewood', 'விறகு அடுப்பில் செய்தது'], price: 150, type: 'non_veg', photo: 'chicken-biryani' },
      { name: ['Mutton Biryani', 'மட்டன் பிரியாணி'], about: ['Cooked over firewood', 'விறகு அடுப்பில் செய்தது'], price: 220, type: 'non_veg', photo: 'mutton-biryani' },
    ],
  },
  {
    name: ['Sides and gravies', 'கூட்டு & குழம்பு'],
    dishes: [
      { name: ['Sambar', 'சாம்பார்'], about: ['', ''], price: 20, photo: 'sambar' },
      { name: ['Rasam', 'ரசம்'], about: ['', ''], price: 15, photo: 'rasam' },
      { name: ['Paneer Butter Masala', 'பன்னீர் பட்டர் மசாலா'], about: ['', ''], price: 60, photo: 'paneer-butter-masala' },
      { name: ['Pakoda', 'பக்கோடா'], about: ['', ''], price: 25, photo: 'pakoda' },
      { name: ['Chicken 65', 'சிக்கன் 65'], about: ['', ''], price: 70, type: 'non_veg', photo: 'chicken-65' },
      { name: ['Chicken Curry', 'சிக்கன் குழம்பு'], about: ['', ''], price: 80, type: 'non_veg', photo: 'chicken-curry' },
      { name: ['Fish Fry', 'மீன் வறுவல்'], about: ['', ''], price: 95, type: 'non_veg', photo: 'fish-fry' },
    ],
  },
  {
    name: ['Sweets and drinks', 'இனிப்பு & பானம்'],
    dishes: [
      { name: ['Kesari', 'கேசரி'], about: ['', ''], price: 25, photo: 'kesari' },
      { name: ['Gulab Jamun', 'குலாப் ஜாமூன்'], about: ['', ''], price: 25, photo: 'gulab-jamun' },
      { name: ['Jalebi', 'ஜிலேபி'], about: ['', ''], price: 30, photo: 'jalebi' },
      { name: ['Badam Kheer', 'பாதாம் கீர்'], about: ['', ''], price: 45, photo: 'badam-kheer' },
      { name: ['Filter Coffee', 'ஃபில்டர் காபி'], about: ['', ''], price: 20, photo: 'filter-coffee' },
    ],
  },
];

function buildMenu(businessId: string, sections: Section[]): { categories: Category[]; items: MenuItem[] } {
  const categories: Category[] = [];
  const items: MenuItem[] = [];
  sections.forEach((section, s) => {
    const categoryId = `${businessId}-c${s + 1}`;
    categories.push({ id: categoryId, businessId, nameEn: section.name[0], nameTa: section.name[1], position: s, enabled: true });
    for (const dish of section.dishes) {
      const [servingG, calories, proteinG, carbsG, fatG, fibreG, sodiumMg] = dish.nutrition ?? [null, null, null, null, null, null, null];
      items.push({
        id: `${businessId}-i${items.length + 1}`, businessId, categoryId, position: items.length,
        nameEn: dish.name[0], nameTa: dish.name[1], descriptionEn: dish.about[0], descriptionTa: dish.about[1],
        price: dish.price, foodType: dish.type ?? 'veg', available: !dish.soldOut,
        guestPrice: dish.cateringOnly ? dish.price : (dish.guest ?? null), onMenu: !dish.cateringOnly, imagePath: dish.photo ? `demo/${dish.photo}.webp` : null,
        ingredients: dish.ingredients ?? '', allergens: dish.allergens ?? '',
        servingG, calories, proteinG, carbsG, fatG, fibreG, sodiumMg,
      });
    }
  });
  return { categories, items };
}

type Words = [en: string, ta: string];
function pack(businessId: string, items: MenuItem[], number: number, name: Words, about: Words, price: number, dishes: string[]): CateringPackage {
  const { itemIds } = combo(businessId, items, name, dishes, price);
  return { id: `${businessId}-pack${number}`, businessId, nameEn: name[0], nameTa: name[1], aboutEn: about[0], aboutTa: about[1], price, itemIds, enabled: true };
}

function combo(businessId: string, items: MenuItem[], name: [en: string, ta: string], dishes: string[], price: number): Combo {
  const itemIds = dishes.map((dish) => {
    const item = items.find((candidate) => candidate.nameEn === dish);
    if (!item) throw new Error(`No demo dish called ${dish}`);
    return item.id;
  });
  return { id: `${businessId}-combo1`, businessId, nameEn: name[0], nameTa: name[1], price, itemIds, enabled: true };
}

/** Sample activity for the last two weeks, spread by a fixed pattern so every demo looks the same. */
function sampleEvents(businessId: string, items: MenuItem[], tables: RestaurantTable[], now: number): StoredEvent[] {
  const events: StoredEvent[] = [];
  const favourites = [7, 14, 1, 4, 7, 0, 7, 17, 8, 14, 5, 1];
  for (let day = 13; day >= 0; day--) {
    const opens = 9 + ((day * 7) % 11);
    for (let n = 0; n < opens; n++) {
      const at = now - day * 86_400_000 - n * 23 * 60_000 - 60_000;
      const language = n % 3 === 0 ? 'ta' : 'en';
      const tableCode = n % 2 ? (tables[(n + day) % tables.length]?.code ?? null) : null;
      const base = { businessId, language, tableCode } as const;
      events.push({ ...base, type: 'menu_open', at });
      if (n % 5 === 0) events.push({ ...base, type: 'language_select', at: at + 5_000 });
      const item = items[favourites[(n + day) % favourites.length] ?? 0];
      if (item && n % 4) events.push({ ...base, type: 'item_view', itemId: item.id, at: at + 20_000 });
      if (n % 4 === 1) events.push({ ...base, type: 'whatsapp_click', at: at + 90_000 });
    }
  }
  return events;
}

export const DEMO_OWNER_EMAIL = 'arun@demo.menuza';
export const DEMO_CATERER_EMAIL = 'ravi@demo.menuza';
export const DEMO_ADMIN_EMAIL = 'priya@demo.menuza';
export const DEMO_SLUG = 'marina-spice';
export const DEMO_CATERER_SLUG = 'kaveri-catering';

export function createDemoDb(now: number): DemoDb {
  const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString();
  const marina = 'demo-marina';
  const mylapore = 'demo-mylapore';
  const kaveri = 'demo-kaveri';
  const kaveriMenu = buildMenu(kaveri, KAVERI);
  const marinaMenu = buildMenu(marina, MARINA);
  const mylaporeMenu = buildMenu(mylapore, MYLAPORE);
  const tables = ['T01', 'T02', 'T03', 'T04'].map((code) => ({ id: `${marina}-${code}`, businessId: marina, code }));
  return {
    accounts: [
      { id: 'demo-arun', email: DEMO_OWNER_EMAIL, fullName: 'Arun Kumar', createdAt: daysAgo(40) },
      { id: 'demo-meena', email: 'meena@demo.menuza', fullName: 'Meena Ravi', createdAt: daysAgo(21) },
      { id: 'demo-ravi', email: DEMO_CATERER_EMAIL, fullName: 'Ravi Shankar', createdAt: daysAgo(12) },
      { id: 'demo-kavya', email: 'kavya@demo.menuza', fullName: 'Kavya Selvam', createdAt: daysAgo(3) },
      { id: 'demo-priya', email: DEMO_ADMIN_EMAIL, fullName: 'Priya Raman', createdAt: daysAgo(60), admin: true },
    ],
    oldSlugs: [],
    businesses: [
      {
        id: marina, ownerId: 'demo-arun', slug: DEMO_SLUG, name: 'Marina Spice Kitchen',
        description: 'Tiffin, seeraga samba biryani and filter coffee, a short walk from the beach.',
        descriptionTa: 'கடற்கரைக்கு அருகில் டிபன், சீரக சம்பா பிரியாணி, ஃபில்டர் காபி.',
        address: '12 Beach Road, Triplicane, Chennai 600005', phone: '+91 90000 00000', whatsapp: '919000000000',
        openingHours: everyDay({ open: '07:00', close: '15:30' }, { open: '18:00', close: '22:30' }),
        logoPath: null, coverPath: 'demo/chicken-biryani.webp', defaultLanguage: 'en', theme: 'burgundy', brandColor: null, template: null, googleReviewUrl: '',
        status: 'published', suspended: false, listed: true, allowedTemplates: ['tiffin-centre', 'dosa-corner', 'biryani', 'chettinad', 'seafood', 'parotta-stall'], createdAt: daysAgo(40),
        catering: 'also', cateringMinGuests: 25, cateringNoticeDays: 3,
      },
      {
        id: mylapore, ownerId: 'demo-meena', slug: 'mylapore-coffee', name: 'Mylapore Coffee House',
        description: 'Degree coffee and evening snacks near the tank.', descriptionTa: 'குளத்தருகே டிகிரி காபியும் மாலை சிற்றுண்டியும்.',
        address: '4 North Mada Street, Mylapore, Chennai 600004', phone: '+91 90000 00001', whatsapp: '919000000001',
        openingHours: everyDay({ open: '06:00', close: '21:00' }),
        logoPath: null, coverPath: 'demo/filter-coffee.webp', defaultLanguage: 'ta', theme: 'coffee', brandColor: null, template: null, googleReviewUrl: '',
        status: 'published', suspended: false, listed: true, allowedTemplates: ['filter-coffee', 'tea-stall', 'cafe'], createdAt: daysAgo(21), ...NO_CATERING,
      },
      {
        id: kaveri, ownerId: 'demo-ravi', slug: DEMO_CATERER_SLUG, name: 'Kaveri Catering',
        description: 'Food for weddings, housewarmings and office functions, served on the banana leaf.',
        descriptionTa: 'திருமணம், புதுமனை புகுவிழா, அலுவலக விழாக்களுக்கு வாழை இலை விருந்து.',
        address: '27 Arcot Road, Vadapalani, Chennai 600026', phone: '+91 90000 00002', whatsapp: '919000000002',
        openingHours: everyDay({ open: '08:00', close: '20:00' }),
        logoPath: null, coverPath: null, defaultLanguage: 'en', theme: 'leaf', brandColor: null, template: null, googleReviewUrl: '',
        status: 'published', suspended: false, listed: true, allowedTemplates: [], createdAt: daysAgo(12),
        catering: 'only', cateringMinGuests: 50, cateringNoticeDays: 5,
      },
    ],
    categories: [...marinaMenu.categories, ...mylaporeMenu.categories, ...kaveriMenu.categories],
    items: [...marinaMenu.items, ...mylaporeMenu.items, ...kaveriMenu.items],
    combos: [combo(marina, marinaMenu.items, ['Lunch Combo', 'மதிய காம்போ'], ['Chicken Biryani', 'Filter Coffee'], 289)],
    packages: [
      pack(marina, marinaMenu.items, 1, ['Silver', 'சில்வர்'], ['A simple vegetarian lunch', 'எளிமையான சைவ மதிய உணவு'], 179, ['Medu Vada (2)', 'South Indian Meals', 'Kesari']),
      pack(marina, marinaMenu.items, 2, ['Gold', 'கோல்ட்'], ['Biryani with a starter and a sweet', 'பிரியாணி, தொடக்க உணவு, இனிப்புடன்'], 249, ['Chicken 65', 'Chicken Biryani', 'Badam Kheer']),
      pack(kaveri, kaveriMenu.items, 1, ['Morning Muhurtham', 'காலை முகூர்த்தம்'], ['Wedding breakfast on the banana leaf', 'வாழை இலையில் கல்யாண காலை விருந்து'], 110, ['Idli', 'Masala Dosa', 'Sambar', 'Kesari', 'Filter Coffee']),
      pack(kaveri, kaveriMenu.items, 2, ['Veg Feast', 'சைவ விருந்து'], ['For housewarmings and receptions', 'புதுமனை புகுவிழா, வரவேற்புக்கு'], 225, ['Parotta', 'Vegetable Biryani', 'Rasam', 'Paneer Butter Masala', 'Pakoda', 'Gulab Jamun']),
      pack(kaveri, kaveriMenu.items, 3, ['Biryani Feast', 'பிரியாணி விருந்து'], ['', ''], 299, ['Chicken Biryani', 'Chicken 65', 'Chicken Curry', 'Badam Kheer']),
    ],
    tables,
    events: sampleEvents(marina, marinaMenu.items, tables, now),
    problems: [],
    tickets: [
      {
        id: `${marina}-ticket2`, businessId: marina, subject: 'Can the sticker be printed on metal?', category: 'qr', priority: 'normal',
        message: 'Our tables get wet every evening. Can I give the sticker file to a shop that prints on steel plates?',
        status: 'open', adminReply: '', resolvedAt: null, createdAt: daysAgo(1), updatedAt: daysAgo(1),
      },
      {
        id: `${marina}-ticket1`, businessId: marina, subject: 'Tamil name shows English', category: 'menu', priority: 'low',
        message: 'One parotta shows its description in English on the Tamil menu. What should I do?',
        status: 'resolved', adminReply: 'The Tamil description of that dish is empty, so customers see the English one. Open Menu, press Edit on the dish and fill in the Tamil description.',
        resolvedAt: daysAgo(8), createdAt: daysAgo(9), updatedAt: daysAgo(8),
      },
      {
        id: `${mylapore}-ticket1`, businessId: mylapore, subject: 'Orders go to my old number', category: 'orders', priority: 'high',
        message: 'I changed my WhatsApp number last week. Two customers say their order went to the old one. Please check.',
        status: 'in_progress', adminReply: '', resolvedAt: null, createdAt: daysAgo(2), updatedAt: daysAgo(1),
      },
    ],
  };
}
