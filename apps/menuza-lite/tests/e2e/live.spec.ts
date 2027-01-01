import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { totp } from '../support/totp';
import { TEST_ANON_KEY } from '../support/anonKey';
import { blockWhatsApp, DATABASE_URL, enforceHeaders, expectNoSidewaysScroll, openList, PASSWORD, picture, seedOwner, signIn, unique, whatsAppRequest } from './support';

const PHONE = { width: 360, height: 740 };

async function addDish(page: Page, dish: { en: string; ta?: string; price: string; photo?: boolean }) {
  await page.getByRole('button', { name: 'Add a dish', exact: true }).first().click();
  const form = page.getByRole('dialog', { name: 'Add a dish' });
  await form.getByLabel('Name in English').fill(dish.en);
  if (dish.ta) await form.getByLabel('Name in Tamil').fill(dish.ta);
  await form.getByLabel('Price').fill(dish.price);
  if (dish.photo) await form.getByLabel('Photo').setInputFiles(picture());
  await form.getByRole('button', { name: 'Add dish' }).click();
  await expect(form).toBeHidden();
}

async function saveFile(page: Page, button: string) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()]);
  return { name: download.suggestedFilename(), bytes: readFileSync(await download.path()) };
}
/** Downloads a picture and reads the code in it. */
async function scanFile(page: Page, button: string) {
  const { name, bytes } = await saveFile(page, button);
  const { data, width, height } = PNG.sync.read(bytes);
  return { name, text: jsQR(new Uint8ClampedArray(data), width, height)?.data };
}

test('an owner opens a restaurant, a customer orders, and the owner sees it', async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  const blocked = await enforceHeaders(page);
  const slug = unique('anna-mess');

  // Sign up and set up the restaurant
  await page.goto('/signup');
  await page.getByLabel('Your name').fill('Anna');
  await page.getByLabel('Email').fill(`${slug}@example.com`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Restaurant name').fill('Anna & Sons Mess');
  await expect(page.getByLabel('Menu web address')).toHaveValue(/^anna.*sons-mess$/);
  await page.getByLabel('Menu web address').fill(slug);
  await page.getByLabel('Address', { exact: true }).fill('12 Kutchery Road, Mylapore, Chennai 600004');
  await page.getByLabel('Phone number').fill('+91 98400 12345');
  await page.getByLabel('WhatsApp number').fill('98400 54321');
  await page.getByLabel('Logo').setInputFiles(picture(300, 300));
  await page.getByLabel('Cover photo').setInputFiles(picture(1600, 600));
  await page.getByRole('button', { name: 'Save and continue' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();

  // Menu
  await page.goto('/dashboard/categories');
  await page.getByRole('button', { name: 'Add a category' }).click();
  const category = page.getByRole('dialog', { name: 'Add a category' });
  await category.getByLabel('Name in English').fill('Morning Tiffin');
  await category.getByLabel('Name in Tamil').fill('காலை டிபன்');
  await category.getByRole('button', { name: 'Add category' }).click();
  await expect(category).toBeHidden();
  await page.goto('/dashboard/menu');
  await addDish(page, { en: 'Masala Dosa', ta: 'மசாலா தோசை', price: '110', photo: true });
  await addDish(page, { en: 'Filter Coffee', price: '55.50' });

  // A customer cannot see a draft
  const customerContext = await browser.newContext({ baseURL, viewport: PHONE, hasTouch: true });
  const customer = await customerContext.newPage();
  const customerBlocked = await enforceHeaders(customer);
  await blockWhatsApp(customer);
  await customer.goto(`/m/${slug}?table=T01`);
  await expect(customer.getByRole('heading', { name: 'This menu is not available' })).toBeVisible();

  await page.goto('/dashboard/settings');
  await page.getByRole('button', { name: 'Publish menu' }).click();
  await expect(page.getByRole('heading', { name: 'Your menu is published' })).toBeVisible();

  // QR codes: the downloaded files must lead to this restaurant and table
  await page.goto('/dashboard/qr');
  await page.getByLabel('Tables to add').fill('2');
  await page.getByRole('button', { name: 'Add tables' }).click();
  await page.getByText('Only the code, without the design').click();
  const readPng = () => scanFile(page, 'Download PNG');
  expect(await readPng()).toEqual({ name: `${slug}-qr.png`, text: `${baseURL}/m/${slug}` });
  await page.getByRole('button', { name: 'T01', exact: true }).click();
  const table = await readPng();
  expect(table).toEqual({ name: `${slug}-t01-qr.png`, text: `${baseURL}/m/${slug}?table=T01` });

  const [svg] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download SVG' }).click()]);
  // The same file, drawn by the browser and read back.
  const drawn = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 800, height: Math.round((800 * image.height) / image.width) });
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  }, readFileSync(await svg.path(), 'utf8'));
  const pixels = PNG.sync.read(Buffer.from(drawn, 'base64'));
  expect(jsQR(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height)?.data).toBe(table.text);

  // The customer scans that code
  await openList(customer, table.text ?? '');
  await expect(customer.getByRole('heading', { name: 'Anna & Sons Mess' })).toBeVisible();
  await expect(customer.getByText('Table T01')).toBeVisible();
  const photo = customer.locator('.pm-dish-photo img, img.pm-dish-photo').first();
  await expect.poll(() => photo.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await customer.getByRole('button', { name: 'தமிழ்' }).click();
  await expect(customer.getByRole('heading', { name: 'காலை டிபன்' })).toBeVisible();
  await expect(customer.getByRole('button', { name: 'Filter Coffee', exact: true })).toBeVisible();
  await customer.reload();
  await expect(customer.getByRole('button', { name: 'மசாலா தோசை', exact: true })).toBeVisible();
  await customer.getByRole('button', { name: 'English' }).click();
  await customer.getByRole('button', { name: 'Masala Dosa', exact: true }).click();
  await customer.getByRole('dialog', { name: 'Masala Dosa' }).getByRole('button', { name: 'Add Masala Dosa' }).click();
  await customer.getByRole('button', { name: 'One more Masala Dosa' }).last().click();
  await customer.getByRole('button', { name: 'Close', exact: true }).click();
  await customer.getByRole('button', { name: 'Add Filter Coffee' }).click();
  await customer.getByRole('button', { name: /View order/ }).click();
  const order = customer.getByRole('dialog', { name: 'Your order' });
  await order.getByLabel(/Note for the restaurant/).fill('Less spicy & no onion #1,\nகாரம் குறைவாக');
  const send = order.getByRole('link', { name: 'Send on WhatsApp' });
  await expect(order.getByText('Your order request will be sent to the restaurant through WhatsApp. The restaurant will confirm your order.')).toBeVisible();
  expect(await whatsAppRequest(send)).toEqual({
    number: '919840054321',
    text: [
      'Hello Anna & Sons Mess,', 'I would like to place an order request.', 'Table: T01',
      '1. Masala Dosa x 2 — ₹220\n2. Filter Coffee x 1 — ₹55.50', 'Subtotal: ₹275.50',
      'Note: Less spicy & no onion #1, காரம் குறைவாக', 'Please confirm availability and the final amount.',
    ].join('\n\n'),
  });
  await Promise.all([customerContext.waitForEvent('page'), send.click()]);
  await expect(order.getByText(/Did WhatsApp open/)).toBeVisible();

  // The owner sees exactly that activity: two opens, one dish, one tap, one switch to Tamil and one back
  await page.goto('/dashboard/analytics');
  const figure = (name: string) => page.locator('.period-figures > div', { hasText: name }).locator('dd');
  await expect(figure('Menu opens')).toHaveText('2');
  await expect(figure('Dish details opened')).toHaveText('1');
  await expect(figure('WhatsApp order taps')).toHaveText('1');
  await expect(page.getByRole('row', { name: 'T01 2 1' })).toBeVisible();

  // Price and availability changes reach the customer, who is told before sending
  await page.goto('/dashboard/menu');
  await page.getByRole('button', { name: /Change price of Masala Dosa/ }).click();
  await page.getByLabel('New price of Masala Dosa in rupees').fill('125');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Change price of Masala Dosa, now ₹125' })).toBeVisible();
  await page.locator('label', { has: page.getByRole('switch', { name: 'Filter Coffee is available' }) }).click();
  await expect(page.getByRole('switch', { name: 'Filter Coffee is available' })).toBeEnabled();
  await order.getByRole('button', { name: 'Close', exact: true }).click();
  await customer.getByRole('button', { name: /View order/ }).click();
  await expect(order.getByText('Masala Dosa is now ₹125. It was ₹110.')).toBeVisible();
  await expect(order.getByText('Filter Coffee is sold out. We took it out of your order.')).toBeVisible();
  await expect(order.getByRole('link', { name: 'Send on WhatsApp' })).not.toHaveAttribute('href');
  await order.getByRole('button', { name: 'OK, continue' }).click();
  expect((await whatsAppRequest(order.getByRole('link', { name: 'Send on WhatsApp' }))).text).toContain('Subtotal: ₹250');

  expect(blocked, 'blocked by the security headers').toEqual([]);
  expect(customerBlocked, 'blocked by the security headers').toEqual([]);
  await customerContext.close();
});

