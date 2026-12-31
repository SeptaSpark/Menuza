// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, createDatabase } from '../support/database';

const ARUN = '00000000-0000-4000-8000-00000000000a';
const MEENA = '00000000-0000-4000-8000-00000000000b';
const KAVYA = '00000000-0000-4000-8000-00000000000c'; // has no restaurant
const HOURS = JSON.stringify(Array.from({ length: 7 }, () => [{ open: '09:00', close: '22:00' }]));

let db: PGlite;
const ids = { arunBiz: '', meenaBiz: '', arunCat: '', arunCat2: '', meenaCat: '', dosa: '', hidden: '', meenaDish: '' };

const query = async (user: string | null, sql: string, params: unknown[] = [], aal?: 'aal2') =>
  asUser(db, user, async (tx) => (await tx.query<Record<string, unknown>>(sql, params)).rows, aal);
const one = async (user: string | null, sql: string, params: unknown[] = [], aal?: 'aal2') => {
  const [row] = await query(user, sql, params, aal);
  if (!row) throw new Error(`No row: ${sql}`);
  return row;
};
const createBusiness = (user: string, slug: string, status: string) =>
  one(user, `insert into businesses (slug, name, address, phone, whatsapp, opening_hours, status)
    values ($1, $1, '1 Main Road, Chennai', '+91 98400 12345', '919840012345', $2, $3) returning id`, [slug, HOURS, status]);
const events = async (business: string) =>
  (await db.query<Record<string, unknown>>('select * from analytics_events where business_id = $1 order by id', [business])).rows;

beforeAll(async () => {
  db = await createDatabase();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'arun@test', '{"full_name":"Arun","role":"admin"}'), ($2, 'meena@test', '{}'), ($3, 'kavya@test', '{}')`, [ARUN, MEENA, KAVYA]);
  ids.arunBiz = String((await createBusiness(ARUN, 'arun-mess', 'published')).id);
  ids.meenaBiz = String((await createBusiness(MEENA, 'meena-cafe', 'draft')).id);
  const category = async (user: string, biz: string, name: string, enabled = true) =>
    String((await one(user, 'insert into menu_categories (business_id, name_en, enabled) values ($1, $2, $3) returning id', [biz, name, enabled])).id);
  ids.arunCat = await category(ARUN, ids.arunBiz, 'Tiffin');
  ids.arunCat2 = await category(ARUN, ids.arunBiz, 'Hidden', false);
  ids.meenaCat = await category(MEENA, ids.meenaBiz, 'Coffee');
  const dish = async (user: string, biz: string, cat: string, name: string) =>
    String((await one(user, `insert into menu_items (business_id, category_id, name_en, price, food_type) values ($1, $2, $3, 110, 'veg') returning id`, [biz, cat, name])).id);
  ids.dosa = await dish(ARUN, ids.arunBiz, ids.arunCat, 'Dosa');
  ids.hidden = await dish(ARUN, ids.arunBiz, ids.arunCat2, 'Secret dish');
  ids.meenaDish = await dish(MEENA, ids.meenaBiz, ids.meenaCat, 'Degree coffee');
  await query(ARUN, `insert into restaurant_tables (business_id, code) values ($1, 'T01')`, [ids.arunBiz]);
}, 60_000);
afterAll(() => db.close());

const TABLES = ['profiles', 'businesses', 'menu_categories', 'menu_items', 'menu_combos', 'catering_packages', 'restaurant_tables', 'analytics_events', 'platform_admins', 'business_old_slugs', 'app_problems', 'support_tickets'];

describe('every table', () => {
  it('has row level security on', async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1`);
    expect(rows.map((row) => row.relname)).toEqual([...TABLES].sort());
    expect(rows.every((row) => row.relrowsecurity)).toBe(true);
  });
  it.each(TABLES)('%s is closed to visitors', async (table) => {
    await expect(query(null, `select * from ${table}`)).rejects.toThrow(/permission denied/);
    await expect(query(null, `delete from ${table}`)).rejects.toThrow(/permission denied/);
  });
  it('only exposes the intended functions to visitors', async () => {
    const { rows } = await db.query<{ proname: string }>(
      `select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute') order by 1`);
    expect(rows.map((row) => row.proname)).toEqual(['get_public_directory', 'get_public_menu', 'health_check', 'report_problem', 'track_event']);
  });
  it('pins the search path of every function that runs with raised rights', async () => {
    const { rows } = await db.query<{ proname: string; proconfig: string[] | null }>(
      `select proname, proconfig from pg_proc where pronamespace = 'public'::regnamespace and prosecdef order by 1`);
    expect(rows.map((row) => row.proname)).toEqual(expect.arrayContaining(['admin_update_ticket', 'get_public_directory', 'get_public_menu', 'is_slug_available', 'track_event']));
    for (const row of rows) expect(row, row.proname).toMatchObject({ proconfig: ['search_path=""'] });
  });
});

