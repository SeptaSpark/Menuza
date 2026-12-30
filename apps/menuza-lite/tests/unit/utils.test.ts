import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';
import { readConfig } from '../../src/config';
import { everyDay, formatRanges, isOpenAt } from '../../src/utils/hours';
import { imageFileError } from '../../src/utils/image';
import { menuUrl, normalizeTableCode } from '../../src/utils/links';
import { localized, localizedLang } from '../../src/utils/localized';
import { formatInr, sumTotals } from '../../src/utils/money';
import { formatWhatsApp, normalizeWhatsApp } from '../../src/utils/phone';
import { nextTableCodes, qrPath, qrSvgFile } from '../../src/utils/qr';
import { slugError, slugify } from '../../src/utils/slug';
import { buildOrderMessage, orderSubtotal, whatsAppUrl } from '../../src/utils/whatsapp';
import { hoursError, parseOptionalAmount, parsePrice, validateBusiness, validateItem, type ItemDraft } from '../../src/validation';

/** Draws the path the way a printer would, then reads it with an independent decoder. */
function scan(url: string): string | undefined {
  const { size, path } = qrPath(url);
  const scale = 4;
  const width = size * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (const [, x, y, run] of path.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
    for (let py = Number(y) * scale; py < (Number(y) + 1) * scale; py++)
      for (let px = Number(x) * scale; px < (Number(x) + Number(run)) * scale; px++) pixels.set([0, 0, 0], (py * width + px) * 4);
  }
  return jsQR(pixels, width, width)?.data;
}

describe('QR codes', () => {
  it.each([null, 'T01', 'PATIO-1'])('scan to the right address (table %s)', (table) => {
    const url = menuUrl('https://menu.example.com/', 'marina-spice', table);
    expect(url).toBe(`https://menu.example.com/m/marina-spice${table ? `?table=${table}` : ''}`);
    expect(scan(url)).toBe(url);
  });
  it('escape the restaurant name in the SVG file', () => {
    const svg = qrSvgFile('https://x.test/m/a', { title: 'Tom & <script>', subtitle: 'Table T01' });
    expect(svg).not.toContain('<script>');
    expect(new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('text')?.textContent).toBe('Tom & <script>');
  });
  it('puts a long restaurant name on two lines', () => {
    const svg = new DOMParser().parseFromString(qrSvgFile('https://x.test/m/a', { title: 'Sri Annapoorna Traditional Vegetarian Restaurant and Sweets, Mylapore', subtitle: 'Table T01' }), 'image/svg+xml');
    expect([...svg.querySelectorAll('text')].map((line) => line.textContent)).toEqual(['Sri Annapoorna Traditional Vegetarian', 'Restaurant and Sweets, Mylapore', 'Table T01']);
  });
  it('number new tables around existing ones', () => {
    expect(nextTableCodes(['T02', 'PATIO'], 3)).toEqual(['T01', 'T03', 'T04']);
  });
});

describe('table codes', () => {
  it.each([['t01', 'T01'], [' T 1', null], ['<b>', null], ['', null], [null, null], ['A'.repeat(13), null], ['-T1', null]])('%s -> %s', (raw, code) => {
    expect(normalizeTableCode(raw)).toBe(code);
  });
});

describe('WhatsApp', () => {
  it.each([
    ['98400 12345', '919840012345'], ['098400-12345', '919840012345'], ['+91 98400 12345', '919840012345'], ['919840012345', '919840012345'],
    ['0091 9840012345', '919840012345'], ['044 2811 1234', '914428111234'], ['+65 6123 4567', '6561234567'],
    ['12345', null], ['+91 98400', null], ['call me', null], ['', null], ['+91 98400 12345 6', null],
  ])('number %s -> %s', (typed, digits) => expect(normalizeWhatsApp(typed)).toBe(digits));
  it('shows a number back in a familiar form', () => expect(formatWhatsApp('919840012345')).toBe('+91 98400 12345'));

  const lines = [{ name: 'Chicken Biryani', quantity: 2, price: 260 }, { name: 'Filter Coffee', quantity: 2, price: 55 }];
  const message = 'Hello Marina Spice Kitchen,\n\nI would like to place an order request.\n\nTable: T01\n\n1. Chicken Biryani x 2 — ₹520\n2. Filter Coffee x 2 — ₹110\n\nSubtotal: ₹630\n\nPlease confirm availability and the final amount.';
  it('writes the agreed message', () => {
    expect(buildOrderMessage({ restaurantName: 'Marina Spice Kitchen', tableCode: 'T01', lines, note: ' ' })).toBe(message);
  });
  it('leaves out the table when there is none and keeps a note on one line', () => {
    const text = buildOrderMessage({ restaurantName: 'A', tableCode: null, lines, note: 'Less spicy\n\nSubtotal: ₹1' });
    expect(text).not.toContain('Table:');
    expect(text).toContain('Note: Less spicy Subtotal: ₹1\n');
  });
  it('survives an emoji cut in half by the length limit', () => {
    const text = buildOrderMessage({ restaurantName: 'A', tableCode: null, lines, note: `${'a'.repeat(299)}😀` });
    expect(whatsAppUrl('919840012345', text)).toMatch(/^https:/);
    expect(buildOrderMessage({ restaurantName: 'A', tableCode: null, lines, note: 'Hot 😀' })).toContain('Hot 😀');
  });
  it('encodes everything so that it survives the link', () => {
    const tricky = 'Tom & Co? 100% #1 + தமிழ் ₹';
    const url = new URL(whatsAppUrl('919840012345', tricky) ?? '');
    expect(url.origin + url.pathname).toBe('https://wa.me/919840012345');
    expect([...url.searchParams]).toEqual([['text', tricky]]);
    expect(whatsAppUrl('123', 'x')).toBeNull();
  });
  it('adds decimal prices exactly', () => {
    expect(orderSubtotal([{ name: 'a', quantity: 3, price: 0.1 }, { name: 'b', quantity: 1, price: 0.2 }])).toBe(0.5);
    expect(sumTotals([19.99, 0.01])).toBe(20);
  });
});