test('two owners never see or change each other’s restaurant', async ({ page }) => {
  const [arun, meena] = await Promise.all([seedOwner({ name: 'Arun Mess' }), seedOwner({ name: 'Meena Cafe', status: 'draft' }, [{ nameEn: 'Secret Vadai' }])]);
  await signIn(page, arun.email);
  await expect(page.getByText('Arun Mess', { exact: true })).toBeVisible();
  await page.goto('/dashboard/menu');
  await expect(page.getByText('Masala Dosa', { exact: true })).toBeVisible();
  await expect(page.getByText(/Secret Vadai/)).toHaveCount(0);
  // Another owner's draft looks exactly like an address that does not exist
  await page.goto(`/m/${meena.business.slug}`);
  await expect(page.getByRole('heading', { name: 'This menu is not available' })).toBeVisible();

  // Straight to the database with Arun's own session, past every screen
  const reply = await page.evaluate(async ({ url, key, businessId, itemId }) => {
    const stored = Object.keys(localStorage).find((name) => name.includes('auth-token'));
    const { access_token } = JSON.parse(localStorage.getItem(stored ?? '') ?? '{}') as { access_token: string };
    const call = async (path: string, init: RequestInit = {}) => {
      const response = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { apikey: key, authorization: `Bearer ${access_token}`, 'content-type': 'application/json', prefer: 'return=representation' } });
      return { ok: response.ok, body: (await response.json()) as unknown };
    };
    return {
      signedIn: Boolean(access_token),
      read: await call(`menu_items?business_id=eq.${businessId}&select=*`),
      update: await call(`menu_items?id=eq.${itemId}`, { method: 'PATCH', body: JSON.stringify({ price: 1 }) }),
      remove: await call(`businesses?id=eq.${businessId}`, { method: 'DELETE' }),
      events: await call(`analytics_events?business_id=eq.${businessId}&select=*`),
      insert: await call('menu_categories', { method: 'POST', body: JSON.stringify({ business_id: businessId, name_en: 'Hacked' }) }),
    };
  }, { url: DATABASE_URL, key: TEST_ANON_KEY, businessId: meena.business.id, itemId: meena.items[0]?.id ?? '' });
  expect(reply.signedIn).toBe(true);
  for (const attempt of [reply.read, reply.update, reply.remove, reply.events]) if (attempt.ok) expect(attempt.body).toEqual([]);
  expect(reply.insert.ok).toBe(false);
  expect(await meena.api.menu.listItems(meena.business.id)).toMatchObject([{ nameEn: 'Secret Vadai', price: 50 }]);
  expect(await meena.api.menu.listCategories(meena.business.id)).toHaveLength(1);
});

