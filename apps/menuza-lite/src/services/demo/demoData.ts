import type { AnalyticsEvent, Business, Category, Combo, FoodType, MenuItem, RestaurantTable, SeenProblem } from '../../types';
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
  tables: RestaurantTable[];
  events: StoredEvent[];
  problems: SeenProblem[];
}

type Dish = {
  name: [en: string, ta: string];
  about: [en: string, ta: string];
  price: number;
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
      { name: ['Ghee Podi Idli', 'நெய் பொடி இட்லி'], about: ['Mini idlis tossed in gunpowder and ghee', 'பொடியும் நெய்யும் சேர்த்த மினி இட்லி'], price: 90, ingredients: 'Rice, urad dal, chilli podi, ghee', allergens: 'Dairy', nutrition: [160, 290, 8, 42, 10, 3, 480] },
      { name: ['Masala Dosa', 'மசாலா தோசை'], about: ['Crisp dosa with potato masala, sambar and two chutneys', 'உருளைக்கிழங்கு மசாலா, சாம்பார், இரண்டு சட்னியுடன்'], price: 110, ingredients: 'Rice, urad dal, potato, onion, curry leaves', nutrition: [210, 360, 8, 54, 12, 4, 620] },
      { name: ['Ven Pongal', 'வெண் பொங்கல்'], about: ['Soft rice and moong dal with pepper, cumin and cashew', 'மிளகு, சீரகம், முந்திரி சேர்த்த பொங்கல்'], price: 95, ingredients: 'Rice, moong dal, ghee, pepper, cashew', allergens: 'Dairy, cashew', nutrition: [250, 380, 10, 52, 14, 3, 560] },
      { name: ['Medu Vada (2)', 'மெது வடை (2)'], about: ['Fried fresh, served with coconut chutney', 'சுடச்சுட, தேங்காய் சட்னியுடன்'], price: 70, soldOut: true, ingredients: 'Urad dal, pepper, curry leaves', nutrition: [100, 270, 9, 26, 14, 5, 430] },
    ],
  },
  {
    name: ['Starters', 'தொடக்க உணவுகள்'],
    dishes: [
      { name: ['Chicken 65', 'சிக்கன் 65'], about: ['Spicy fried chicken with curry leaves', 'கறிவேப்பிலையுடன் காரமான பொரித்த கோழி'], price: 210, type: 'non_veg', ingredients: 'Chicken, curd, chilli, curry leaves', allergens: 'Dairy', nutrition: [180, 370, 29, 12, 23, 1, 780] },
      { name: ['Paneer Tikka', 'பன்னீர் டிக்கா'], about: ['Char-grilled paneer with capsicum and onion', 'குடைமிளகாய், வெங்காயத்துடன் சுட்ட பன்னீர்'], price: 220, ingredients: 'Paneer, curd, capsicum, tikka spices', allergens: 'Dairy', nutrition: [180, 280, 16, 10, 19, 2, 410] },
      { name: ['Nethili Fry', 'நெத்திலி வறுவல்'], about: ['Crisp anchovies, straight from Kasimedu', 'காசிமேட்டிலிருந்து வந்த மொறுமொறு நெத்திலி'], price: 240, type: 'non_veg', ingredients: 'Anchovy, chilli, turmeric, rice flour', allergens: 'Fish', nutrition: [150, 310, 27, 14, 16, 1, 690] },
    ],
  },
  {
    name: ['Biryani & Meals', 'பிரியாணி & சாப்பாடு'],
    dishes: [
      { name: ['Chicken Biryani', 'சிக்கன் பிரியாணி'], about: ['Seeraga samba rice, tender chicken, onion raita', 'சீரக சம்பா அரிசி, கோழி, வெங்காய பச்சடி'], price: 260, type: 'non_veg', ingredients: 'Seeraga samba rice, chicken, ghee, mint, whole spices', allergens: 'Dairy', nutrition: [350, 540, 28, 58, 21, 3, 890] },
      { name: ['Mutton Biryani', 'மட்டன் பிரியாணி'], about: ['Slow-cooked mutton in the same samba rice', 'மெதுவாக வெந்த மட்டனுடன் சீரக சம்பா'], price: 340, type: 'non_veg', ingredients: 'Seeraga samba rice, mutton, ghee, mint, whole spices', allergens: 'Dairy', nutrition: [350, 610, 30, 57, 28, 3, 920] },
      { name: ['Egg Biryani', 'முட்டை பிரியாணி'], about: ['Biryani rice with two boiled eggs', 'இரண்டு வேகவைத்த முட்டைகளுடன்'], price: 180, type: 'egg', ingredients: 'Seeraga samba rice, egg, ghee, mint', allergens: 'Egg, dairy', nutrition: [320, 470, 16, 60, 17, 3, 780] },
      { name: ['South Indian Meals', 'தென்னிந்திய சாப்பாடு'], about: ['Rice, sambar, rasam, kootu, poriyal, curd and appalam', 'சாதம், சாம்பார், ரசம், கூட்டு, பொரியல், தயிர், அப்பளம்'], price: 150, allergens: 'Dairy', nutrition: [550, 720, 18, 122, 16, 11, 1150] },
    ],
  },
  {
    name: ['Parotta', 'பரோட்டா'],
    dishes: [
      { name: ['Kothu Parotta', 'கொத்து பரோட்டா'], about: ['Parotta minced on the tawa with egg and salna', 'முட்டை, சால்னாவுடன் கொத்திய பரோட்டா'], price: 180, type: 'egg', soldOut: true, ingredients: 'Maida parotta, egg, onion, tomato, salna', allergens: 'Gluten, egg', nutrition: [280, 480, 15, 62, 18, 4, 760] },
      // No Tamil description, to show how the menu falls back.
      { name: ['Veg Kurma Parotta', 'வெஜ் குருமா பரோட்டா'], about: ['Two layered parottas with vegetable kurma', ''], price: 120, ingredients: 'Maida, coconut, carrot, beans, peas', allergens: 'Gluten, coconut', nutrition: [260, 460, 10, 61, 19, 6, 680] },
    ],
  },
  {
    name: ['Beverages', 'பானங்கள்'],
    dishes: [
      { name: ['Filter Coffee', 'ஃபில்டர் காபி'], about: ['Strong decoction, frothed the old way', 'பாரம்பரிய முறையில் நுரை பொங்கும் காபி'], price: 55, ingredients: 'Coffee-chicory decoction, milk, sugar', allergens: 'Dairy', nutrition: [150, 110, 4, 14, 4, 0, 60] },
      { name: ['Rose Milk', 'ரோஸ் மில்க்'], about: ['Chilled milk with rose syrup', 'ரோஜா சிரப் சேர்த்த குளிர்ந்த பால்'], price: 60, allergens: 'Dairy', nutrition: [200, 170, 6, 26, 5, 0, 90] },
      { name: ['Fresh Lime Soda', 'எலுமிச்சை சோடா'], about: ['Sweet, salt or both', 'இனிப்பு, உப்பு அல்லது இரண்டும்'], price: 50 },
    ],
  },
  {
    name: ['Desserts', 'இனிப்புகள்'],
    dishes: [
      { name: ['Elaneer Payasam', 'இளநீர் பாயசம்'], about: ['Tender coconut in chilled coconut milk', 'குளிர்ந்த தேங்காய்ப் பாலில் இளநீர் வழுக்கை'], price: 110, allergens: 'Coconut, dairy', nutrition: [150, 240, 3, 28, 13, 2, 45] },
      { name: ['Jigarthanda', 'ஜிகர்தண்டா'], about: ['Madurai’s own: milk, sarsaparilla and ice cream', 'மதுரை ஸ்பெஷல்: பால், நன்னாரி, ஐஸ்கிரீம்'], price: 95, allergens: 'Dairy', nutrition: [250, 330, 8, 46, 12, 1, 140] },
    ],
  },
];