describe('one owner against another', () => {
  it('sees only their own rows', async () => {
    for (const table of ['businesses', 'menu_categories', 'menu_items', 'restaurant_tables']) {
      const column = table === 'businesses' ? 'id' : 'business_id';
      const rows = await query(MEENA, `select ${column} as biz from ${table}`);
      expect(rows.every((row) => row.biz === ids.meenaBiz)).toBe(true);
    }
    expect(await query(MEENA, 'select id from profiles')).toEqual([{ id: MEENA }]);
  });
  it('cannot change or delete the other restaurant', async () => {
    expect(await query(MEENA, `update businesses set name = 'Taken over' where id = $1 returning id`, [ids.arunBiz])).toEqual([]);
    expect(await query(MEENA, 'update menu_items set price = 1 where id = $1 returning id', [ids.dosa])).toEqual([]);
    expect(await query(MEENA, 'delete from menu_items where id = $1 returning id', [ids.dosa])).toEqual([]);
    expect(await query(MEENA, 'delete from restaurant_tables where business_id = $1 returning id', [ids.arunBiz])).toEqual([]);
    await query(MEENA, 'select reorder_items(array[$2, $1]::uuid[])', [ids.dosa, ids.meenaDish]);
    expect((await one(ARUN, 'select price, position from menu_items where id = $1', [ids.dosa]))).toEqual({ price: '110.00', position: 0 });
    await expect(query(MEENA, 'select delete_category($1)', [ids.arunCat])).rejects.toThrow(/not found/);
    expect(await query(ARUN, 'select id from menu_items where id = $1', [ids.dosa])).toHaveLength(1);
  });
  it('cannot add rows to the other restaurant', async () => {
    await expect(query(MEENA, `insert into menu_categories (business_id, name_en) values ($1, 'X')`, [ids.arunBiz])).rejects.toThrow(/row-level security/);
    await expect(query(MEENA, `insert into restaurant_tables (business_id, code) values ($1, 'T99')`, [ids.arunBiz])).rejects.toThrow(/row-level security/);
    await expect(query(MEENA, `insert into menu_items (business_id, category_id, name_en, price, food_type) values ($1, $2, 'X', 1, 'veg')`, [ids.arunBiz, ids.arunCat])).rejects.toThrow(/row-level security/);
  });
  it('cannot use the other restaurant’s category, even with their own business id', async () => {
    await expect(query(MEENA, `insert into menu_items (business_id, category_id, name_en, price, food_type) values ($1, $2, 'X', 1, 'veg')`, [ids.meenaBiz, ids.arunCat])).rejects.toThrow(/foreign key/);
    await expect(query(MEENA, 'select delete_category($1, $2)', [ids.meenaCat, ids.arunCat])).rejects.toThrow(/foreign key/);
  });
  it('cannot hand over or create a restaurant for someone else', async () => {
    // Kavya has no restaurant, so only the policy can refuse this, not the one-per-account rule.
    await expect(query(MEENA, 'update businesses set owner_id = $1 where id = $2', [KAVYA, ids.meenaBiz])).rejects.toThrow(/row-level security/);
    await expect(query(MEENA, `insert into businesses (owner_id, slug, name, address, phone, whatsapp, opening_hours)
      values ($1, 'for-kavya', 'X', '1 Main Road', '+91 98400 12345', '919840012345', $2)`, [KAVYA, HOURS])).rejects.toThrow(/row-level security/);
    await expect(query(MEENA, 'update menu_items set business_id = $1, category_id = $2 where id = $3', [ids.arunBiz, ids.arunCat, ids.meenaDish])).rejects.toThrow(/row-level security/);
  });
  it('gets nothing from the other restaurant’s analytics', async () => {
    await query(null, `select track_event($1, 'menu_open', 'en')`, [ids.arunBiz]);
    expect(await query(MEENA, 'select * from analytics_events')).toEqual([]);
    const { r } = await one(MEENA, 'select get_analytics($1, 7) as r', [ids.arunBiz]);
    expect(r).toMatchObject({ menu_opens: 0, top_items: [], tables: [] });
    expect((await one(ARUN, 'select get_analytics($1, 7) as r', [ids.arunBiz])).r).toMatchObject({ menu_opens: 1 });
  });
});

describe('accounts', () => {
  it('get a profile on sign-up, and no privileges from sign-up details', async () => {
    expect(await one(ARUN, 'select * from profiles')).toMatchObject({ id: ARUN, full_name: 'Arun' });
    expect(Object.keys(await one(ARUN, 'select * from profiles')).sort()).toEqual(['created_at', 'full_name', 'id', 'updated_at']);
    await expect(query(ARUN, 'update profiles set id = $1', [MEENA])).rejects.toThrow(/permission denied/);
  });
  it('can have one restaurant and a unique address', async () => {
    await expect(createBusiness(ARUN, 'second-place', 'draft')).rejects.toThrow(/owner_id/);
    await expect(query(MEENA, `update businesses set slug = 'arun-mess'`)).rejects.toThrow(/slug/);
    expect((await one(MEENA, `select is_slug_available('arun-mess') a, is_slug_available('meena-cafe') own, is_slug_available('free') f`))).toEqual({ a: false, own: true, f: true });
  });
});