test('an owner sells a combo in their own colour, and the SeptaMenu team can pause the menu', async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000);
  const { email, business } = await seedOwner();
  const blocked = await enforceHeaders(page);
  await signIn(page, email);
  await page.goto('/dashboard/combos');
  await page.getByRole('button', { name: 'Add a combo' }).click();
  const form = page.getByRole('dialog', { name: 'Add a combo' });
  await form.getByLabel('Name in English').fill('Morning Set');
  for (const dish of [/^Masala Dosa/, /^Filter Coffee/]) {
    await form.getByLabel('Dishes in this combo').selectOption(await form.getByRole('option', { name: dish }).getAttribute('value'));
    await form.getByRole('button', { name: 'Add to combo' }).click();
  }
  await form.getByLabel('Combo price').fill('150');
  await form.getByRole('button', { name: 'Add combo' }).click();
  await expect(page.getByText('instead of ₹165.50')).toBeVisible();
  await page.goto('/dashboard/settings');
  await page.getByRole('radio', { name: 'Your own colour' }).check();
  await page.getByLabel('Choose your colour').fill('#7a1f5c');
  await page.getByLabel(/Google review link/).fill('https://g.page/r/abc/review');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();

  const visitor = await browser.newContext({ baseURL });
  const customer = await visitor.newPage();
  await openList(customer, `/m/${business.slug}`);
  await customer.getByRole('button', { name: 'Add Morning Set' }).click();
  expect(await customer.locator('.pm').evaluate((menu) => getComputedStyle(menu).getPropertyValue('--theme'))).toBe('#7a1f5c');
  await expect(customer.getByRole('link', { name: 'Review us on Google' })).toHaveAttribute('href', 'https://g.page/r/abc/review');
  await customer.getByRole('button', { name: /View order/ }).click();
  const send = customer.getByRole('dialog', { name: 'Your order' }).getByRole('link', { name: 'Send on WhatsApp' });
  expect((await whatsAppRequest(send)).text).toContain('1. Morning Set (Masala Dosa + Filter Coffee) x 1 — ₹150');

  // The team pauses it; the owner is told and cannot undo it.
  const team = await browser.newContext({ baseURL });
  const admin = await team.newPage();
  const adminEmail = `admin-${unique('team')}@example.com`;
  await admin.goto('/signup');
  await admin.getByLabel('Your name').fill('Team');
  await admin.getByLabel('Email').fill(adminEmail);
  await admin.getByLabel('Password').fill(PASSWORD);
  await admin.getByRole('button', { name: 'Create account' }).click();
  await expect(admin.getByRole('button', { name: 'Create account' })).toBeHidden();
  // Nothing is shown until the phone's code is checked, here and on every later sign-in.
  const adminBlocked = await enforceHeaders(admin);
  await admin.goto('/admin');
  await admin.getByRole('button', { name: 'I have the app' }).click();
  const key = ((await admin.locator('.second-step-key').textContent()) ?? '').replaceAll(' ', '');
  const pixels = PNG.sync.read(await admin.locator('.second-step-code svg').screenshot({ scale: 'css' }));
  expect(jsQR(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height)?.data).toContain(`secret=${key}`);
  await expectNoSidewaysScroll(admin);
  await admin.getByLabel('6-digit code').fill('000000');
  await admin.getByRole('button', { name: 'Continue' }).click();
  await expect(admin.getByText(/That code is not right/)).toBeVisible();
  await admin.getByLabel('6-digit code').fill(totp(key));
  await admin.getByRole('button', { name: 'Continue' }).click();
  await expect(admin.getByLabel('Search restaurants')).toBeVisible();
  await admin.getByRole('button', { name: 'Sign out' }).click();
  await admin.getByLabel('Email').fill(adminEmail);
  await admin.getByLabel('Password').fill(PASSWORD);
  await admin.getByRole('button', { name: 'Sign in' }).click();
  await expect(admin.getByRole('heading', { name: 'Enter your code' })).toBeVisible();
  await admin.getByLabel('6-digit code').fill(totp(key));
  await admin.getByRole('button', { name: 'Continue' }).click();
  // The team gives a template; the owner uses it and customers see it.
  await admin.getByLabel('Search restaurants').fill(email);
  await admin.getByRole('link', { name: 'Templates of Test Mess, 0 given' }).click();
  await admin.getByRole('checkbox', { name: 'Biryani shop' }).check();
  await admin.getByRole('button', { name: 'Save templates' }).click();
  await expect(admin.getByText('Test Mess can now use 1 template.')).toBeVisible();
  await page.goto('/dashboard/templates');
  await expect(page.locator('.tp-grid > li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Biryani shop' }).click();
  await page.getByRole('button', { name: 'Use this design' }).click();
  await expect(page.getByText('This is your menu’s design now.')).toBeVisible();
  await customer.goto(`/m/${business.slug}`);
  await expect(customer.locator('.pm')).toHaveAttribute('data-style', 'bold');

  await admin.goto('/admin');
  await admin.getByLabel('Search restaurants').fill(email);
  await admin.getByRole('button', { name: 'Pause Test Mess' }).click();
  await admin.getByRole('button', { name: 'Pause menu' }).click();
  await expect(admin.getByRole('button', { name: 'Switch on Test Mess' })).toBeVisible();
  await customer.goto(`/m/${business.slug}`);
  await expect(customer.getByRole('heading', { name: 'This menu is not available' })).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByText('Your menu is paused.')).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await expect(page.getByLabel('Search restaurants')).toHaveCount(0);
  expect([...blocked, ...adminBlocked]).toEqual([]);

  // A fault an owner runs into reaches the team.
  await page.route('**/rpc/get_analytics', (route) => route.fulfill({ status: 500, json: { code: 'XX000', message: 'Test fault' } }));
  await page.goto('/dashboard/analytics');
  await expect(page.getByText('Something went wrong. Please try again.')).toBeVisible();
  await admin.goto('/admin/problems');
  const fault = admin.getByRole('listitem').filter({ hasText: 'XX000: Test fault' });
  await expect(fault).toContainText('/dashboard/analytics');
  await fault.getByRole('button', { name: 'Mark as fixed' }).click();
  await expect(fault).toHaveCount(0);
  await Promise.all([visitor.close(), team.close()]);
});

