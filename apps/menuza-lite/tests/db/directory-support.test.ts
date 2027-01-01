// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, createDatabase } from '../support/database';

const ARUN = '00000000-0000-4000-8000-00000000000a';
const MEENA = '00000000-0000-4000-8000-00000000000b';
const PRIYA = '00000000-0000-4000-8000-00000000000c'; // on the SeptaMenu team
const HOURS = JSON.stringify(Array.from({ length: 7 }, () => [{ open: '09:00', close: '22:00' }]));
let db: PGlite;
let arunBiz = '';
let meenaBiz = '';

const query = async (user: string | null, sql: string, params: unknown[] = [], aal?: 'aal2') =>
  asUser(db, user, async (tx) => (await tx.query<Record<string, unknown>>(sql, params)).rows, aal);
const create = async (user: string, slug: string, status: string) => String((await query(user,
  `insert into businesses (slug, name, address, phone, whatsapp, opening_hours, status) values ($1, $1, '1 Main Road, Chennai', '+91 98400 12345', '919840012345', $2, $3) returning id`,
  [slug, HOURS, status]))[0]?.id);

beforeAll(async () => {
  db = await createDatabase();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'arun@test', '{"full_name":"Arun"}'), ($2, 'meena@test', '{}'), ($3, 'priya@test', '{}')`, [ARUN, MEENA, PRIYA]);
  await db.query('insert into platform_admins (user_id) values ($1)', [PRIYA]);
  arunBiz = await create(ARUN, 'arun-mess', 'published');
  meenaBiz = await create(MEENA, 'meena-cafe', 'draft');
}, 60_000);
afterAll(() => db.close());

describe('directory', () => {
  type Entry = Record<string, unknown> & { slug: string };
  const directory = async (user: string | null = null) => (await query(user, 'select get_public_directory() as r'))[0]?.r as Entry[];
  const slugs = async (user: string | null = null) => (await directory(user)).map((entry) => entry.slug);

  it('lists a published restaurant only once its owner chooses it, with public fields only', async () => {
    expect(await directory()).toEqual([]);
    await query(ARUN, 'update businesses set listed = true');
    const [entry, ...others] = await directory();
    expect(others).toEqual([]);
    expect(Object.keys(entry ?? {}).sort()).toEqual(['address', 'brand_color', 'catering', 'cover_path', 'description', 'description_ta', 'logo_path', 'name', 'opening_hours', 'slug', 'theme']);
    expect(JSON.stringify(entry)).not.toMatch(new RegExp(`${ARUN}|98400|arun@test`));
  });

  it('never lists a draft, not even to its owner', async () => {
    await query(MEENA, 'update businesses set listed = true');
    expect(await slugs(MEENA)).toEqual(['arun-mess']);
    await query(MEENA, `update businesses set status = 'published'`);
    expect(await slugs()).toEqual(['arun-mess', 'meena-cafe']);
    await query(MEENA, `update businesses set status = 'draft'`);
    expect(await slugs()).toEqual(['arun-mess']);
  });

  it('leaves out a restaurant while it is paused', async () => {
    await query(PRIYA, 'select admin_set_suspended($1, true)', [arunBiz], 'aal2');
    expect([await slugs(), await slugs(ARUN)]).toEqual([[], []]);
    await query(PRIYA, 'select admin_set_suspended($1, false)', [arunBiz], 'aal2');
    expect(await slugs()).toEqual(['arun-mess']);
  });

  it('obeys the owner’s switch, which leaves the menu itself open and which nobody else can move', async () => {
    await query(ARUN, 'update businesses set listed = false');
    expect([await slugs(), await slugs(ARUN)]).toEqual([[], []]);
    expect((await query(null, `select get_public_menu('arun-mess') is not null as open`))[0]).toEqual({ open: true });
    expect(await query(MEENA, 'update businesses set listed = true where id = $1 returning id', [arunBiz])).toEqual([]);
    await expect(query(null, 'update businesses set listed = true')).rejects.toThrow(/permission denied/);
    expect(await slugs()).toEqual([]);
    await query(ARUN, 'update businesses set listed = true');
    expect(await slugs()).toEqual(['arun-mess']);
  });
});

describe('support tickets', () => {
  const raise = (user: string | null, business: string, extra: Record<string, string> = {}) => {
    const row = { business_id: business, subject: 'Sticker does not scan', category: 'qr', message: 'The sticker on table 4 opens nothing.', ...extra };
    const names = Object.keys(row);
    return query(user, `insert into support_tickets (${names.join(', ')}) values (${names.map((_, index) => `$${index + 1}`).join(', ')}) returning *`, Object.values(row));
  };
  const answer = (user: string | null, id: unknown, status: string | null, reply: string | null, aal?: 'aal2') =>
    query(user, 'select admin_update_ticket($1, $2, $3) as r', [id, status, reply], aal);
  let ticket = '';

  it('are sent by an owner for their own restaurant, and read by nobody else', async () => {
    const [row] = await raise(ARUN, arunBiz);
    expect(row).toMatchObject({ business_id: arunBiz, owner_id: ARUN, status: 'open', priority: 'normal', admin_reply: '', resolved_at: null });
    ticket = String(row?.id);
    expect(await query(ARUN, 'select id from support_tickets')).toEqual([{ id: ticket }]);
    expect(await query(MEENA, 'select * from support_tickets')).toEqual([]);
    expect(await query(PRIYA, 'select * from support_tickets', [], 'aal2')).toEqual([]);
    await expect(query(null, 'select * from support_tickets')).rejects.toThrow(/permission denied/);
  });

  it('cannot be raised for another restaurant, in another name, or by a visitor', async () => {
    await expect(raise(MEENA, arunBiz)).rejects.toThrow(/row-level security/);
    await expect(raise(MEENA, meenaBiz, { owner_id: ARUN })).rejects.toThrow(/permission denied/);
    await expect(raise(null, arunBiz)).rejects.toThrow(/permission denied/);
  });

  it('cannot be answered, resolved, changed or deleted by an owner', async () => {
    const forbidden: Record<string, string>[] = [{ status: 'resolved' }, { admin_reply: 'Done' }, { resolved_at: '2026-01-01' }, { created_at: '2020-01-01' }];
    for (const extra of forbidden) {
      await expect(raise(ARUN, arunBiz, extra)).rejects.toThrow(/permission denied/);
    }
    for (const change of [`update support_tickets set status = 'resolved'`, `update support_tickets set admin_reply = 'Done'`, `update support_tickets set message = 'Something else'`, 'delete from support_tickets']) {
      await expect(query(ARUN, change), change).rejects.toThrow(/permission denied/);
    }
    await expect(answer(ARUN, ticket, 'resolved', null)).rejects.toThrow(/Administrators only/);
    await expect(answer(ARUN, ticket, 'resolved', null, 'aal2')).rejects.toThrow(/Administrators only/);
    await expect(answer(null, ticket, 'resolved', null)).rejects.toThrow(/permission denied/);
    expect((await query(ARUN, 'select status from support_tickets'))[0]).toEqual({ status: 'open' });
  });

  it('are refused to an administrator without the second step', async () => {
    await expect(answer(PRIYA, ticket, 'resolved', 'Hello')).rejects.toThrow(/Administrators only/);
    await expect(query(PRIYA, 'select admin_overview()')).rejects.toThrow(/Administrators only/);
  });

  it('are answered by a verified administrator, one part at a time', async () => {
    const overview = async () => ((await query(PRIYA, 'select admin_overview() as r', [], 'aal2'))[0]?.r as { tickets: Record<string, unknown>[] }).tickets;
    expect(await overview()).toMatchObject([{ id: ticket, business_name: 'arun-mess', owner_name: 'Arun', owner_email: 'arun@test', phone: '+91 98400 12345', status: 'open' }]);
    await answer(PRIYA, ticket, null, 'Print it again, please.', 'aal2');
    const [done] = await answer(PRIYA, ticket, 'resolved', null, 'aal2');
    expect(done?.r).toMatchObject({ status: 'resolved', admin_reply: 'Print it again, please.', resolved_at: expect.any(String) });
    expect((await query(ARUN, 'select status, admin_reply from support_tickets'))[0]).toEqual({ status: 'resolved', admin_reply: 'Print it again, please.' });
    // Opened again: it is not resolved any more.
    expect((await answer(PRIYA, ticket, 'in_progress', null, 'aal2'))[0]?.r).toMatchObject({ status: 'in_progress', resolved_at: null });
    await expect(answer(PRIYA, ticket, 'deleted', null, 'aal2')).rejects.toThrow(/check constraint/);
    await expect(answer(PRIYA, ticket, null, 'x'.repeat(2001), 'aal2')).rejects.toThrow(/check constraint/);
    await expect(answer(PRIYA, PRIYA, 'closed', null, 'aal2')).rejects.toThrow(/not found/);
    expect(await overview()).toHaveLength(1);
  });

  it('are limited in length and to known kinds', async () => {
    const bad: Record<string, string>[] = [{ subject: '  x ' }, { subject: 'x'.repeat(121) }, { message: 'Help     ' }, { message: 'x'.repeat(2001) }, { category: 'gossip' }, { priority: 'now' }];
    for (const extra of bad) {
      await expect(raise(ARUN, arunBiz, extra), JSON.stringify(extra).slice(0, 40)).rejects.toThrow(/check constraint/);
    }
  });

  it('stop at five unfinished ones, for that restaurant only', async () => {
    const id = '00000000-0000-4000-8000-0000000000f5';
    for (let count = 2; count <= 4; count++) await raise(ARUN, arunBiz);
    await raise(ARUN, arunBiz, { id });
    await expect(raise(ARUN, arunBiz)).rejects.toMatchObject({ code: 'MZ003' });
    // Several rows in one request are counted one by one.
    await expect(query(ARUN, `insert into support_tickets (business_id, subject, category, message) select $1, 'Again and again', 'qr', 'One more time, please' from generate_series(1, 3)`, [arunBiz])).rejects.toMatchObject({ code: 'MZ003' });
    // The fifth, sent again after a lost answer, is recognised rather than refused as a sixth.
    await expect(raise(ARUN, arunBiz, { id })).rejects.toMatchObject({ code: '23505' });
    expect(await raise(MEENA, meenaBiz)).toHaveLength(1);
    await answer(PRIYA, id, 'closed', null, 'aal2');
    expect(await raise(ARUN, arunBiz)).toHaveLength(1);
  });

  it('leave with the restaurant', async () => {
    await db.query('delete from businesses where id = $1', [meenaBiz]);
    expect((await db.query('select 1 from support_tickets where business_id = $1', [meenaBiz])).rows).toEqual([]);
  });
});
