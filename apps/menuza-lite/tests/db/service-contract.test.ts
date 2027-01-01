// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { MenuzaApi } from '../../src/services/api';
import { createDemoApi } from '../../src/services/demo/demoApi';
import { watchProblems } from '../../src/services/problems';
import { createSupabaseApi } from '../../src/services/supabase/supabaseApi';
import { DEMO_ADMIN_EMAIL } from '../../src/services/demo/demoData';
import type { BusinessInput, MenuItemInput } from '../../src/types';
import { NO_CATERING } from '../../src/utils/catering';
import { everyDay } from '../../src/utils/hours';
import { totp } from '../support/totp';
import { TEST_ANON_KEY } from '../support/anonKey';
import { startSupabaseEmulator } from '../support/supabaseEmulator';

const business = (slug: string, patch: Partial<BusinessInput> = {}): BusinessInput => ({
  slug, name: 'Test Mess', description: '', descriptionTa: '', address: '1 Main Road, Chennai', phone: '+91 98400 12345',
  whatsapp: '919840012345', openingHours: everyDay({ open: '09:00', close: '22:00' }), logoPath: null, coverPath: null,
  defaultLanguage: 'en', theme: 'burgundy', brandColor: null, template: null, googleReviewUrl: '', status: 'draft', ...NO_CATERING, ...patch,
});
const dish = (categoryId: string, patch: Partial<MenuItemInput> = {}): MenuItemInput => ({
  categoryId, nameEn: 'Dosa', nameTa: 'தோசை', descriptionEn: '', descriptionTa: '', price: 90.5, guestPrice: null, onMenu: true, foodType: 'veg', available: true,
  imagePath: null, ingredients: '', allergens: '', servingG: null, calories: null, proteinG: null, carbsG: null, fatG: null, fibreG: null, sodiumMg: null, ...patch,
});

let emulator: Awaited<ReturnType<typeof startSupabaseEmulator>>;
let confirming: typeof emulator;
beforeAll(async () => {
  [emulator, confirming] = await Promise.all([startSupabaseEmulator(), startSupabaseEmulator(0, { confirmEmail: true })]);
  // Sign-up builds a return address from the page's own. Set late: the database start-up looks for a window.
  vi.stubGlobal('window', { location: { origin: 'http://localhost' } });
}, 60_000);
afterAll(() => Promise.all([emulator.close(), confirming.close()]));

function demoClients(): () => MenuzaApi {
  const shared = new Map<string, string>();
  return () => {
    // Same data, separate session: like two people on two devices.
    const own = new Map<string, string>();
    const pick = (key: string) => (key.endsWith('.session') ? own : shared);
    return createDemoApi({
      getItem: (key) => pick(key).get(key) ?? null,
      setItem: (key, value) => void pick(key).set(key, value),
      removeItem: (key) => void pick(key).delete(key),
    });
  };
}