test('an owner downloads a backup with the pictures in it', async ({ page }, info) => {
  const { email, business } = await seedOwner();
  const blocked = await enforceHeaders(page);
  await signIn(page, email);
  await page.goto('/dashboard/settings');
  await page.locator('input[type=file]').first().setInputFiles(picture());
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download backup' }).click()]);
  expect(file.suggestedFilename()).toMatch(new RegExp(`^${business.slug}-menu-backup-\\d{4}-\\d\\d-\\d\\d\\.zip$`));
  await expect(page.getByText(/^Backup saved with \d+ dishes\.$/)).toBeVisible();
  const path = info.outputPath('backup.zip');
  await file.saveAs(path);
  const bytes = readFileSync(path);
  for (const part of ['dishes.csv', 'Masala Dosa', 'backup.json', 'pictures/001-logo.']) expect(bytes.includes(part), part).toBe(true);
  expect(blocked).toEqual([]);
});

test('visitors are sent to sign in from every dashboard address, and signing out closes them again', async ({ page }) => {
  for (const path of ['/dashboard', '/dashboard/menu', '/dashboard/categories', '/dashboard/qr', '/dashboard/settings', '/dashboard/analytics', '/dashboard/combos', '/onboarding', '/admin']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Sign in' }), path).toBeVisible();
  }
  const { email } = await seedOwner();
  await signIn(page, email);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.goto('/dashboard/menu');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('sold-out dishes are shown but cannot be added; search and veg only work in both languages', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const { business } = await seedOwner({ defaultLanguage: 'ta' }, [
    { nameEn: 'Masala Dosa', nameTa: 'மசாலா தோசை' }, { nameEn: 'Chicken Biryani', nameTa: 'சிக்கன் பிரியாணி', foodType: 'non_veg' }, { nameEn: 'Vadai', nameTa: 'வடை', available: false },
  ]);
  await openList(page, `/m/${business.slug}`);
  const dish = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(dish('வடை')).toBeVisible();
  await expect(page.getByText('தீர்ந்துவிட்டது')).toBeVisible();
  await expect(page.getByRole('button', { name: 'வடை சேர்' })).toHaveCount(0);
  await expectNoSidewaysScroll(page);
  await page.getByRole('button', { name: 'சைவம்' }).click();
  await expect(dish('சிக்கன் பிரியாணி')).toHaveCount(0);
  await page.getByRole('button', { name: 'சைவம்' }).click();
  await page.getByRole('button', { name: 'உணவைத் தேடுங்கள்' }).click();
  for (const words of ['பிரியாணி', 'biryani']) {
    await page.getByRole('searchbox').fill(words);
    await expect(dish('மசாலா தோசை')).toHaveCount(0);
    await expect(dish('சிக்கன் பிரியாணி')).toBeVisible();
  }
});

test('an empty menu, an unknown address and an unknown table are explained', async ({ page }) => {
  const { business } = await seedOwner({}, []);
  await page.goto(`/m/${business.slug}?table=%3Cscript%3E`);
  await expect(page.getByText('The menu is on its way')).toBeVisible();
  await expect(page.getByText(/^Table/)).toHaveCount(0);
  await page.goto('/m/no-such-restaurant');
  await expect(page.getByRole('heading', { name: 'This menu is not available' })).toBeVisible();
  await page.goto('/no/such/page');
  await expect(page.getByRole('heading').first()).toBeVisible();
});

test('a new owner sees no invented figures', async ({ page }) => {
  const { email } = await seedOwner();
  await signIn(page, email);
  await page.goto('/dashboard/analytics');
  await expect(page.getByText('No activity in this period')).toBeVisible();
  await expect(page.getByText(/demo|sample/i)).toHaveCount(0);
});

test('a failed upload or save keeps the form, and saving again works', async ({ page }) => {
  const { email } = await seedOwner();
  await signIn(page, email);
  await page.goto('/dashboard/menu?add=1');
  const form = page.getByRole('dialog', { name: 'Add a dish' });
  await form.getByLabel('Name in English').fill('Ghee Roast');
  await form.getByLabel('Price').fill('-5');
  await form.getByRole('button', { name: 'Add dish' }).click();
  await expect(form.getByLabel('Price')).toHaveAttribute('aria-invalid', 'true');
  await form.getByLabel('Price').fill('140');
  await form.getByLabel('Photo').setInputFiles({ name: 'menu.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') });
  await expect(form.getByText('Choose a JPG, PNG or WebP picture.')).toBeVisible();
  await form.getByLabel('Photo').setInputFiles(picture());

  const save = form.getByRole('button', { name: 'Add dish' });
  await page.route('**/storage/v1/**', (route) => route.fulfill({ status: 500, json: { message: 'internal storage detail' } }));
  await save.click();
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(form.getByText('internal storage detail')).toHaveCount(0);
  await page.unroute('**/storage/v1/**');

  await page.route('**/rest/v1/menu_items*', (route) => (route.request().method() === 'POST' ? route.abort() : route.fallback()));
  await save.click();
  await expect(form.getByRole('alert')).toContainText(/connection/i);
  await expect(form.getByLabel('Name in English')).toHaveValue('Ghee Roast');
  await page.unroute('**/rest/v1/menu_items*');

  await save.click();
  await expect(form).toBeHidden();
  await expect(page.getByText('Ghee Roast', { exact: true })).toHaveCount(1);
});