describe('old web addresses', () => {
  const rename = (user: string, slug: string) => query(user, 'update businesses set slug = $1 returning slug', [slug]);
  const opens = async (slug: string) => ((await one(null, 'select get_public_menu($1) as m', [slug])).m as { business: { slug: string } } | null)?.business.slug;

  it('keep opening the menu, and nobody else can take or read them', async () => {
    await rename(ARUN, 'arun-new');
    expect([await opens('arun-mess'), await opens('arun-new')]).toEqual(['arun-new', 'arun-new']);
    await expect(rename(MEENA, 'arun-mess')).rejects.toThrow(/slug/);
    await expect(createBusiness(KAVYA, 'arun-mess', 'draft')).rejects.toThrow(/slug/);
    const free = async (user: string) => (await one(user, `select is_slug_available('arun-mess') a`)).a;
    expect([await free(MEENA), await free(KAVYA), await free(ARUN)]).toEqual([false, false, true]);
    await expect(query(ARUN, 'select * from business_old_slugs')).rejects.toThrow(/permission denied/);
    await expect(query(MEENA, `insert into business_old_slugs (slug, business_id) values ('steal-this', $1)`, [ids.meenaBiz])).rejects.toThrow(/permission denied/);
    // Unpublishing closes the old address as well.
    await query(ARUN, `update businesses set status = 'draft'`);
    expect(await opens('arun-mess')).toBeUndefined();
    await query(ARUN, `update businesses set status = 'published'`);
    // Going back is allowed, and keeps the other one.
    await rename(ARUN, 'arun-mess');
    expect([await opens('arun-mess'), await opens('arun-new')]).toEqual(['arun-mess', 'arun-mess']);
  });
  it('are limited to ten, without blocking other changes or a return', async () => {
    for (let n = 1; n <= 9; n++) await rename(ARUN, `arun-${n}`);
    await expect(rename(ARUN, 'arun-one-too-many')).rejects.toThrow(/Too many/);
    await query(ARUN, `update businesses set name = 'Arun Mess', slug = slug`);
    expect(await rename(ARUN, 'arun-mess')).toEqual([{ slug: 'arun-mess' }]);
    expect(await opens('arun-9')).toBe('arun-mess');
  });
  it('stay taken after the restaurant is deleted, and open nothing', async () => {
    await db.query('begin');
    try {
      await db.query('delete from businesses where id = $1', [ids.arunBiz]);
      for (const slug of ['arun-mess', 'arun-9']) {
        const { rows } = await db.query('select is_slug_available($1) as free, get_public_menu($1) as menu', [slug]);
        expect(rows).toEqual([{ free: false, menu: null }]);
      }
      await expect(db.query(`update businesses set slug = 'arun-9' where id = $1`, [ids.meenaBiz])).rejects.toThrow(/kept for another/);
    } finally {
      await db.query('rollback');
    }
    await db.query('delete from business_old_slugs');
  });
});

describe('combos', () => {
  const add = (user: string, biz: string, items: string[], price = 200) =>
    one(user, `insert into menu_combos (business_id, name_en, price, item_ids) values ($1, 'Lunch', $2, $3) returning id`, [biz, price, items]);
  const shown = async () => ((await one(null, `select get_public_menu('arun-mess') as m`)).m as { combos: object[] }).combos;

  it('belong to one restaurant and never show a dish of another, or a hidden one', async () => {
    await expect(add(MEENA, ids.arunBiz, [ids.dosa, ids.dosa])).rejects.toThrow(/row-level security/);
    await expect(add(ARUN, ids.arunBiz, [ids.dosa])).rejects.toThrow(/check constraint/);
    const { id } = await add(ARUN, ids.arunBiz, [ids.dosa, ids.dosa]);
    expect(await query(MEENA, 'select * from menu_combos')).toEqual([]);
    expect(await query(MEENA, 'delete from menu_combos where id = $1 returning id', [id])).toEqual([]);
    expect(await shown()).toEqual([{ id, name_en: 'Lunch', name_ta: '', price: 200, item_ids: [ids.dosa, ids.dosa] }]);
    for (const other of [ids.meenaDish, ids.hidden, KAVYA]) {
      await query(ARUN, 'update menu_combos set item_ids = array[$1, $2]::uuid[]', [ids.dosa, other]);
      expect(await shown()).toEqual([]);
    }
    await query(ARUN, 'delete from menu_combos where id = $1', [id]);
  });
});