/** Both services must behave the same, so what is shown in a demo is what a restaurant gets. */
describe.each([
  ['demo', demoClients, async (admin: MenuzaApi) => admin.auth.signIn({ email: DEMO_ADMIN_EMAIL, password: '' })],
  ['live', () => () => createSupabaseApi(emulator.url, TEST_ANON_KEY), async (admin: MenuzaApi) => {
    await admin.auth.signUp({ email: 'team@example.com', password: 'long-enough', fullName: 'Team' });
    await emulator.db.query(`insert into platform_admins (user_id) select id from auth.users where email = 'team@example.com'`);
    expect(await admin.admin.secondStep()).toBe('setup');
    await admin.admin.startSecondStep(); // left unfinished
    const { id, key } = await admin.admin.startSecondStep();
    await admin.admin.confirmSecondStep(totp(key), id);
  }],
])('%s service', (_name, connect, enterAsAdmin) => {
  it('takes two restaurants from sign-up to customer orders, and keeps them apart', async () => {
    const client = connect();
    const [arun, meena, customer] = [client(), client(), client()];

    // Accounts
    expect(await arun.auth.getUser()).toBeNull();
    await expect(arun.auth.signIn({ email: 'nobody@example.com', password: 'wrong-password' })).rejects.toMatchObject({ code: 'auth' });
    await arun.auth.signUp({ email: 'a@example.com', password: 'long-enough', fullName: 'Arun' });
    await meena.auth.signUp({ email: 'm@example.com', password: 'long-enough', fullName: 'Meena' });
    await expect(customer.auth.signUp({ email: 'a@example.com', password: 'long-enough', fullName: 'X' })).rejects.toMatchObject({ code: 'conflict' });
    expect(await arun.auth.getUser()).toMatchObject({ email: 'a@example.com', fullName: 'Arun' });

    // Restaurants
    expect(await arun.business.getMine()).toBeNull();
    const mess = await arun.business.create(business('arun-test'));
    expect(mess).toMatchObject({ slug: 'arun-test', status: 'draft', openingHours: business('x').openingHours });
    await expect(arun.business.create(business('arun-two'))).rejects.toMatchObject({ code: 'conflict' });
    expect([await meena.business.isSlugAvailable('arun-test'), await arun.business.isSlugAvailable('arun-test'), await meena.business.isSlugAvailable('meena-test')]).toEqual([false, true, true]);
    await expect(meena.business.create(business('arun-test'))).rejects.toMatchObject({ code: 'conflict', message: expect.stringMatching(/web address/) });
    const cafe = await meena.business.create(business('meena-test'));

    // Menu
    const tiffin = await arun.menu.createCategory(mess.id, { nameEn: 'Tiffin', nameTa: 'டிபன்', enabled: true });
    const drinks = await arun.menu.createCategory(mess.id, { nameEn: 'Drinks', nameTa: '', enabled: true });
    expect([tiffin.position, drinks.position]).toEqual([0, 1]);
    const dosa = await arun.menu.createItem(mess.id, dish(tiffin.id));
    const coffee = await arun.menu.createItem(mess.id, dish(drinks.id, { nameEn: 'Coffee', price: 30, calories: 110 }));
    expect(dosa).toMatchObject({ price: 90.5, calories: null, nameTa: 'தோசை' });
    expect(await arun.menu.updateItem(dosa.id, { price: 95, available: false })).toMatchObject({ price: 95, available: false, nameEn: 'Dosa' });
    // Trying again after a lost answer must not add it twice.
    const id = crypto.randomUUID();
    await arun.menu.createItem(mess.id, dish(drinks.id, { nameEn: 'Tea' }), id);
    expect(await arun.menu.createItem(mess.id, dish(drinks.id, { nameEn: 'Tea', price: 20 }), id)).toMatchObject({ id, price: 20 });
    expect(await arun.menu.listItems(mess.id)).toHaveLength(3);
    await arun.menu.deleteItem(id);
    expect(await arun.menu.updateCategory(drinks.id, { nameEn: 'Beverages' })).toMatchObject({ nameEn: 'Beverages', enabled: true });
    await arun.menu.reorderCategories([drinks.id, tiffin.id]);
    await arun.menu.reorderItems([coffee.id, dosa.id]);
    expect((await arun.menu.listCategories(mess.id)).map((row) => row.nameEn)).toEqual(['Beverages', 'Tiffin']);
    expect((await arun.menu.listItems(mess.id)).map((row) => row.nameEn)).toEqual(['Coffee', 'Dosa']);

    // Publishing
    expect(await customer.publicMenu.get('arun-test')).toBeNull();
    expect((await arun.publicMenu.get('arun-test'))?.business.status).toBe('draft');
    await arun.business.update(mess.id, { status: 'published' });
    const menu = await customer.publicMenu.get('arun-test');
    expect(menu?.items.map((row) => [row.nameEn, row.price, row.available])).toEqual([['Coffee', 30, true], ['Dosa', 95, false]]);
    expect(menu?.business).not.toHaveProperty('ownerId');
    expect(await customer.publicMenu.get('no-such-place')).toBeNull();
    await arun.menu.updateCategory(tiffin.id, { enabled: false });
    expect((await customer.publicMenu.get('arun-test'))?.items.map((row) => row.nameEn)).toEqual(['Coffee']);
    await arun.menu.updateCategory(tiffin.id, { enabled: true });

    // Catering
    await arun.menu.updateItem(coffee.id, { guestPrice: 12.5 });
    const offered = async () => (await customer.publicMenu.get('arun-test'))?.items.map((row) => row.guestPrice);
    expect(await offered()).toEqual([null, null]);
    expect(await arun.business.update(mess.id, { catering: 'also', cateringMinGuests: 100, cateringNoticeDays: 0 })).toMatchObject({ catering: 'also', cateringMinGuests: 100, cateringNoticeDays: 0 });
    expect(await offered()).toEqual([12.5, null]);
    expect((await customer.publicMenu.get('arun-test'))?.business).toMatchObject({ catering: 'also', cateringMinGuests: 100, cateringNoticeDays: 0 });
    await expect(meena.menu.updateItem(coffee.id, { guestPrice: 1 })).rejects.toMatchObject({ code: 'not_found' });
    expect(await arun.menu.updateItem(coffee.id, { guestPrice: null })).toMatchObject({ guestPrice: null, price: 30 });
    await arun.business.update(mess.id, { catering: 'off' });

    // Look and review link
    const look = { brandColor: '#7a1f5c', googleReviewUrl: 'https://g.page/r/abc/review' };
    expect(await arun.business.update(mess.id, look)).toMatchObject(look);
    expect((await customer.publicMenu.get('arun-test'))?.business).toMatchObject(look);

    // Packages
    const gold = { nameEn: 'Gold', nameTa: 'கோல்ட்', aboutEn: 'For weddings', aboutTa: '', price: 350.5, itemIds: [dosa.id, coffee.id], enabled: true };
    const pack = await arun.menu.createPackage(mess.id, gold);
    expect(pack).toMatchObject(gold);
    expect(await arun.menu.createPackage(mess.id, { ...gold, price: 340 }, pack.id)).toMatchObject({ id: pack.id, price: 340 });
    expect(await arun.menu.listPackages(mess.id)).toHaveLength(1);
    await expect(meena.menu.updatePackage(pack.id, { price: 1 })).rejects.toMatchObject({ code: 'not_found' });
    await arun.business.update(mess.id, { catering: 'also' });
    for (const { id } of [dosa, coffee]) await arun.menu.updateItem(id, { guestPrice: 20 });
    const { enabled: _on, ...publicGold } = gold;
    expect((await customer.publicMenu.get('arun-test'))?.packages).toEqual([{ ...publicGold, id: pack.id, price: 340 }]);
    await arun.menu.updatePackage(pack.id, { enabled: false });
    expect((await customer.publicMenu.get('arun-test'))?.packages).toEqual([]);
    await arun.menu.deletePackage(pack.id);
    expect(await arun.menu.listPackages(mess.id)).toEqual([]);
    for (const { id } of [dosa, coffee]) await arun.menu.updateItem(id, { guestPrice: null });
    await arun.business.update(mess.id, { catering: 'off' });

    // Combos
    const lunch = { nameEn: 'Lunch', nameTa: 'மதிய உணவு', price: 110.5, itemIds: [dosa.id, coffee.id, coffee.id], enabled: true };
    const combo = await arun.menu.createCombo(mess.id, lunch);
    expect(combo).toMatchObject(lunch);
    expect(await arun.menu.createCombo(mess.id, { ...lunch, price: 100 }, combo.id)).toMatchObject({ id: combo.id, price: 100 });
    expect(await arun.menu.listCombos(mess.id)).toHaveLength(1);
    const { businessId: _b, enabled: _e, ...publicCombo } = { ...combo, price: 100 };
    const combos = async () => (await customer.publicMenu.get('arun-test'))?.combos;
    expect(await combos()).toEqual([publicCombo]);
    await arun.menu.updateCategory(tiffin.id, { enabled: false });
    expect(await combos()).toEqual([]);
    await arun.menu.updateCategory(tiffin.id, { enabled: true });
    await arun.menu.updateCombo(combo.id, { enabled: false });
    expect(await combos()).toEqual([]);
    await expect(meena.menu.updateCombo(combo.id, { price: 1 })).rejects.toMatchObject({ code: 'not_found' });
    await expect(meena.menu.createCombo(mess.id, lunch)).rejects.toMatchObject({ code: 'forbidden' });
    await arun.menu.deleteCombo(combo.id);
    expect(await arun.menu.listCombos(mess.id)).toEqual([]);

    // Isolation
    await expect(meena.business.update(mess.id, { name: 'Mine now' })).rejects.toThrow();
    await expect(meena.menu.updateItem(dosa.id, { price: 1 })).rejects.toMatchObject({ code: 'not_found' });
    await expect(meena.menu.createItem(cafe.id, dish(tiffin.id))).rejects.toThrow();
    await expect(meena.menu.createCategory(mess.id, { nameEn: 'X', nameTa: '', enabled: true })).rejects.toMatchObject({ code: 'forbidden' });
    await meena.menu.reorderItems([dosa.id, coffee.id]);
    await meena.menu.deleteItem(dosa.id).catch(() => undefined);
    expect((await arun.menu.listItems(mess.id)).map((row) => row.nameEn)).toEqual(['Coffee', 'Dosa']);

    // A new web address: printed codes keep working and the old address stays reserved
    await arun.business.update(mess.id, { slug: 'arun-renamed' });
    expect((await customer.publicMenu.get('arun-test'))?.business).toMatchObject({ id: mess.id, slug: 'arun-renamed' });
    expect([await meena.business.isSlugAvailable('arun-test'), await arun.business.isSlugAvailable('arun-test')]).toEqual([false, true]);
    await expect(meena.business.update(cafe.id, { slug: 'arun-test' })).rejects.toMatchObject({ code: 'conflict', message: expect.stringMatching(/web address/) });
    for (let n = 1; n <= 9; n++) await arun.business.update(mess.id, { slug: `arun-try-${n}` });
    await expect(arun.business.update(mess.id, { slug: 'arun-eleven' })).rejects.toMatchObject({ code: 'conflict', message: expect.stringMatching(/10 times/) });
    expect(await arun.business.update(mess.id, { slug: 'arun-test' })).toMatchObject({ slug: 'arun-test' });
    expect((await customer.publicMenu.get('arun-try-9'))?.business.id).toBe(mess.id);

    // Tables and activity
    await arun.tables.create(mess.id, ['T01', 'T02']);
    await expect(arun.tables.create(mess.id, ['T02'])).rejects.toMatchObject({ code: 'conflict' });
    const visit = { businessId: mess.id, language: 'ta', tableCode: 'T01' } as const;
    await customer.publicMenu.track({ ...visit, type: 'menu_open' });
    await customer.publicMenu.track({ ...visit, type: 'item_view', itemId: dosa.id });
    await customer.publicMenu.track({ ...visit, type: 'whatsapp_click', tableCode: 'T99' });
    await arun.publicMenu.track({ ...visit, type: 'menu_open' }); // own visit
    const week = await arun.analytics.summary(mess.id, 7);
    expect(week).toMatchObject({
      menuOpens: 1, itemViews: 1, whatsappClicks: 1, openedIn: { en: 0, ta: 1 }, switchedTo: { en: 0, ta: 0 },
      topItems: [{ itemId: dosa.id, nameEn: 'Dosa', views: 1 }], tables: [{ code: 'T01', opens: 1, whatsappClicks: 0 }],
    });
    expect(week.series).toHaveLength(7);
    expect(week.series.at(-1)?.opens).toBe(1);
    expect(await arun.analytics.summary(mess.id, null)).toMatchObject({ menuOpens: 1, series: [] });
    expect(await meena.analytics.summary(cafe.id, 30)).toMatchObject({ menuOpens: 0, topItems: [], tables: [] });

    // The SeptaMenu team
    await customer.auth.signUp({ email: 'new@example.com', password: 'long-enough', fullName: 'New' });
    await customer.auth.signOut();
    const admin = client();
    await enterAsAdmin(admin);
    expect([await admin.admin.isAdmin(), await arun.admin.isAdmin()]).toEqual([true, false]);
    await expect(arun.admin.overview()).rejects.toMatchObject({ code: 'forbidden' });
    await expect(arun.admin.setSuspended(cafe.id, true)).rejects.toMatchObject({ code: 'forbidden' });
    const all = await admin.admin.overview();
    expect(all.businesses.find((row) => row.id === mess.id)).toMatchObject({
      slug: 'arun-test', status: 'published', suspended: false, ownerName: 'Arun', ownerEmail: 'a@example.com', dishes: 2, menuOpens: 1, whatsappClicks: 1,
      tables: ['T01', 'T02'], theme: 'burgundy', logoPath: null, brandColor: look.brandColor,
    });
    expect(all.waiting[0]).toMatchObject({ name: 'New', email: 'new@example.com' });
    await admin.admin.setSuspended(mess.id, true);
    expect(await customer.publicMenu.get('arun-test')).toBeNull();
    expect([(await arun.business.getMine())?.suspended, (await arun.publicMenu.get('arun-test'))?.business.status]).toEqual([true, 'draft']);
    await admin.admin.setSuspended(mess.id, false);
    expect((await customer.publicMenu.get('arun-test'))?.business.status).toBe('published');

    // Menu templates: only the team gives them, and one taken away is no longer used
    await expect(arun.admin.setTemplates(mess.id, ['biryani'])).rejects.toMatchObject({ code: 'forbidden' });
    await expect(arun.business.update(mess.id, { template: 'biryani' })).rejects.toMatchObject({ code: 'validation' });
    await admin.admin.setTemplates(mess.id, ['biryani', 'cafe']);
    expect(await arun.business.getMine()).toMatchObject({ template: null, allowedTemplates: ['biryani', 'cafe'] });
    await expect(arun.business.update(mess.id, { template: 'pizza' })).rejects.toMatchObject({ code: 'validation' });
    expect(await arun.business.update(mess.id, { template: 'biryani' })).toMatchObject({ template: 'biryani' });
    const themed = (await customer.publicMenu.get('arun-test'))?.business;
    expect(themed).toMatchObject({ template: 'biryani' });
    expect(themed).not.toHaveProperty('allowedTemplates');
    await admin.admin.setTemplates(mess.id, ['cafe']);
    expect((await customer.publicMenu.get('arun-test'))?.business.template).toBeNull();
    expect((await admin.admin.overview()).businesses.find((row) => row.id === mess.id)).toMatchObject({ template: null, allowedTemplates: ['cafe'] });

    // Directory
    const listed = async () => (await customer.directory.list()).filter((row) => ['arun-test', 'meena-test'].includes(row.slug));
    expect(await arun.business.getMine()).toMatchObject({ status: 'published', listed: false });
    expect(await listed()).toEqual([]); // publishing alone lists nobody
    await arun.business.update(mess.id, { listed: true });
    const [entry, ...others] = await listed();
    expect(others).toEqual([]); // the other one is a draft
    expect(entry).toMatchObject({ slug: 'arun-test', name: 'Test Mess', address: '1 Main Road, Chennai', openingHours: business('x').openingHours, theme: 'burgundy', catering: 'off' });
    for (const secret of ['id', 'ownerId', 'phone', 'whatsapp', 'listed']) expect(entry).not.toHaveProperty(secret);
    expect(await arun.business.update(mess.id, { listed: false })).toMatchObject({ listed: false, status: 'published' });
    expect(await listed()).toEqual([]);
    const reopened = await customer.publicMenu.get('arun-test');
    expect(reopened?.business).toMatchObject({ slug: 'arun-test' });
    expect(reopened?.business).not.toHaveProperty('listed');
    await arun.business.update(mess.id, { listed: true });
    await admin.admin.setSuspended(mess.id, true);
    expect(await listed()).toEqual([]);
    await admin.admin.setSuspended(mess.id, false);
    expect(await listed()).toHaveLength(1);

    // Support tickets
    const question = { subject: 'Sticker does not scan', category: 'qr', priority: 'high', message: 'Table 4: அது திறக்கவில்லை.' } as const;
    const ticketId = crypto.randomUUID();
    const ticket = await arun.support.create(mess.id, question, ticketId);
    expect(ticket).toMatchObject({ ...question, id: ticketId, businessId: mess.id, status: 'open', adminReply: '', resolvedAt: null });
    expect(await arun.support.create(mess.id, question, ticketId)).toEqual(ticket);
    expect(await arun.support.list(mess.id)).toEqual([ticket]);
    await expect(meena.support.create(mess.id, question)).rejects.toMatchObject({ code: 'forbidden' });
    expect(await meena.support.list(mess.id).catch(() => [])).toEqual([]);
    for (let n = 2; n <= 5; n++) await arun.support.create(mess.id, question);
    await expect(arun.support.create(mess.id, question)).rejects.toMatchObject({ code: 'conflict', message: expect.stringMatching(/5 tickets/) });
    await expect(arun.admin.updateTicket(ticketId, { status: 'resolved' })).rejects.toMatchObject({ code: 'forbidden' });
    const queued = async () => (await admin.admin.overview()).tickets.find((row) => row.id === ticketId);
    expect(await queued()).toMatchObject({ ...question, status: 'open', businessId: mess.id, businessName: 'Test Mess', phone: '+91 98400 12345', ownerName: 'Arun', ownerEmail: 'a@example.com' });
    expect(await admin.admin.updateTicket(ticketId, { adminReply: 'Print it again.' })).toMatchObject({ status: 'open', adminReply: 'Print it again.', resolvedAt: null });
    expect(await admin.admin.updateTicket(ticketId, { status: 'resolved' })).toMatchObject({ status: 'resolved', adminReply: 'Print it again.', resolvedAt: expect.any(String) });
    expect((await arun.support.list(mess.id)).find((row) => row.id === ticketId)).toMatchObject({ status: 'resolved', adminReply: 'Print it again.' });
    await expect(admin.admin.updateTicket(crypto.randomUUID(), { status: 'closed' })).rejects.toMatchObject({ code: 'not_found' });
    expect(await arun.support.create(mess.id, question)).toMatchObject({ status: 'open' });

    // Problems
    expect(all.problems).toEqual([]);
    for (let n = 0; n < 2; n++) await customer.problems.report({ kind: 'crash', message: 'Oh no', page: '/m/arun-test' });
    const [problem] = (await admin.admin.overview()).problems;
    expect(problem).toMatchObject({ kind: 'crash', message: 'Oh no', page: '/m/arun-test', count: 2 });
    await expect(arun.admin.clearProblem(problem?.id ?? '')).rejects.toMatchObject({ code: 'forbidden' });
    await admin.admin.clearProblem(problem?.id ?? '');
    expect((await admin.admin.overview()).problems).toEqual([]);

    // Deleting
    await arun.menu.deleteCategory(tiffin.id, { moveTo: drinks.id });
    expect((await arun.menu.listItems(mess.id)).every((row) => row.categoryId === drinks.id)).toBe(true);
    await arun.menu.deleteItem(coffee.id);
    await expect(arun.menu.deleteCategory(drinks.id, { deleteCount: 0 })).rejects.toMatchObject({ code: 'conflict', message: expect.stringMatching(/just changed/) });
    await arun.menu.deleteCategory(drinks.id, { deleteCount: 1 });
    expect([await arun.menu.listItems(mess.id), await arun.menu.listCategories(mess.id)]).toEqual([[], []]);
    const [table] = await arun.tables.list(mess.id);
    await arun.tables.remove(table?.id ?? '');
    expect(await arun.tables.list(mess.id)).toHaveLength(1);

    // Signing out
    await arun.auth.signOut();
    expect([await arun.auth.getUser(), await arun.publicMenu.get('meena-test')]).toEqual([null, null]);
    await expect(arun.menu.createCategory(mess.id, { nameEn: 'X', nameTa: '', enabled: true })).rejects.toThrow();
  });
});