test('when the database cannot be reached, the menu and sign-in say so and recover', async ({ page }) => {
  const { business, email } = await seedOwner();
  await page.route(`${DATABASE_URL}/**`, (route) => route.abort());
  await page.goto(`/m/${business.slug}`);
  await expect(page.getByRole('heading', { name: 'The menu did not load' })).toBeVisible();
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText(/connection/i);
  await page.unroute(`${DATABASE_URL}/**`);
  await page.goto(`/m/${business.slug}`);
  await expect(page.getByRole('heading', { name: 'Test Mess' })).toBeVisible();
});

test('stickers scan in every design, show the logo, and print in real sizes', async ({ page, baseURL }) => {
  const blocked = await enforceHeaders(page);
  const { api, email, business: { id, slug } } = await seedOwner();
  await api.tables.create(id, ['T01', 'T02']);
  await signIn(page, email);
  await page.goto('/dashboard/settings');
  await page.getByLabel('Logo').setInputFiles(picture(300, 300));
  await page.locator('.save-bar button[type=submit]').click();
  await expect(page.getByText('Settings saved.')).toBeVisible();
  await page.goto('/dashboard/qr');
  await page.getByRole('button', { name: 'T01', exact: true }).click();
  const text = `${baseURL}/m/${slug}?table=T01`;
  for (const design of ['Royal', 'Ivory', 'Plain, saves ink']) {
    await page.getByRole('radio', { name: design }).click();
    expect(await scanFile(page, 'Picture (PNG)'), design).toEqual({ name: `${slug}-t01-small.png`, text: text });
  }
  for (const [shape, file] of [['Round', 'round-small'], ['Table tent', 'tent']] as const) {
    await page.getByRole('radio', { name: shape }).click();
    expect(await scanFile(page, 'Picture (PNG)'), shape).toEqual({ name: `${slug}-t01-${file}.png`, text: text });
  }
  await page.getByRole('radio', { name: 'Upright' }).click();
  await page.getByRole('radio', { name: 'Royal' }).click();
  const sticker = PNG.sync.read((await saveFile(page, 'Picture (PNG)')).bytes);
  // Just inside the round badge. Without a logo it is the dark #24060d.
  const at = (Math.round(sticker.height * 0.075) * sticker.width + Math.round(sticker.width * 0.5)) * 4;
  expect([...sticker.data.subarray(at, at + 3)]).not.toEqual([36, 6, 13]);
  await page.getByRole('button', { name: 'Stickers for all tables' }).click();
  await expect(page.getByText('2 stickers, one for each table, on 1 A4 page.')).toBeVisible();
  const sheet = await saveFile(page, 'Download A4 sheet (PDF)');
  expect(sheet.name).toBe(`${slug}-all-tables-small.pdf`);
  expect(sheet.bytes.toString('latin1')).toMatch(/^%PDF-1\.4[^]*\/Count 1 [^]*\/MediaBox \[0 0 595\.276 841\.89\]/);
  const shop = await saveFile(page, 'For a print shop (PDF)');
  expect(shop.name).toBe(`${slug}-all-tables-small-print-shop.pdf`);
  expect(shop.bytes.toString('latin1')).toMatch(/\/Count 2 [^]*\/MediaBox \[0 0 187\.087 257\.953\]/);
  expect(blocked).toEqual([]);
});

test('a taken web address is refused, and codes printed with an old one keep working', async ({ page }) => {
  const [other, mine] = await Promise.all([seedOwner(), seedOwner()]);
  await signIn(page, mine.email);
  await page.goto('/dashboard/settings');
  await page.getByLabel('Menu web address').fill(other.business.slug);
  await expect(page.getByText('This address is already taken. Try another one.')).toBeVisible();
  const wanted = unique('new-name');
  await page.getByLabel('Menu web address').fill(wanted);
  await expect(page.getByText('This address is free to use.')).toBeVisible();
  await page.locator('.save-bar button[type=submit]').click();
  const question = page.getByRole('dialog');
  await expect(question).toContainText(/already printed keep working/);
  await question.getByRole('button', { name: 'Cancel' }).click();
  expect((await mine.api.business.getMine())?.slug).toBe(mine.business.slug);

  await mine.api.tables.create(mine.business.id, ['T01']);
  await page.locator('.save-bar button[type=submit]').click();
  await question.getByRole('button', { name: 'Change address' }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();
  expect((await mine.api.business.getMine())?.slug).toBe(wanted);
  // The code on the table still holds the old address.
  await page.goto(`/m/${mine.business.slug}?table=T01`);
  await expect(page.getByRole('heading', { name: 'Test Mess' })).toBeVisible();
  await expect(page.getByText('Table T01')).toBeVisible();
});

test('unsaved settings survive the Back button', async ({ page }) => {
  const { email } = await seedOwner();
  await signIn(page, email);
  await page.getByRole('link', { name: 'Settings' }).first().click();
  await page.getByLabel('Address', { exact: true }).fill('5 New Street, Chennai');
  await page.goBack();
  const question = page.getByRole('dialog', { name: 'Leave without saving?' });
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/settings$/);
  await expect(page.getByLabel('Address', { exact: true })).toHaveValue('5 New Street, Chennai');
  await page.goBack();
  await question.getByRole('button', { name: 'Leave page' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
});

test('a customer whose connection drops while the app loads gets a way to try again', async ({ page }) => {
  const { business } = await seedOwner();
  const loaded: string[] = [];
  page.on('request', (request) => loaded.push(request.url()));
  await page.route('**/assets/supabaseApi-*.js', (route) => route.abort());
  await page.goto(`/m/${business.slug}`);
  await expect(page.getByRole('heading', { name: 'This page did not load' })).toBeVisible();
  await page.unroute('**/assets/supabaseApi-*.js');
  await page.getByRole('button', { name: /Try again/ }).click();
  await expect(page.getByRole('heading', { name: 'Test Mess' })).toBeVisible();
  // The demo is a separate file that a live site never asks for.
  expect(loaded.filter((url) => /demoApi/.test(url))).toEqual([]);
});

test('long words wrap, and a sideways swipe stays inside the book', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const word = 'நாட்டுக்கோழிமிளகுவறுவல்';
  const { business, email } = await seedOwner({}, [{ nameEn: 'x'.repeat(71), nameTa: word, price: 1250 }]);
  await openList(page, `/m/${business.slug}`);
  await expectNoSidewaysScroll(page);
  await page.getByRole('button', { name: 'தமிழ்' }).click();
  const name = await page.getByRole('button', { name: word, exact: true }).evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getBoundingClientRect().right;
  });
  expect(name).toBeLessThanOrEqual((await page.locator('.pm-dish-side').first().boundingBox())?.x ?? 0);
  await page.getByRole('button', { name: 'புத்தகம்' }).click();
  expect(await page.locator('.pm-page-body').first().evaluate((body) => getComputedStyle(body).touchAction)).toBe('pan-y pinch-zoom');
  await signIn(page, email);
  for (const path of ['/dashboard/menu', '/dashboard/categories']) {
    await page.goto(path);
    await expect(page.locator('.row-list').first()).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});