describe('administrators', () => {
  const suspend = (user: string | null, suspended: boolean) => query(user, 'select admin_set_suspended($1, $2)', [ids.arunBiz, suspended], 'aal2');
  const published = async (user: string | null) => (await one(user, `select get_public_menu('arun-mess') as m`)).m as { business: { status: string } } | null;

  it('are nobody by default, whatever a sign-up claims', async () => {
    expect((await one(ARUN, 'select is_platform_admin() a')).a).toBe(false); // signed up with "role": "admin"
    await expect(query(ARUN, 'select admin_overview()', [], 'aal2')).rejects.toThrow(/Administrators only/);
    await expect(suspend(ARUN, true)).rejects.toThrow(/Administrators only/);
    for (const run of ['select admin_overview()', 'select is_platform_admin()']) await expect(query(null, run)).rejects.toThrow(/permission denied/);
    await expect(suspend(null, true)).rejects.toThrow(/permission denied/);
    for (const run of ['select * from platform_admins', `insert into platform_admins (user_id) values ('${ARUN}')`, 'delete from platform_admins']) {
      await expect(query(ARUN, run)).rejects.toThrow(/permission denied/);
    }
  });
  it('see every restaurant, and can pause a menu that its owner cannot switch on again', async () => {
    await db.query('insert into platform_admins (user_id) values ($1)', [KAVYA]);
    // The password alone is not enough.
    expect((await one(KAVYA, 'select is_platform_admin() a')).a).toBe(true);
    for (const run of ['select admin_overview()', `select admin_set_suspended('${ids.arunBiz}', true)`, `select admin_set_templates('${ids.arunBiz}', '{cafe}')`, `select admin_clear_problem('${KAVYA}')`]) {
      await expect(query(KAVYA, run)).rejects.toThrow(/Administrators only/);
    }
    await expect(query(KAVYA, 'select is_verified_admin()', [], 'aal2')).rejects.toThrow(/permission denied/);
    const { r } = await one(KAVYA, 'select admin_overview() as r', [], 'aal2');
    expect(r).toMatchObject({ businesses: expect.arrayContaining([expect.objectContaining({ slug: 'arun-mess', owner_email: 'arun@test', dishes: 2, suspended: false })]), waiting: [] });
    // The names of the tables, to print stickers. Other owners cannot ask for them.
    await query(ARUN, `insert into restaurant_tables (business_id, code) values ('${ids.arunBiz}', 'S1')`);
    const [listed] = ((await one(KAVYA, 'select admin_overview() as r', [], 'aal2')).r as { businesses: { slug: string }[] }).businesses.filter((row) => row.slug === 'arun-mess');
    expect(listed).toMatchObject({ theme: 'burgundy', logo_path: null, brand_color: null, tables: expect.arrayContaining(['S1']) });
    expect(await query(KAVYA, 'select * from restaurant_tables')).toEqual([]);
    await suspend(KAVYA, true);
    expect(await published(null)).toBeNull();
    expect((await published(ARUN))?.business.status).toBe('draft');
    const before = (await events(ids.arunBiz)).length;
    await query(null, `select track_event($1, 'menu_open', 'en')`, [ids.arunBiz]);
    expect(await events(ids.arunBiz)).toHaveLength(before);
    await expect(query(ARUN, 'update businesses set suspended_at = null')).rejects.toThrow(/permission denied/);
    await query(ARUN, `update businesses set name = 'Arun Mess', status = 'published'`);
    expect(await published(null)).toBeNull();
    // The pause is not a way into the restaurant's own rows.
    expect(await query(KAVYA, 'select * from menu_items')).toEqual([]);
    await suspend(KAVYA, false);
    expect((await published(null))?.business.status).toBe('published');
    await expect(query(KAVYA, 'select admin_set_suspended($1, true)', [KAVYA], 'aal2')).rejects.toThrow(/not found/);
    // Menu templates are the team's to give.
    const give = (templates: string) => query(KAVYA, 'select admin_set_templates($1, $2)', [ids.arunBiz, templates], 'aal2');
    await expect(query(ARUN, `update businesses set allowed_templates = '{cafe}'`)).rejects.toThrow(/permission denied/);
    await expect(query(ARUN, `select admin_set_templates('${ids.arunBiz}', '{cafe}')`, [], 'aal2')).rejects.toThrow(/Administrators only/);
    for (const bad of ['{<style>}', '{"a,b"}', '{"cafe,"}', '{NULL}', '{""}']) await expect(give(bad), bad).rejects.toThrow(/check constraint/);
    await give('{cafe,tea-stall}');
    await query(ARUN, `update businesses set template = 'cafe'`);
    await expect(query(ARUN, `update businesses set template = 'pizza'`)).rejects.toThrow(/check constraint/);
    await give('{}');
    expect((await one(ARUN, 'select template from businesses')).template).toBeNull();
    await db.query('delete from platform_admins');
  });
});

