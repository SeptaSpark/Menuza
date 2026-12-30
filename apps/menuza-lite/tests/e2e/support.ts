import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import type { MenuzaApi } from '../../src/services/api';
import { createSupabaseApi } from '../../src/services/supabase/supabaseApi';
import type { Business, BusinessInput, MenuItem, MenuItemInput } from '../../src/types';
import { NO_CATERING } from '../../src/utils/catering';
import { everyDay } from '../../src/utils/hours';
import { TEST_ANON_KEY } from '../support/anonKey';
import { DATABASE, LIVE } from '../support/ports';

export const DATABASE_URL = `http://127.0.0.1:${DATABASE}`;
export const PASSWORD = 'only-for-tests-1';
let counter = 0;
/** Tests run side by side on one database, so nothing may be named twice. */
export const unique = (name: string) => `${name}-${process.pid}-${Date.now().toString(36)}-${counter++}`;

export function picture(width = 640, height = 480): { name: string; mimeType: string; buffer: Buffer } {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([200, 120, 40, 255], i);
  return { name: 'dosa.png', mimeType: 'image/png', buffer: PNG.sync.write(png) };
}

export interface Owner { api: MenuzaApi; email: string; business: Business; items: MenuItem[] }
type Dish = Partial<MenuItemInput> & { nameEn: string };

/** A restaurant made through the same service the site uses, for tests that are not about setting one up. */
export async function seedOwner(patch: Partial<BusinessInput> = {}, dishes: Dish[] = [{ nameEn: 'Masala Dosa', nameTa: 'மசாலா தோசை', price: 110 }, { nameEn: 'Filter Coffee', price: 55.5 }]): Promise<Owner> {
  // Sign-up reads the page's address to build its email link.
  Object.assign(globalThis, { window: { location: { origin: `http://127.0.0.1:${LIVE}` } } });
  const api = createSupabaseApi(DATABASE_URL, TEST_ANON_KEY);
  const slug = unique('mess');
  const email = `${slug}@example.com`;
  await api.auth.signUp({ email, password: PASSWORD, fullName: 'Test Owner' });
  const business = await api.business.create({
    slug, name: 'Test Mess', description: '', descriptionTa: '', address: '1 Main Road, Chennai', phone: '+91 98400 12345', whatsapp: '919840012345',
    openingHours: everyDay({ open: '00:00', close: '23:59' }), logoPath: null, coverPath: null, defaultLanguage: 'en', theme: 'burgundy', brandColor: null, template: null, googleReviewUrl: '', status: 'published', ...NO_CATERING, ...patch,
  });
  const items: MenuItem[] = [];
  if (dishes.length) {
    const category = await api.menu.createCategory(business.id, { nameEn: 'Tiffin', nameTa: 'டிபன்', enabled: true });
    for (const dish of dishes) {
      items.push(await api.menu.createItem(business.id, {
        categoryId: category.id, nameTa: '', descriptionEn: '', descriptionTa: '', price: 50, guestPrice: null, onMenu: true, foodType: 'veg', available: true, imagePath: null,
        ingredients: '', allergens: '', servingG: null, calories: null, proteinG: null, carbsG: null, fatG: null, fibreG: null, sodiumMg: null, ...dish,
      }));
    }
  }
  return { api, email, business, items };
}

export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
}

/** The number and text WhatsApp would receive. The link itself is never opened. */
export async function whatsAppRequest(link: Locator): Promise<{ number: string; text: string }> {
  await expect(link).toHaveAttribute('href', /^https:\/\/wa\.me\//);
  const url = new URL((await link.getAttribute('href')) ?? '');
  return { number: url.pathname.slice(1), text: url.searchParams.get('text') ?? '' };
}

/** Clicks the WhatsApp button for real, but keeps the message on this computer. */
export async function blockWhatsApp(page: Page): Promise<void> {
  await page.context().route('https://wa.me/**', (route) => route.fulfill({ contentType: 'text/html', body: 'WhatsApp would open here' }));
}

/** Applies the security headers the hosts send, which the preview server does not. */
export async function enforceHeaders(page: Page): Promise<string[]> {
  const policy = /Content-Security-Policy: (.+)/.exec(readFileSync('public/_headers', 'utf8'))?.[1]?.trim();
  if (!policy) throw new Error('No Content-Security-Policy in public/_headers');
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) blocked.push(message.text());
  });
  await page.route((url) => url.port !== String(DATABASE), async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    const response = await route.fetch();
    // Only the database address differs from production.
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': policy.replaceAll('https://*.supabase.co', DATABASE_URL) } });
  });
  return blocked;
}

export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const { content, screen } = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }));
  expect(content, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(screen);
}

/** Opens a menu, which starts as a book, and shows every dish at once as a list. */
export async function openList(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.getByRole('button', { name: /^(List|பட்டியல்)$/ }).click();
}