it('asks an administrator for a code from the phone on every sign-in', async () => {
  const connect = () => createSupabaseApi(emulator.url, TEST_ANON_KEY);
  const login = { email: 'second@example.com', password: 'long-enough' };
  const [first, later] = [connect(), connect()];
  await first.auth.signUp({ ...login, fullName: 'Team' });
  await emulator.db.query(`insert into platform_admins (user_id) select id from auth.users where email = $1`, [login.email]);
  const { id, key, uri } = await first.admin.startSecondStep();
  expect(uri).toContain(key);
  await expect(first.admin.overview()).rejects.toMatchObject({ code: 'forbidden' });
  await first.admin.confirmSecondStep(totp(key), id);
  expect(await first.admin.secondStep()).toBe('done');
  await expect(first.admin.overview()).resolves.toBeDefined();

  await later.auth.signIn(login);
  expect(await later.admin.secondStep()).toBe('code');
  await expect(later.admin.overview()).rejects.toMatchObject({ code: 'forbidden' });
  // Somebody with only the password cannot connect a phone of their own.
  await expect(later.admin.startSecondStep()).rejects.toMatchObject({ code: 'forbidden' });
  await expect(later.auth.updatePassword('another-long-one')).rejects.toMatchObject({ code: 'forbidden' });
  await expect(later.admin.confirmSecondStep(totp(key, 0))).rejects.toMatchObject({ code: 'auth', message: expect.stringMatching(/not right/) });
  await later.admin.confirmSecondStep(totp(key));
  await later.auth.updatePassword('another-long-one');
  await expect(connect().auth.signIn({ ...login, password: 'another-long-one' })).resolves.toBeUndefined();
  await expect(later.admin.overview()).resolves.toBeDefined();
});

