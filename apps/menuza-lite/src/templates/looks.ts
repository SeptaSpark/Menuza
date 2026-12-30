/** How each menu template looks. Customers download this file, so the dish lists are kept apart in starters.ts. */
export type MenuStyle = 'classic' | 'cards' | 'photo' | 'elegant' | 'bold' | 'compact';
export interface Look { style: MenuStyle; colour: string; art: readonly [string, string] }

/** Line drawings on a 24 by 24 grid, repeated on the cover. */
const ART = {
  cup: 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5ZM16 10h2a2 2 0 0 1 0 5h-2M8 5c0-1 1-1 1-2M12 5c0-1 1-1 1-2',
  tumbler: 'M8 4h8l-1 11H9ZM5 15h14l-2 5H7ZM8.500 8h7',
  bean: 'M12 3c5 0 7 5 6 10s-5 8-8 8-6-4-5-10 3-8 7-8ZM13 3c-4 6 3 10-2 18',
  dosa: 'M3 15 19 6a2 2 0 0 1 2 3L6 19a2.500 2.500 0 0 1-3-4ZM8 13l2 3M13 10l2 3',
  idli: 'M3 16a5 3 0 0 1 10 0a5 3 0 0 1-10 0M11 9a5 3 0 0 1 10 0a5 3 0 0 1-10 0M6 15v.01M15 8v.01',
  leaf: 'M4 20C4 9 10 4 20 4c0 10-5 16-16 16ZM4 20 15 9M9 15V9M9 15h6',
  pot: 'M4 10h16v4a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6ZM6 10a6 4 0 0 1 12 0M12 6V4M2 12h2M20 12h2',
  fish: 'M3 12c4-6 11-6 14 0-3 6-10 6-14 0ZM17 12l4-4v8ZM7 11v.01M11 9c1 2 1 4 0 6',
  drumstick: 'M13 4a6 6 0 0 1 7 7c-1 4-5 5-9 4l-4 4a2 2 0 1 1-3-1 2 2 0 1 1 1-3l4-4c-1-3 0-6 4-7Z',
  skewer: 'M4 20 20 4M7 13l4 4 3-3-4-4ZM12 8l4 4 3-3-4-4Z',
  spiral: 'M12 12a2 2 0 1 1-2-2 4 4 0 1 1-1 6 6 6 0 1 1 8 2M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0',
  pizza: 'M12 21 3 6c6-3 12-3 18 0ZM5 9c5-2 9-2 14 0M10 12v.01M14 11v.01M12 16v.01',
  burger: 'M4 10a8 6 0 0 1 16 0ZM3 13h18M4 16h16v1a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3ZM9 7v.01M13 6v.01',
  noodles: 'M3 12h18a9 8 0 0 1-18 0ZM8 12V5M12 12V5M16 12V5M4 6l16-3',
  momo: 'M3 16c0-6 4-9 9-9s9 3 9 9c0 3-18 3-18 0ZM12 7v5M8 8l2 4M16 8l-2 4',
  wrap: 'M7 3h10l-2 18H9ZM7 8h10M8 13l8-3M9 18l6-3',
  sandwich: 'M3 16 12 5l9 11ZM3 16v3h18v-3M8 13h8',
  chaat: 'M5 9a7 3 0 0 1 14 0v2a7 7 0 0 1-14 0ZM9 9v.01M13 8v.01M15 10v.01M5 10a7 3 0 0 0 14 0',
  cone: 'M7 10a5 5 0 1 1 10 0ZM7 10l5 11 5-11M9 14l5-4M11 18l4-4',
  cake: 'M4 20v-8h16v8ZM4 15c3 2 5-2 8 0s5 2 8 0M12 12V8M12 5v.01',
  bread: 'M5 11a3 3 0 0 1 2-6h10a3 3 0 0 1 2 6v8H5ZM9 10l2 3M13 10l2 3',
  cookie: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9 9v.01M14 8v.01M15 14v.01M10 15v.01M12 12v.01',
  laddu: 'M3 16a4 4 0 1 0 8 0 4 4 0 1 0-8 0M13 16a4 4 0 1 0 8 0 4 4 0 1 0-8 0M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  juice: 'M7 7h10l-1.500 14h-7ZM12 7l2-5h3M8 12h8M10 16v.01M13 17v.01',
  shake: 'M7 9h10l-1 12H8ZM6 9a6 5 0 0 1 12 0ZM12 4l1-2',
  coconut: 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M6 7c3 3 9 3 12 0M13 7l3-5',
  cane: 'M8 21 12 3M13 21 17 3M9 15h5M10 9h5M12 3h5M8 21h5',
  salad: 'M3 12h18a9 8 0 0 1-18 0ZM6 12a3 3 0 0 1 4-4 4 4 0 0 1 8 1v3M12 9v3',
  chilli: 'M18 6c1 8-5 14-14 14 6-2 8-6 9-12a2.500 2.500 0 0 1 5-2ZM16 5l2-3',
  grain: 'M12 21V9M12 9c-3-1-3-4 0-6 3 2 3 5 0 6M12 14c-4 0-5-2-5-5M12 14c4 0 5-2 5-5M12 19c-4 0-5-2-5-5M12 19c4 0 5-2 5-5',
  thali: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M7 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0M9 15a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  flame: 'M12 3c5 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 2 2 3 1-2 1-5 1-8Z',
  egg: 'M12 4c4 0 7 6 7 10a7 6 0 0 1-14 0c0-4 3-10 7-10ZM10 13a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  waffle: 'M5 5h14v14H5ZM10 5v14M14 5v14M5 10h14M5 14h14',
} as const;