describe('problem reports', () => {
  const report = (kind: string | null, message: string | null, page: string | null = '/m/arun-mess') => query(null, 'select report_problem($1, $2, $3)', [kind, message, page]);
  const stored = async () => (await db.query<Record<string, unknown>>('select kind, message, page, count from app_problems order by first_seen, message')).rows;
  const health = async () => (await one(null, 'select health_check() as h')).h;

  it('keep no personal details, count repeats and drop what does not check out', async () => {
    expect(await health()).toBe('menuza-ok');
    await report('crash', 'Bad row 0a1b2c3d-0000-4000-8000-00000000000a for arun@example.com, +91 98400 12345\nat index.js:12:34567');
    await report('crash', 'Bad row 0a1b2c3d-0000-4000-8000-00000000000b for meena@example.com, +91 98400 99999\nat index.js:12:34567');
    await report('service', 'x'.repeat(5000), '/m/a?table=T01');
    for (const [kind, message] of [[null, 'x'], ['other', 'x'], ['crash', null], ['crash', '  ']] as const) await report(kind, message);
    expect(await stored()).toEqual([
      { kind: 'crash', message: 'Bad row [id] for [email] +[number] at index.js:12:34567', page: '/m/arun-mess', count: 2 },
      { kind: 'service', message: 'x'.repeat(300), page: '', count: 1 },
    ]);
    expect(await health()).toBe('menuza-problem');
  });
  it.each([
    ['98400.12345 (98400)12345 98400/12345', '[number]'], ['call ௯௮௪௦௦ ௧௨௩௪௫ now', 'call [number] now'], ['to arun%40example.com', 'to [email]'], ['call 98400\u00a012345', 'call [number]'],
    ['call 98400\u201312345', 'call [number]'], ["JSON Parse error: Unexpected identifier 'Ravi'", 'JSON Parse error: Unexpected identifier [data]'],
    [`Unexpected token 'R', "Ravi Kumar, no onion, 12 Anna Nagar"... is not valid JSON`, `Unexpected token 'R', [data] is not valid JSON`],
    ['Bad body {"name":"Arun","a":{"b":1}} (x.js:1:2)', 'Bad body [data] (x.js:1:2)'], ['Cut {"name":"Arun', 'Cut [data]'], ['Fault (index-a1b2.js:123:45678)', 'Fault (index-a1b2.js:123:45678)'],
  ])('store %s without what could identify a person', async (message, kept) => {
    await db.query('delete from app_problems');
    await report('crash', message, '/m/9840012345');
    expect(await stored()).toEqual([{ kind: 'crash', message: kept, page: '', count: 1 }]);
    await db.query('delete from app_problems');
  });
  it('cannot fill the database, and old ones leave', async () => {
    for (let n = 0; n < 120; n++) await report('crash', `Fault ${n}!`);
    expect(await stored()).toHaveLength(100);
    await db.query(`update app_problems set last_seen = now() - interval '31 days'`);
    expect(await health()).toBe('menuza-ok');
    await report('crash', 'New one');
    expect(await stored()).toMatchObject([{ message: 'New one' }]);
    await db.query('delete from app_problems');
  });
});

describe('catering', () => {
  const shown = async () => {
    const { m } = await one(null, `select get_public_menu('arun-mess') as m`);
    const { business, items } = m as { business: { catering: string }; items: { guest_price: number | null }[] };
    return [business.catering, ...items.map((item) => item.guest_price)];
  };
  it('is off at first, keeps prices per person to itself until switched on, and belongs to the owner', async () => {
    expect(await one(ARUN, 'select catering, catering_min_guests, catering_notice_days from businesses')).toEqual({ catering: 'off', catering_min_guests: 25, catering_notice_days: 3 });
    await query(ARUN, 'update menu_items set guest_price = 40 where id = $1', [ids.dosa]);
    expect(await shown()).toEqual(['off', null]);
    await query(ARUN, `update businesses set catering = 'also', catering_min_guests = 50, catering_notice_days = 7`);
    expect(await shown()).toEqual(['also', 40]);
    // Price and price per person never stand in for each other.
    await query(ARUN, `update businesses set catering = 'only'`);
    expect(await shown()).toEqual(['only', null]);
    expect(await query(MEENA, `update businesses set catering = 'off' where id = $1 returning id`, [ids.arunBiz])).toEqual([]);
    expect(await query(MEENA, 'update menu_items set guest_price = 1 where id = $1 returning id', [ids.dosa])).toEqual([]);
    await expect(query(null, `update businesses set catering = 'off'`)).rejects.toThrow(/permission denied/);
    await query(ARUN, `update businesses set catering = 'off', catering_min_guests = 25, catering_notice_days = 3`);
    await query(ARUN, 'update menu_items set guest_price = null');
  });
});

describe('a dish made only for catering', () => {
  const shown = async (caller: string | null) => {
    const { m } = await one(caller, `select get_public_menu('arun-mess') as m`);
    const { items, combos } = m as { items: { id: string; on_menu: boolean }[]; combos: unknown[] };
    return { dosa: items.find((item) => item.id === ids.dosa)?.on_menu, combos: combos.length };
  };
  it('leaves the restaurant menu and its combos, and is hidden while catering is off', async () => {
    await expect(query(ARUN, 'update menu_items set on_menu = false where id = $1', [ids.dosa])).rejects.toThrow(/check constraint/);
    const { id } = await one(ARUN, `insert into menu_combos (business_id, name_en, price, item_ids) values ($1, 'Two dosas', 100, array[$2::uuid, $2::uuid]) returning id`, [ids.arunBiz, ids.dosa]);
    const { combos } = await shown(null);
    await query(ARUN, 'update menu_items set on_menu = false, guest_price = 40 where id = $1', [ids.dosa]);
    expect(await shown(null)).toEqual({ dosa: undefined, combos: combos - 1 });
    for (const mode of ['also', 'only']) {
      await query(ARUN, 'update businesses set catering = $1', [mode]);
      expect(await shown(null)).toEqual({ dosa: false, combos: combos - 1 });
    }
    await expect(query(ARUN, 'update menu_items set guest_price = null where id = $1', [ids.dosa])).rejects.toThrow(/check constraint/);
    await query(ARUN, 'delete from menu_combos where id = $1', [id]);
    await query(ARUN, 'update menu_items set on_menu = true, guest_price = null where id = $1', [ids.dosa]);
    await query(ARUN, `update businesses set catering = 'off'`);
  });
});