test('the keyboard focus stays put, and a damaged picture is refused at once', async ({ page }) => {
  const { email, api } = await seedOwner({ status: 'draft' });
  await signIn(page, email);
  await page.goto('/dashboard/menu');
  const available = page.getByRole('switch', { name: 'Masala Dosa is available' });
  await available.focus();
  await page.keyboard.press('Space');
  await expect(page.getByText('Masala Dosa is marked sold out.')).toBeVisible();
  await expect(available).toBeFocused();

  await page.getByRole('button', { name: 'Edit Masala Dosa' }).click();
  const photo = page.locator('.image-frame img');
  await page.getByLabel('Photo').setInputFiles(picture());
  await expect(photo).toBeVisible();
  await page.getByLabel('Photo').setInputFiles({ name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') });
  await expect(page.getByText('This file could not be read as a picture. Try another one.')).toBeVisible();
  // The good picture chosen before is still there.
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  page.once('dialog', (dialog) => void dialog.accept());
  await page.goto('/dashboard/categories');
  await page.getByRole('button', { name: /^Starters/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^Biryani/ })).toBeFocused();

  await page.goto('/dashboard/settings');
  await page.getByRole('button', { name: 'Publish menu' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Unpublish menu' })).toBeFocused();
  expect((await api.business.getMine())?.status).toBe('published');
});

test('discarding an edit returns to the same dish, not to the top of the list', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const { email } = await seedOwner({}, Array.from({ length: 20 }, (_, index) => ({ nameEn: `Dish ${index + 1}` })));
  await signIn(page, email);
  await page.goto('/dashboard/menu');
  const edit = page.getByRole('button', { name: 'Edit Dish 20' });
  await edit.click();
  await page.getByLabel('Name in English').fill('Changed');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(edit).toBeFocused();
  await expect(edit).toBeInViewport();
  await edit.click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete dish' }).click();
  await expect(page.getByRole('button', { name: 'Edit Dish 19' })).toBeInViewport();
});

test('an owner sees the menu at a phone’s size, and that visit is not counted', async ({ page }) => {
  await enforceHeaders(page);
  const { business, email } = await seedOwner();
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page, email);
  const counted: string[] = [];
  page.on('request', (request) => { if (request.url().includes('track_event')) counted.push(request.url()); });
  await page.getByRole('link', { name: 'View menu' }).click();
  const menu = page.frameLocator('iframe[title="Menu preview"]');
  await menu.getByRole('button', { name: 'Open the menu' }).click();
  await expect(menu.getByRole('button', { name: 'Add Masala Dosa' })).toBeVisible();
  expect(await menu.locator('html').evaluate(() => [window.innerWidth, document.documentElement.clientWidth])).toEqual([390, 390]);
  await page.getByRole('button', { name: 'Small phone' }).click();
  await expect.poll(() => menu.locator('html').evaluate(() => window.innerWidth)).toBe(360);
  // Scaling leaves fractions of a pixel, so not quite 1.
  for (const edge of [page.locator('iframe'), page.getByRole('link', { name: 'Open full page' })]) await expect(edge).toBeInViewport({ ratio: 0.99 });
  expect(counted).toEqual([]);
  // Escape closes the preview from inside the menu, and nothing of it stays in the dashboard's tab.
  await menu.getByRole('button', { name: 'Add Masala Dosa' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('menuza.menu')))).toEqual([]);

  // The same address opened by a customer is counted.
  const seen = page.waitForRequest(/track_event/);
  await page.goto(`/m/${business.slug}`);
  await seen;
});