it('explains ordinary sign-in trouble, and does not report it as a fault', async () => {
  const report = vi.fn(async () => undefined);
  vi.stubGlobal('window', Object.assign(new EventTarget(), { location: window.location }));
  const stop = watchProblems(report);
  const api = createSupabaseApi(emulator.url, TEST_ANON_KEY);
  await expect(api.auth.updatePassword('another-long-one')).rejects.toMatchObject({ code: 'auth', message: expect.stringMatching(/session has ended/) });
  const answer = vi.spyOn(globalThis, 'fetch');
  for (const [error_code, code] of [['email_address_invalid', 'validation'], ['session_not_found', 'auth'], ['refresh_token_not_found', 'auth']] as const) {
    answer.mockResolvedValueOnce(Response.json({ code: 400, error_code, msg: 'x' }, { status: 400 }));
    await expect(api.auth.signUp({ email: 'a@b', password: 'long-enough', fullName: 'A' })).rejects.toMatchObject({ code });
  }
  answer.mockRestore();
  expect(report).not.toHaveBeenCalled();
  stop();
});

it('answers a known and a new address alike when email confirmation is on', async () => {
  const { auth } = createSupabaseApi(confirming.url, TEST_ANON_KEY);
  const input = { email: 'a@example.com', password: 'long-enough', fullName: 'Arun' };
  expect([await auth.signUp(input), await auth.signUp(input)]).toEqual([{ needsEmailConfirmation: true }, { needsEmailConfirmation: true }]);
  await expect(auth.resendConfirmation(input.email)).resolves.toBeUndefined();
});

it('explains when the database cannot be reached, and never fails a customer over a counter', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const offline = createSupabaseApi('http://127.0.0.1:9', TEST_ANON_KEY);
  await expect(offline.publicMenu.get('x')).rejects.toMatchObject({ code: 'network', message: expect.stringMatching(/internet/) });
  await expect(offline.publicMenu.track({ businessId: 'x', type: 'menu_open', language: 'en', tableCode: null })).resolves.toBeUndefined();
}, 30_000);