describe('catering packages', () => {
  const add = (user: string, items: string[], price = 300) =>
    one(user, `insert into catering_packages (business_id, name_en, price, item_ids) values ($1, 'Gold', $2, $3) returning id`, [ids.arunBiz, price, items]);
  const shown = async () => ((await one(null, `select get_public_menu('arun-mess') as m`)).m as { packages: object[] }).packages;
  it('belong to one restaurant and show only while every dish is on its catering menu', async () => {
    const two = [ids.dosa, ids.dosa] as string[];
    await expect(add(MEENA, two)).rejects.toThrow(/row-level security/);
    await expect(add(ARUN, [ids.dosa as string])).rejects.toThrow(/check constraint/);
    await expect(add(ARUN, two, -1)).rejects.toThrow(/check constraint/);
    await expect(query(null, 'select * from catering_packages')).rejects.toThrow(/permission denied/);
    const { id } = await add(ARUN, two);
    expect(await query(MEENA, 'select * from catering_packages')).toEqual([]);
    expect(await query(MEENA, 'update catering_packages set price = 1 where id = $1 returning id', [id])).toEqual([]);
    const gold = { id, name_en: 'Gold', name_ta: '', about_en: '', about_ta: '', price: 300, item_ids: two };
    await query(ARUN, 'update menu_items set guest_price = 40 where id = $1', [ids.dosa]);
    expect(await shown()).toEqual([]);
    await query(ARUN, `update businesses set catering = 'also'`);
    expect(await shown()).toEqual([gold]);
    await query(ARUN, 'update menu_items set guest_price = null where id = $1', [ids.dosa]);
    expect(await shown()).toEqual([]);
    await query(ARUN, `update businesses set catering = 'only'`);
    expect(await shown()).toEqual([gold]);
    await query(ARUN, 'update menu_items set available = false where id = $1', [ids.dosa]);
    expect(await shown()).toEqual([]);
    await query(ARUN, 'update menu_items set available = true where id = $1', [ids.dosa]);
    for (const other of [ids.meenaDish, ids.hidden]) {
      await query(ARUN, 'update catering_packages set item_ids = array[$1, $2]::uuid[]', [ids.dosa, other]);
      expect(await shown()).toEqual([]);
    }
    await query(ARUN, 'delete from catering_packages where id = $1', [id]);
    await query(ARUN, `update businesses set catering = 'off'`);
  });
});

describe('data checks', () => {
  it.each(['https://g.page/r/CabcDEF/review', 'https://maps.app.goo.gl/abc123', 'https://search.google.com/local/writereview?placeid=ChIJ', 'https://www.google.com/maps/place/X', 'https://maps.google.com/?cid=123', ''])('accepts the review link %s', async (link) => {
    await expect(query(ARUN, 'update businesses set google_review_url = $1', [link])).resolves.toBeDefined();
  });
  it.each([
    ['price', -1], ['price', 100001], ['guest_price', -1], ['guest_price', 100001], ['guest_price', 'NaN'], ['food_type', 'vegan'], ['name_en', '  '], ['calories', -5], ['calories', 'NaN'],
    ['image_path', 'https://evil.example/x.png'], ['image_path', '../x.webp'],
  ])('rejects menu item %s = %s', async (column, value) => {
    await expect(query(ARUN, `update menu_items set ${column} = $1 where id = $2`, [value, ids.dosa])).rejects.toThrow(/check constraint/);
  });
  it.each([
    ['slug', 'Bad Slug'], ['slug', '-x-'], ['whatsapp', '+91 98400'], ['whatsapp', '0984001234'], ['theme', '<style>'], ['status', 'live'],
    ['brand_color', 'red'], ['brand_color', '#0C8A78'], ['template', '<style>'], ['template', 'biryani'], ['google_review_url', 'https://evil.example/g.page/'], ['google_review_url', 'http://g.page/r/x'],
    ['google_review_url', 'https://www.google.com/url?q=https://evil.example'], ['google_review_url', 'https://www.google.com.evil.example/maps/'], ['google_review_url', 'https://www.google.com/maps/../url?q=https://evil.example'], ['google_review_url', 'https://www.google.com/maps/%2e%2E/url?q=x'], ['google_review_url', 'https://www.google.com/maps/..\\url'], ['google_review_url', 'https://maps.google.com/url?q=https://evil.example'], ['google_review_url', 'https://share.google/abc'], ['google_review_url', 'javascript:alert(1)'],
    ['catering', 'maybe'], ['catering_min_guests', 0], ['catering_min_guests', 10001], ['catering_notice_days', -1], ['catering_notice_days', 91],
    ['opening_hours', '[]'], ['opening_hours', '[[{"open":"25:00","close":"01:00"}],[],[],[],[],[],[]]'],
  ])('rejects business %s = %s', async (column, value) => {
    await expect(query(ARUN, `update businesses set ${column} = $1`, [value])).rejects.toThrow(/check constraint/);
  });
});