test('a restaurant adds catering, and a family shares a leaf and sends it', async ({ page, browser, baseURL }) => {
  const blocked = await enforceHeaders(page);
  const { api, business, email, items } = await seedOwner();
  await signIn(page, email);
  await page.goto('/dashboard/catering');
  await page.getByRole('radio', { name: 'Catering beside our normal menu' }).click();
  await expect(page.getByText('Catering is switched on, beside your menu.')).toBeVisible();
  await expect(page.getByText(/No dish has a price per person yet/)).toBeVisible();
  await page.getByLabel('Smallest number of members').fill('100');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.getByLabel('Masala Dosa: price per person in rupees').fill('45.50');
  await page.getByLabel('Filter Coffee: price per person in rupees').fill('15');
  await page.getByRole('button', { name: 'Save prices' }).click();
  await expect(page.getByText('Catering prices saved.')).toBeVisible();
  // A dish made only for functions.
  await page.getByRole('button', { name: 'Add a catering dish' }).click();
  await page.getByLabel('Name in English').fill('Wedding Payasam');
  await page.getByLabel('Price per person', { exact: true }).fill('30');
  await page.getByRole('button', { name: 'Add dish' }).click();
  await expect(page.getByText('Wedding Payasam added to your catering menu.')).toBeVisible();
  await page.getByRole('button', { name: 'Add a package' }).click();
  await page.getByLabel('Name in English').fill('Gold');
  await page.getByRole('checkbox', { name: 'Masala Dosa' }).check();
  await page.getByRole('checkbox', { name: 'Wedding Payasam' }).check();
  await page.getByLabel('Price per person', { exact: true }).fill('70');
  await page.getByRole('dialog').getByRole('button', { name: 'Add package' }).click();
  await expect(page.getByText('Gold added.')).toBeVisible();

  const family = await browser.newContext({ baseURL, viewport: PHONE, permissions: ['clipboard-read', 'clipboard-write'] });
  const customer = await family.newPage();
  await blockWhatsApp(customer);
  // The computer's own share window would open over the test.
  await customer.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await customer.goto(`/m/${business.slug}`);
  await customer.getByRole('button', { name: 'List' }).click();
  await expect(customer.getByText('Masala Dosa').first()).toBeVisible();
  await expect(customer.getByText('Wedding Payasam')).toHaveCount(0);
  await customer.getByRole('link', { name: 'Catering for functions' }).click();
  await customer.getByLabel('Number of members').fill('99');
  await customer.getByRole('button', { name: 'Choose dishes' }).click();
  await expect(customer.getByText('The smallest function we take is 100 members.')).toBeVisible();
  await customer.getByLabel('Number of members').fill('150');
  await customer.getByRole('button', { name: 'Choose dishes' }).click();
  await expect(customer.getByRole('button', { name: /^Veg ?Wedding Payasam/ })).toContainText('₹30');
  await customer.getByRole('button', { name: 'Choose this package: Gold' }).click();
  await expect(customer.locator('.ct-bar')).toContainText('₹10,500');
  await customer.getByRole('button', { name: 'Chosen: Gold' }).click();
  await customer.getByRole('button', { name: /^Veg ?Masala Dosa/ }).click();
  await customer.getByRole('button', { name: /^Veg ?Filter Coffee/ }).click();
  await customer.locator('.ct-bar').getByRole('button', { name: 'Quotation' }).click();
  await expect(customer.getByRole('row', { name: /Approximate total/ })).toContainText('₹9,075');
  await customer.getByLabel('Note for Test Mess (optional)').fill('Secret hall');
  await customer.getByRole('button', { name: 'Share with family' }).click();
  await expect(customer.getByText('Link copied. Paste it to your family.')).toBeVisible();
  const link = /http\S+/.exec(await customer.evaluate(() => navigator.clipboard.readText()))?.[0] ?? '';
  expect(link).toContain(`/m/${business.slug}/catering#members=150&dishes=`);
  expect(link).not.toContain('Secret');

  // Someone else opens it on another phone, after a price went up.
  await api.menu.updateItem(items[1]?.id ?? '', { guestPrice: 20 });
  const other = await (await browser.newContext({ baseURL, viewport: PHONE })).newPage();
  await other.goto(link);
  await expect(other.getByRole('row', { name: /Approximate total/ })).toContainText('₹9,825');
  await expectNoSidewaysScroll(other);
  // The first phone hears about it before anything can be sent.
  await customer.reload();
  await expect(customer.getByText('Filter Coffee is now ₹20 per person. It was ₹15.')).toBeVisible();
  await expect(customer.getByRole('link', { name: 'Send on WhatsApp' })).not.toHaveAttribute('href');
  await customer.getByRole('button', { name: 'OK, update my leaf' }).click();
  const { text } = await whatsAppRequest(customer.getByRole('link', { name: 'Send on WhatsApp' }));
  expect(text).toContain('Approximate total: ₹9,825');
  expect(text).toContain('Note: Secret hall');
  expect(blocked).toEqual([]);
});

/** A new member of the team, signed in with a code from the phone. */
async function signInAsTeam(page: Page) {
  const email = `admin-${unique('team')}@example.com`;
  await page.goto('/signup');
  await page.getByLabel('Your name').fill('Team');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('button', { name: 'Create account' })).toBeHidden();
  await page.goto('/admin');
  await page.getByRole('button', { name: 'I have the app' }).click();
  await page.getByLabel('6-digit code').fill(totp(((await page.locator('.second-step-key').textContent()) ?? '').replaceAll(' ', '')));
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Search restaurants')).toBeVisible();
}