const look = (style: MenuStyle, colour: string, first: keyof typeof ART, second: keyof typeof ART): Look => ({ style, colour, art: [ART[first], ART[second]] });

const LOOKS = {
  'tiffin-centre': look('classic', '#0c7154', 'idli', 'dosa'),
  'dosa-corner': look('bold', '#9d4908', 'dosa', 'chilli'),
  'idli-shop': look('elegant', '#3c6b5b', 'idli', 'leaf'),
  'veg-meals': look('elegant', '#2a712d', 'leaf', 'thali'),
  'non-veg-mess': look('bold', '#9f1d20', 'drumstick', 'leaf'),
  'chettinad': look('elegant', '#7a1f1f', 'chilli', 'pot'),
  'parotta-stall': look('compact', '#8f5411', 'spiral', 'pot'),
  'seafood': look('cards', '#0b6289', 'fish', 'leaf'),
  'kerala': look('cards', '#1b6e4a', 'coconut', 'fish'),
  'andhra': look('bold', '#b3261e', 'chilli', 'thali'),
  'udupi': look('classic', '#a04a00', 'dosa', 'cup'),
  'kongu': look('elegant', '#6b4f1d', 'pot', 'grain'),
  'biryani': look('bold', '#8a3b12', 'pot', 'drumstick'),
  'military-hotel': look('compact', '#4b5320', 'drumstick', 'pot'),
  'variety-rice': look('classic', '#7a5d00', 'pot', 'leaf'),
  'millet-kitchen': look('elegant', '#7a5c1e', 'grain', 'leaf'),
  'north-indian': look('cards', '#a33b00', 'pot', 'skewer'),
  'punjabi-dhaba': look('bold', '#8f1f47', 'flame', 'pot'),
  'chaat': look('photo', '#b0305c', 'chaat', 'chilli'),
  'pav-bhaji': look('compact', '#b23a1a', 'burger', 'chilli'),
  'kathi-rolls': look('photo', '#7a5200', 'wrap', 'chilli'),
  'momo': look('photo', '#9c2f3f', 'momo', 'noodles'),
  'tandoori-grill': look('bold', '#8c1c13', 'skewer', 'flame'),
  'gujarati-thali': look('elegant', '#a13d63', 'thali', 'grain'),
  'evening-snacks': look('compact', '#8a5a00', 'chilli', 'tumbler'),
  'chinese': look('cards', '#b01e23', 'noodles', 'chilli'),
  'burger': look('photo', '#a34700', 'burger', 'egg'),
  'pizza': look('photo', '#b3281e', 'pizza', 'leaf'),
  'shawarma': look('photo', '#6d4c1f', 'wrap', 'flame'),
  'fried-chicken': look('bold', '#b3121d', 'drumstick', 'burger'),
  'sandwich': look('cards', '#436c0d', 'sandwich', 'leaf'),
  'italian': look('elegant', '#1f6b45', 'pizza', 'noodles'),
  'arabian-mandi': look('elegant', '#6a4a16', 'pot', 'flame'),
  'ramen': look('cards', '#33415c', 'noodles', 'egg'),
  'barbecue': look('bold', '#3f2a20', 'flame', 'skewer'),
  'bakery': look('photo', '#8b4a1f', 'bread', 'cookie'),
  'cake-shop': look('photo', '#ad2e6a', 'cake', 'cookie'),
  'sweets': look('elegant', '#955400', 'laddu', 'grain'),
  'savouries': look('compact', '#94530a', 'spiral', 'laddu'),
  'ice-cream': look('photo', '#1b689a', 'cone', 'waffle'),
  'desserts': look('photo', '#7b3fa0', 'waffle', 'cone'),
  'cookies': look('photo', '#6b3e26', 'cookie', 'cake'),
  'tea-stall': look('compact', '#7c3f12', 'tumbler', 'laddu'),
  'filter-coffee': look('classic', '#5b3420', 'tumbler', 'bean'),
  'cafe': look('cards', '#4a4038', 'cup', 'bean'),
  'juice-bar': look('photo', '#a2480a', 'juice', 'leaf'),
  'milkshakes': look('photo', '#a3357f', 'shake', 'cone'),
  'coconut-cane': look('compact', '#2e7031', 'coconut', 'cane'),
  'salads': look('cards', '#366e1b', 'salad', 'leaf'),
  'canteen': look('compact', '#1f4e79', 'thali', 'cup'),
} as const satisfies Record<string, Look>;

export type TemplateId = keyof typeof LOOKS;
export const TEMPLATE_IDS = Object.keys(LOOKS) as TemplateId[];

/** null for no template, and for one this version does not know. */
export function lookOf(template: string | null): Look | null {
  return template && Object.hasOwn(LOOKS, template) ? LOOKS[template as TemplateId] : null;
}