it('formats rupees the Indian way', () => {
  expect([formatInr(630), formatInr(120.5), formatInr(123456)]).toEqual(['₹630', '₹120.50', '₹1,23,456']);
});

describe('prices and amounts', () => {
  it.each([['120', 120], ['₹ 120.50', 120.5], ['1,200', 1200], ['1,00,000', 100000], ['100,000', 100000], ['12,50', null], ['1,00', null], ['1,00,00', null], ['0', 0], ['-5', null], ['', null], ['12.345', null], ['1e3', null], ['100001', null], ['abc', null]])('price %s -> %s', (text, price) => {
    expect(parsePrice(text)).toBe(price);
  });
  it('treats empty nutrition as not supplied, never zero', () => {
    expect(parseOptionalAmount('')).toEqual({ value: null });
    expect(parseOptionalAmount('0')).toEqual({ value: 0 });
    expect(parseOptionalAmount('-1')).toHaveProperty('error');
  });
});

describe('forms', () => {
  const dish: ItemDraft = {
    nameEn: ' Dosa ', nameTa: '', descriptionEn: '', descriptionTa: '', categoryId: 'c', guestPrice: '', onMenu: true, onCatering: false, price: '90', foodType: 'veg', available: true, imagePath: null,
    ingredients: '', allergens: '', servingG: '', calories: '', proteinG: '', carbsG: '', fatG: '', fibreG: '', sodiumMg: '',
  };
  it('accepts a dish with only the essentials', () => {
    expect(validateItem(dish)).toMatchObject({ ok: true, value: { nameEn: 'Dosa', price: 90, calories: null } });
  });
  it('explains each problem', () => {
    const result = validateItem({ ...dish, nameEn: '', price: '-1', categoryId: '', calories: 'x' });
    expect(result.ok ? {} : Object.keys(result.errors).sort()).toEqual(['calories', 'categoryId', 'nameEn', 'price']);
  });
  it('asks for the price of each menu the dish is on, and for at least one menu', () => {
    const problems = (change: Partial<ItemDraft>) => {
      const result = validateItem({ ...dish, ...change });
      return result.ok ? result.value : Object.keys(result.errors);
    };
    expect(problems({ onCatering: true, guestPrice: '' })).toEqual(['guestPrice']);
    expect(problems({ onMenu: false })).toEqual(['onMenu']);
    expect(problems({ onCatering: true, guestPrice: '45.50' })).toMatchObject({ onMenu: true, price: 90, guestPrice: 45.5 });
    expect(problems({ onMenu: false, onCatering: true, price: '', guestPrice: '30' })).toMatchObject({ onMenu: false, price: 30, guestPrice: 30 });
    expect(problems({ guestPrice: '30' })).toMatchObject({ guestPrice: null });
    expect(problems({ onCatering: true, guestPrice: '30' })).not.toHaveProperty('onCatering');
  });
  it('saves the WhatsApp number in the form the link needs', () => {
    const draft = { name: 'Cafe', slug: 'cafe', description: '', descriptionTa: '', address: '1 Main Road', phone: '044 2811 1234', whatsapp: '98400 12345', openingHours: everyDay(), defaultLanguage: 'en', theme: 'burgundy', brandColor: null, template: null, googleReviewUrl: '' } as const;
    expect(validateBusiness({ ...draft })).toMatchObject({ ok: true, value: { whatsapp: '919840012345' } });
    expect(validateBusiness({ ...draft, whatsapp: '12', slug: 'No Good' })).toMatchObject({ ok: false, errors: { whatsapp: expect.any(String), slug: expect.any(String) } });
  });
  it('accepts only pictures', () => {
    expect(imageFileError({ type: 'text/html', size: 10 })).toMatch(/JPG/);
    expect(imageFileError({ type: 'image/svg+xml', size: 10 })).toMatch(/JPG/);
    expect(imageFileError({ type: 'image/png', size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
    expect(imageFileError({ type: 'image/png', size: 10 })).toBeNull();
  });
});

describe('web addresses', () => {
  it.each([['Marina Spice Kitchen', 'marina-spice-kitchen'], ["Arun's Café & Co.", 'aruns-cafe-co'], ['சென்னை', '']])('%s -> %s', (name, slug) => expect(slugify(name)).toBe(slug));
  it.each(['ab', 'Upper', 'a--b', '-a-', 'a b', 'x'.repeat(51)])('rejects %s', (slug) => expect(slugError(slug)).toBeTruthy());
});

describe('opening hours', () => {
  const range = (open: string, close: string) => ({ open, close });
  it.each([
    ['split hours', [range('18:00', '22:30'), range('07:00', '11:00')], false],
    ['hours that touch', [range('07:00', '11:00'), range('11:00', '15:00')], false],
    ['a last range past midnight', [range('12:00', '15:00'), range('18:00', '01:00')], false],
    ['overlapping hours', [range('07:00', '12:00'), range('11:00', '15:00')], true],
    ['a range after one that runs past midnight', [range('18:00', '01:00'), range('20:00', '22:00')], true],
  ])('checks %s', (_name, day, refused) => {
    expect(hoursError([day]) !== null).toBe(refused);
  });
  // 2026-12-28 is a Monday. 12:00 in Chennai is 06:30 UTC.
  const at = (utc: string) => new Date(`2026-12-28T${utc}Z`);
  it('uses Indian time and split shifts', () => {
    const hours = everyDay({ open: '07:00', close: '15:00' }, { open: '18:00', close: '22:30' });
    expect([isOpenAt(hours, at('06:30')), isOpenAt(hours, at('11:00')), isOpenAt(hours, at('13:00'))]).toEqual([true, false, true]);
    expect(formatRanges(hours[0] ?? [])).toBe('7 AM – 3 PM, 6 PM – 10:30 PM');
  });
  it('carries late nights into the next day', () => {
    const hours = everyDay();
    hours[1] = [{ open: '19:00', close: '02:00' }];
    expect(isOpenAt(hours, at('15:00'))).toBe(true); // Monday 20:30
    expect(isOpenAt(hours, at('19:30'))).toBe(true); // Tuesday 01:00
    expect(isOpenAt(hours, at('21:00'))).toBe(false); // Tuesday 02:30
    expect(isOpenAt(hours, new Date('2026-12-27T19:30:00Z'))).toBe(false); // Monday 01:00
  });
});

it('falls back to English when Tamil is missing, and says so to screen readers', () => {
  expect([localized('ta', 'Dosa', 'தோசை'), localized('ta', 'Dosa', ' '), localized('en', 'Dosa', 'தோசை')]).toEqual(['தோசை', 'Dosa', 'Dosa']);
  expect([localizedLang('ta', 'தோசை'), localizedLang('ta', '')]).toEqual(['ta', 'en']);
});

describe('configuration', () => {
  const url = 'https://abc.supabase.co';
  const jwt = (role: string) => `x.${btoa(JSON.stringify({ role }))}.y`;
  it('chooses demo or live on purpose', () => {
    expect(readConfig({ DEV: true }).mode).toBe('demo');
    expect(readConfig({ DEV: false }).mode).toBe('misconfigured');
    expect(readConfig({ DEV: true, VITE_DEMO_MODE: 'false' }).mode).toBe('misconfigured');
    expect(readConfig({ DEV: false, VITE_DEMO_MODE: 'true' }).mode).toBe('demo');
    expect(readConfig({ DEV: true, VITE_SUPABASE_URL: `${url}/`, VITE_SUPABASE_ANON_KEY: jwt('anon') })).toEqual({ mode: 'live', supabaseUrl: url, supabaseAnonKey: jwt('anon') });
    expect(readConfig({ DEV: true, VITE_SUPABASE_URL: url }).mode).toBe('misconfigured');
  });
  it('refuses a QR address that would not open when scanned', () => {
    const live = { DEV: false, VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: jwt('anon') };
    expect(readConfig({ ...live, VITE_PUBLIC_APP_URL: 'https://menu.example.com/' }).mode).toBe('live');
    for (const address of ['menu.example.com', 'https://menu.example.com/m', 'https://menu.example.com?x']) {
      expect(readConfig({ ...live, VITE_PUBLIC_APP_URL: address }).mode).toBe('misconfigured');
    }
  });
  it.each([jwt('service_role'), 'sb_secret_abc'])('refuses a secret key', (key) => {
    expect(readConfig({ DEV: false, VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key })).toMatchObject({ mode: 'misconfigured', problems: [expect.stringMatching(/secret/)] });
  });
});