test('a restaurant is in the public list only while it is published, not paused and switched on', async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  const name = `Listed ${unique('mess')}`;
  const { email, business } = await seedOwner({ name, status: 'draft' });
  const visitor = await browser.newContext({ baseURL });
  const guest = await visitor.newPage();
  const blocked = await enforceHeaders(guest);
  const seen = async (count: number) => {
    // Nothing is listed when every other test has only drafts, and then there is no search box either.
    await guest.goto(`/explore?q=${encodeURIComponent(name)}`);
    await expect(guest.getByText(/^(1 restaurant|0 restaurants|No restaurants here yet)$/).first()).toBeVisible();
    await expect(guest.getByRole('heading', { level: 2, name })).toHaveCount(count);
  };
  await seen(0);
  await signIn(page, email);
  await page.goto('/dashboard/settings');
  await expect(page.getByRole('switch', { name: 'Show my restaurant' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Publish menu' }).click();
  await expect(page.getByText('Your menu is published.')).toBeVisible();
  // Publishing alone does not list it: that is the owner's own choice.
  await seen(0);
  await page.getByRole('switch', { name: 'Show my restaurant' }).click();
  await expect(page.getByText('Your restaurant is in the public list.')).toBeVisible();
  await seen(1);
  await guest.getByRole('link', { name: `View menu of ${name}` }).click();
  await expect(guest).toHaveURL(new RegExp(`/m/${business.slug}$`));

  await page.getByRole('switch', { name: 'Show my restaurant' }).click();
  await expect(page.getByText('Your restaurant is not in the public list any more.')).toBeVisible();
  await seen(0);
  // The switch is about the list only: printed codes still work.
  await guest.goto(`/m/${business.slug}`);
  await expect(guest.getByRole('button', { name: 'Open the menu' })).toBeVisible();
  await page.getByRole('switch', { name: 'Show my restaurant' }).click();
  await expect(page.getByText('Your restaurant is in the public list.')).toBeVisible();
  await seen(1);

  const team = await browser.newContext({ baseURL });
  const admin = await team.newPage();
  await signInAsTeam(admin);
  await admin.getByLabel('Search restaurants').fill(email);
  await admin.getByRole('button', { name: `Pause ${name}` }).click();
  await admin.getByRole('button', { name: 'Pause menu' }).click();
  await expect(admin.getByRole('button', { name: `Switch on ${name}` })).toBeVisible();
  await seen(0);
  expect(blocked).toEqual([]);
  await Promise.all([visitor.close(), team.close()]);
});

test('the public list says so when the database cannot be reached, and recovers', async ({ page }) => {
  await seedOwner({ name: 'Always Listed', listed: true });
  await page.route('**/rpc/get_public_directory', (route) => route.abort());
  await page.goto('/explore');
  await expect(page.getByRole('heading', { name: 'The list did not load' })).toBeVisible();
  await page.unroute('**/rpc/get_public_directory');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Always Listed' }).first()).toBeVisible();
});

test('an owner’s ticket reaches the team, is answered, and stays closed to other owners', async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  const [arun, meena] = await Promise.all([seedOwner({ name: 'Arun Mess' }), seedOwner({ name: 'Meena Cafe' })]);
  const subject = `Sticker ${unique('fault')}`;
  const blocked = await enforceHeaders(page);
  await signIn(page, arun.email);
  await page.getByRole('link', { name: 'Support' }).click();
  await expect(page.getByText('No tickets yet')).toBeVisible();
  await page.getByRole('button', { name: 'Raise a ticket' }).click();
  await page.getByLabel('Subject').fill(subject);
  await page.getByLabel('What is it about?').selectOption('QR stickers');
  await page.getByLabel('Message').fill('மேஜை 4: the sticker opens nothing.');
  // The connection fails once; the form keeps its words.
  await page.route('**/rest/v1/support_tickets*', (route) => route.abort(), { times: 1 });
  await page.getByRole('button', { name: 'Send ticket' }).click();
  await expect(page.getByText(/Could not reach SeptaMenu/)).toBeVisible();
  await page.getByRole('button', { name: 'Send ticket' }).click();
  await expect(page.getByText('Your ticket is sent.')).toBeVisible();
  const [ticket] = await arun.api.support.list(arun.business.id);
  expect(ticket).toMatchObject({ subject, category: 'qr', status: 'open' });

  // Straight to the database with each owner's own session, past every screen.
  const tryAll = (id: string) => page.evaluate(async ({ url, key, id }) => {
    const stored = Object.keys(localStorage).find((name) => name.includes('auth-token'));
    const { access_token } = JSON.parse(localStorage.getItem(stored ?? '') ?? '{}') as { access_token: string };
    const call = async (path: string, method: string, body?: object) => {
      const response = await fetch(`${url}/rest/v1/${path}`, { method, headers: { apikey: key, authorization: `Bearer ${access_token}`, 'content-type': 'application/json', prefer: 'return=representation' }, ...(body && { body: JSON.stringify(body) }) });
      return { ok: response.ok, body: (await response.json()) as unknown };
    };
    return {
      read: await call(`support_tickets?id=eq.${id}&select=*`, 'GET'),
      resolve: await call(`support_tickets?id=eq.${id}`, 'PATCH', { status: 'resolved' }),
      answer: await call('rpc/admin_update_ticket', 'POST', { p_ticket_id: id, p_status: 'resolved' }),
    };
  }, { url: DATABASE_URL, key: TEST_ANON_KEY, id });
  const own = await tryAll(ticket?.id ?? '');
  expect([(own.read.body as unknown[]).length, own.resolve.ok, own.answer.ok]).toEqual([1, false, false]);

  const team = await browser.newContext({ baseURL });
  const admin = await team.newPage();
  await signInAsTeam(admin);
  await admin.getByRole('link', { name: /^Tickets/ }).click();
  await admin.getByRole('button', { name: `Open ticket: ${subject}` }).click();
  await expect(admin.getByRole('dialog').getByRole('link', { name: arun.email })).toBeVisible();
  await admin.getByLabel('Status').selectOption('Resolved');
  await admin.getByLabel(/Reply to the owner/).fill('We sent you a new file.');
  await admin.getByRole('button', { name: 'Save' }).click();
  await expect(admin.getByText(/^Ticket saved/)).toBeVisible();
  await page.reload();
  await expect(page.getByText('We sent you a new file.')).toBeVisible();
  await expect(page.getByText('Status: Resolved')).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await signIn(page, meena.email);
  await page.goto('/dashboard/support');
  await expect(page.getByText('No tickets yet')).toBeVisible();
  const other = await tryAll(ticket?.id ?? '');
  expect([other.read.body, other.resolve.ok, other.answer.ok]).toEqual([[], false, false]);
  expect(blocked).toEqual([]);
  await team.close();
});