const MYLAPORE: Section[] = [
  {
    name: ['Coffee & Tea', 'காபி & டீ'],
    dishes: [
      { name: ['Degree Coffee', 'டிகிரி காபி'], about: ['Pure milk, first decoction', 'முதல் டிகாக்‌ஷன், சுத்தமான பால்'], price: 45, allergens: 'Dairy', nutrition: [150, 105, 4, 13, 4, 0, 55] },
      { name: ['Sukku Coffee', 'சுக்கு காபி'], about: ['Dry ginger, pepper and palm jaggery. No milk', 'சுக்கு, மிளகு, கருப்பட்டி. பால் இல்லை'], price: 40, nutrition: [150, 60, 0, 15, 0, 0, 10] },
      { name: ['Ginger Tea', 'இஞ்சி டீ'], about: ['Boiled with crushed ginger', 'இடித்த இஞ்சியுடன் கொதிக்க வைத்தது'], price: 30, allergens: 'Dairy', nutrition: [150, 85, 3, 12, 3, 0, 45] },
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

/** Drawings whose file is not simply named after the dish. See demoArt.ts. */
const DRAWN: Record<string, string> = {
  'Ghee Podi Idli': 'idli', 'Masala Dosa': 'dosa', 'Ven Pongal': 'pongal', 'Medu Vada (2)': 'vada',
  'South Indian Meals': 'meals', 'Veg Kurma Parotta': 'parotta', 'Fresh Lime Soda': 'lime-soda', 'Elaneer Payasam': 'payasam', 'Degree Coffee': 'filter-coffee',
};
const drawnPath = (dish: string) => `demo/${DRAWN[dish] ?? dish.toLowerCase().replace(/ /g, '-')}.svg`;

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
        price: dish.price, foodType: dish.type ?? 'veg', available: !dish.soldOut, imagePath: drawnPath(dish.name[0]),
        ingredients: dish.ingredients ?? '', allergens: dish.allergens ?? '',
        servingG, calories, proteinG, carbsG, fatG, fibreG, sodiumMg,
      });
    }
  });
  return { categories, items };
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
export const DEMO_ADMIN_EMAIL = 'priya@demo.menuza';
export const DEMO_SLUG = 'marina-spice';