describe('public menu', () => {
  const menu = async (user: string | null, slug: string) => (await one(user, 'select get_public_menu($1) as m', [slug])).m as { business: object; categories: unknown[]; items: { name_en: string }[] } | null;

  it('shows a published restaurant without private fields or hidden dishes', async () => {
    const result = await menu(null, 'arun-mess');
    expect(result?.items.map((item) => item.name_en)).toEqual(['Dosa']);
    expect(result?.categories).toHaveLength(1);
    expect(JSON.stringify(result)).not.toContain(ARUN);
    const keys = (value: unknown) => Object.keys(value as object).sort();
    expect(keys(result)).toEqual(['business', 'categories', 'combos', 'items', 'packages']);
    expect(keys(result?.business)).toEqual(['address', 'brand_color', 'catering', 'catering_min_guests', 'catering_notice_days', 'cover_path', 'default_language', 'description', 'description_ta', 'google_review_url', 'id', 'logo_path', 'name', 'opening_hours', 'phone', 'slug', 'status', 'template', 'theme', 'whatsapp']);
    expect(keys(result?.categories[0])).toEqual(['id', 'name_en', 'name_ta']);
    expect(keys(result?.items[0])).toEqual(['allergens', 'available', 'calories', 'carbs_g', 'category_id', 'description_en', 'description_ta', 'fat_g', 'fibre_g', 'food_type', 'guest_price', 'id', 'image_path', 'ingredients', 'name_en', 'name_ta', 'on_menu', 'price', 'protein_g', 'serving_g', 'sodium_mg']);
  });
  it('keeps a draft to its owner', async () => {
    expect(await menu(null, 'meena-cafe')).toBeNull();
    expect(await menu(ARUN, 'meena-cafe')).toBeNull();
    expect((await menu(MEENA, 'meena-cafe'))?.items).toHaveLength(1);
  });
});

describe('analytics intake', () => {
  const track = (user: string | null, ...args: unknown[]) => query(user, 'select track_event($1, $2, $3, $4, $5)', [...args, ...Array(5 - args.length).fill(null)]);

  it('records allowed events, with only tables that exist', async () => {
    const before = (await events(ids.arunBiz)).length;
    await track(null, ids.arunBiz, 'item_view', 'ta', ids.dosa, 't01');
    await track(null, ids.arunBiz, 'whatsapp_click', 'en', ids.dosa, 'T77');
    const added = (await events(ids.arunBiz)).slice(before);
    expect(added).toMatchObject([
      { event_type: 'item_view', language: 'ta', item_id: ids.dosa, table_code: 'T01' },
      { event_type: 'whatsapp_click', language: 'en', item_id: null, table_code: null },
    ]);
    expect(Object.keys(added[0] ?? {}).sort()).toEqual(['business_id', 'created_at', 'event_type', 'id', 'item_id', 'language', 'table_code']);
  });
  it('drops everything else', async () => {
    const before = (await events(ids.arunBiz)).length;
    await track(null, ids.arunBiz, 'purchase', 'en');
    await track(null, ids.arunBiz, 'menu_open', 'fr');
    await track(null, ids.arunBiz, null, null);
    await track(null, ids.arunBiz, 'item_view', 'en');
    await track(null, ids.arunBiz, 'item_view', 'en', ids.meenaDish);
    await track(ARUN, ids.arunBiz, 'menu_open', 'en'); // the owner looking at their own menu
    expect(await events(ids.arunBiz)).toHaveLength(before);
    await track(null, ids.meenaBiz, 'menu_open', 'en'); // a draft
    expect(await events(ids.meenaBiz)).toEqual([]);
  });
  it('cannot be written or edited directly, even by the owner', async () => {
    await expect(query(ARUN, `insert into analytics_events (business_id, event_type, language) values ($1, 'menu_open', 'en')`, [ids.arunBiz])).rejects.toThrow(/permission denied/);
    await expect(query(ARUN, 'delete from analytics_events')).rejects.toThrow(/permission denied/);
  });
  it('stops counting past 300 events a minute', async () => {
    await db.query(`insert into analytics_events (business_id, event_type, language) select $1, 'menu_open', 'en' from generate_series(1, 300)`, [ids.arunBiz]);
    const before = (await events(ids.arunBiz)).length;
    await track(null, ids.arunBiz, 'menu_open', 'en');
    expect(await events(ids.arunBiz)).toHaveLength(before);
  });
});