export function createDemoDb(now: number): DemoDb {
  const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString();
  const marina = 'demo-marina';
  const mylapore = 'demo-mylapore';
  const marinaMenu = buildMenu(marina, MARINA);
  const mylaporeMenu = buildMenu(mylapore, MYLAPORE);
  const tables = ['T01', 'T02', 'T03', 'T04'].map((code) => ({ id: `${marina}-${code}`, businessId: marina, code }));
  return {
    accounts: [
      { id: 'demo-arun', email: DEMO_OWNER_EMAIL, fullName: 'Arun Kumar', createdAt: daysAgo(40) },
      { id: 'demo-meena', email: 'meena@demo.menuza', fullName: 'Meena Ravi', createdAt: daysAgo(21) },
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
        logoPath: null, coverPath: null, defaultLanguage: 'en', theme: 'burgundy', brandColor: null, template: null, googleReviewUrl: '',
        status: 'published', suspended: false, allowedTemplates: ['tiffin-centre', 'dosa-corner', 'biryani', 'chettinad', 'seafood', 'parotta-stall'], createdAt: daysAgo(40),
      },
      {
        id: mylapore, ownerId: 'demo-meena', slug: 'mylapore-coffee', name: 'Mylapore Coffee House',
        description: 'Degree coffee and evening snacks near the tank.', descriptionTa: 'குளத்தருகே டிகிரி காபியும் மாலை சிற்றுண்டியும்.',
        address: '4 North Mada Street, Mylapore, Chennai 600004', phone: '+91 90000 00001', whatsapp: '919000000001',
        openingHours: everyDay({ open: '06:00', close: '21:00' }),
        logoPath: null, coverPath: null, defaultLanguage: 'ta', theme: 'coffee', brandColor: null, template: null, googleReviewUrl: '',
        status: 'published', suspended: false, allowedTemplates: ['filter-coffee', 'tea-stall', 'cafe'], createdAt: daysAgo(21),
      },
    ],
    categories: [...marinaMenu.categories, ...mylaporeMenu.categories],
    items: [...marinaMenu.items, ...mylaporeMenu.items],
    combos: [combo(marina, marinaMenu.items, ['Lunch Combo', 'மதிய காம்போ'], ['Chicken Biryani', 'Filter Coffee'], 289)],
    tables,
    events: sampleEvents(marina, marinaMenu.items, tables, now),
    problems: [],
  };
}