describe('analytics figures', () => {
  it('count by Indian day, language, dish and table', async () => {
    await db.query('delete from analytics_events');
    await db.query(`insert into analytics_events (business_id, event_type, language, item_id, table_code, created_at) values
      ($1, 'menu_open', 'en', null, 'T01', now()), ($1, 'menu_open', 'ta', null, null, now()),
      ($1, 'language_select', 'ta', null, null, now()), ($1, 'whatsapp_click', 'en', null, 'T01', now()),
      ($1, 'item_view', 'en', $2, null, now()),
      ($1, 'menu_open', 'en', null, null, now() - interval '3 days'), ($1, 'menu_open', 'en', null, null, now() - interval '20 days')`, [ids.arunBiz, ids.dosa]);
    const summary = async (days: number | null) => (await one(ARUN, 'select get_analytics($1, $2) as r', [ids.arunBiz, days])).r as { menu_opens: number; series: { opens: number }[] };
    expect(await summary(1)).toMatchObject({
      menu_opens: 2, item_views: 1, whatsapp_clicks: 1, opened_in: { en: 1, ta: 1 }, switched_to: { en: 0, ta: 1 },
      top_items: [{ item_id: ids.dosa, name_en: 'Dosa', views: 1 }], tables: [{ code: 'T01', opens: 1, whatsapp_clicks: 1 }],
    });
    expect((await summary(1)).series).toHaveLength(24);
    const week = await summary(7);
    expect([week.menu_opens, week.series.length, week.series.reduce((sum, day) => sum + day.opens, 0)]).toEqual([3, 7, 3]);
    expect([(await summary(30)).menu_opens, (await summary(null)).menu_opens]).toEqual([4, 4]);
    await expect(summary(0)).rejects.toThrow(/between/);
  });
  it('start the day at midnight in India', async () => {
    await db.query('delete from analytics_events');
    const midnight = `(date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')`;
    await db.query(`insert into analytics_events (business_id, event_type, language, item_id, created_at) values
      ($1, 'menu_open', 'en', null, ${midnight} - interval '1 second'), ($1, 'menu_open', 'en', null, ${midnight}),
      ($1, 'item_view', 'en', $2, ${midnight})`, [ids.arunBiz, ids.dosa]);
    const opens = async (days: number) => ((await one(ARUN, 'select get_analytics($1, $2) as r', [ids.arunBiz, days])).r as { series: { opens: number }[] }).series.map((row) => row.opens);
    expect(await opens(1)).toEqual([1, ...Array<number>(23).fill(0)]);
    expect((await opens(7)).slice(-2)).toEqual([1, 1]);
  });
});

describe('category deletion', () => {
  it('moves or deletes the dishes as asked, and is refused without the function', async () => {
    await expect(query(ARUN, 'delete from menu_categories where id = $1', [ids.arunCat2])).rejects.toThrow(/foreign key/);
    await query(ARUN, 'select delete_category($1, $2)', [ids.arunCat2, ids.arunCat]);
    expect(await query(ARUN, 'select id from menu_items where category_id = $1', [ids.arunCat])).toHaveLength(2);
    // Told "no dishes" by a page loaded before the dish was added.
    await expect(query(MEENA, 'select delete_category($1)', [ids.meenaCat])).rejects.toThrow(/have changed/);
    expect(await query(MEENA, 'select id from menu_items')).toHaveLength(1);
    await expect(query(MEENA, 'select delete_category($1, null, null)', [ids.meenaCat])).rejects.toThrow(/have changed/);
    await query(MEENA, 'select delete_category($1, null, 1)', [ids.meenaCat]);
    expect(await query(MEENA, 'select id from menu_items')).toEqual([]);
  });
  it('leaves past activity in place when a dish is deleted', async () => {
    await query(ARUN, 'delete from menu_items where id = $1', [ids.dosa]);
    expect((await events(ids.arunBiz)).filter((event) => event.event_type === 'item_view')).toMatchObject([{ item_id: null }]);
  });
});

describe('picture storage', () => {
  const upload = (user: string | null, name: string) => query(user, `insert into storage.objects (bucket_id, name) values ('menu-images', $1) returning id`, [name]);
  it('lets owners write only inside their own folder, and only images', async () => {
    await expect(upload(ARUN, `${ids.arunBiz}/logo-1.webp`)).resolves.toHaveLength(1);
    await expect(upload(MEENA, `${ids.arunBiz}/logo-2.webp`)).rejects.toThrow(/row-level security/);
    await expect(upload(null, `${ids.arunBiz}/logo-3.webp`)).rejects.toThrow(/row-level security/);
    await expect(upload(ARUN, `${ids.arunBiz}/page.html`)).rejects.toThrow(/row-level security/);
    await expect(upload(ARUN, 'logo.webp')).rejects.toThrow(/row-level security/);
    expect(await query(MEENA, 'select * from storage.objects')).toEqual([]);
    expect(await query(MEENA, 'delete from storage.objects returning id')).toEqual([]);
    expect(await query(ARUN, 'delete from storage.objects returning id')).toHaveLength(1);
  });
  it('limits size and type at the bucket', async () => {
    const { rows } = await db.query('select public, file_size_limit, allowed_mime_types from storage.buckets');
    expect(rows).toEqual([{ public: true, file_size_limit: 3145728, allowed_mime_types: ['image/webp', 'image/jpeg', 'image/png'] }]);
  });
});
