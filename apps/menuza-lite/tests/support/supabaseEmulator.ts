import { createHmac, randomInt, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { PGlite, Transaction } from '@electric-sql/pglite';
import { sign, TEST_ANON_KEY, TEST_SECRET } from './anonKey.ts';
import { asUser, createDatabase } from './database.ts';
import { totp } from './totp.ts';

/**
 * Answers the Supabase HTTP calls this app makes, on top of the real migrations.
 * Permissions come from PostgreSQL, not from here. For tests only: it covers just
 * the request shapes supabase-js sends for this app and is not a Supabase replacement.
 */
interface Claims { sub?: string; aal?: 'aal1' | 'aal2' }
interface Factor { id: string; userId: string; friendly_name: string; factor_type: 'totp'; status: 'verified' | 'unverified'; secret: string }
function verify(token: string): Claims | null {
  const [head, body, signature] = token.split('.');
  if (!body || createHmac('sha256', TEST_SECRET).update(`${head}.${body}`).digest('base64url') !== signature) return null;
  return JSON.parse(Buffer.from(body, 'base64url').toString()) as Claims;
}

class HttpError extends Error {
  status: number;
  body: object;
  constructor(status: number, body: object) {
    super(JSON.stringify(body));
    this.status = status;
    this.body = body;
  }
}
type Reply = { status: number; body?: unknown; raw?: { type: string; bytes: Buffer } };
type Row = Record<string, unknown>;

const ident = (name: string) => {
  if (!/^[a-z_]+$/.test(name)) throw new HttpError(400, { message: `Bad identifier ${name}` });
  return `"${name}"`;
};
/** opening_hours is the only JSON column, and the only array sent to a table. */
const columnValue = (column: string, value: unknown) => (column === 'opening_hours' ? JSON.stringify(value) : value);
/** node-postgres style drivers return numeric as text; PostgREST returns numbers. */
const NUMERIC = new Set(['price', 'serving_g', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'fibre_g', 'sodium_mg']);
const toJson = (row: Row): Row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, NUMERIC.has(key) && value !== null ? Number(value) : value]));

async function rest(tx: Transaction, request: Request, url: URL): Promise<Reply> {
  const target = url.pathname.replace('/rest/v1/', '');
  if (target.startsWith('rpc/')) {
    const name = target.slice(4);
    const args = request.method === 'GET' ? [...url.searchParams] : Object.entries((await request.json()) as Row);
    const call = args.map(([key], index) => `${ident(key)} => $${index + 1}`).join(', ');
    const { rows } = await tx.query<{ r: unknown }>(`select public.${ident(name)}(${call}) as r`, args.map(([, value]) => value));
    const result = rows[0]?.r;
    return result === '' || result === undefined ? { status: 204 } : { status: 200, body: result };
  }

  const table = `public.${ident(target)}`;
  const params: unknown[] = [];
  const filters: string[] = [];
  for (const [key, value] of url.searchParams) {
    if (['select', 'order', 'columns'].includes(key)) continue;
    if (!value.startsWith('eq.')) throw new HttpError(400, { message: `Unsupported filter ${value}` });
    params.push(value.slice(3));
    filters.push(`${ident(key)} = $${params.length}`);
  }
  const where = () => (filters.length ? ` where ${filters.join(' and ')}` : '');
  const order = url.searchParams.get('order')?.split(',').map((term) => ident(term.split('.')[0] ?? '')).join(', ');

  let sql: string;
  if (request.method === 'GET') sql = `select * from ${table}${where()}${order ? ` order by ${order}` : ''}`;
  else if (request.method === 'DELETE') sql = `delete from ${table}${where()} returning *`;
  else if (request.method === 'PATCH') {
    const changes = Object.entries((await request.json()) as Row).map(([column, value]) => {
      params.push(columnValue(column, value));
      return `${ident(column)} = $${params.length}`;
    });
    sql = `update ${table} set ${changes.join(', ')}${where()} returning *`;
  } else {
    const body = (await request.json()) as Row | Row[];
    const rows = Array.isArray(body) ? body : [body];
    const columns = Object.keys(rows[0] ?? {});
    const values = rows.map((row) => `(${columns.map((column) => {
      params.push(columnValue(column, row[column]));
      return `$${params.length}`;
    }).join(', ')})`);
    sql = `insert into ${table} (${columns.map(ident).join(', ')}) values ${values.join(', ')} returning *`;
  }
  const rows = (await tx.query<Row>(sql, params)).rows.map(toJson);
  if (request.headers.get('accept')?.includes('vnd.pgrst.object')) {
    if (rows.length !== 1) throw new HttpError(406, { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object' });
    return { status: 200, body: rows[0] };
  }
  return { status: 200, body: rows };
}

async function auth(db: PGlite, request: Request, url: URL, { sub: userId = null, aal }: { sub?: string | null; aal?: Claims['aal'] }, confirmEmail: boolean, factors: Factor[]): Promise<Reply> {
  type UserRow = { id: string; email: string; raw_user_meta_data: object };
  const json = (user: UserRow) => ({ id: user.id, aud: 'authenticated', role: 'authenticated', email: user.email, user_metadata: user.raw_user_meta_data, app_metadata: {}, created_at: '2026-01-01T00:00:00Z', factors: factors.filter((factor) => factor.userId === user.id).map(({ secret: _secret, userId: _user, ...factor }) => factor) });
  const session = (user: UserRow, level: Claims['aal'] = 'aal1') => {
    const expires_at = Math.floor(Date.now() / 1000) + 3600;
    return { access_token: sign({ sub: user.id, role: 'authenticated', exp: expires_at, aal: level }), token_type: 'bearer', expires_in: 3600, expires_at, refresh_token: `${user.id}/${level}`, user: json(user) };
  };
  const hash = (password: string) => createHmac('sha256', TEST_SECRET).update(password).digest('hex');
  const find = async (column: 'id' | 'email', value: string) => (await db.query<UserRow & { encrypted_password: string }>(`select * from auth.users where ${column} = $1`, [value])).rows[0];
  const body = request.method === 'GET' || request.headers.get('content-length') === '0' ? {} : ((await request.json().catch(() => ({}))) as { email?: string; password?: string; refresh_token?: string; data?: object; friendly_name?: string; code?: string });

  const [, factorId, action] = /^\/auth\/v1\/factors\/([\w-]+)(?:\/(\w+))?$/.exec(url.pathname) ?? [];
  if (url.pathname.startsWith('/auth/v1/factors')) {
    const user = userId && (await find('id', userId));
    if (!user) throw new HttpError(401, { code: 401, error_code: 'no_authorization', msg: 'Sign in first' });
    const own = factors.filter((factor) => factor.userId === user.id);
    if (!factorId) {
      if (own.some((factor) => factor.status === 'verified') && aal !== 'aal2') throw new HttpError(403, { code: 403, error_code: 'insufficient_aal', msg: 'AAL2 required to enroll a new factor' });
      const secret = Array.from({ length: 32 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[randomInt(32)]).join('');
      const factor: Factor = { id: randomUUID(), userId: user.id, friendly_name: body.friendly_name ?? '', factor_type: 'totp', status: 'unverified', secret };
      factors.push(factor);
      return { status: 200, body: { id: factor.id, type: 'totp', friendly_name: factor.friendly_name, totp: { qr_code: '<svg/>', secret, uri: `otpauth://totp/SeptaMenu:${user.email}?secret=${secret}&issuer=SeptaMenu` } } };
    }
    const factor = own.find((row) => row.id === factorId);
    if (!factor) throw new HttpError(404, { code: 404, error_code: 'mfa_factor_not_found', msg: 'Factor not found' });
    if (request.method === 'DELETE') {
      factors.splice(factors.indexOf(factor), 1);
      return { status: 200, body: { id: factor.id } };
    }
    if (action === 'challenge') return { status: 200, body: { id: randomUUID(), type: 'totp', expires_at: Math.floor(Date.now() / 1000) + 300 } };
    // Like Supabase, the code before and the one after are accepted too.
    if (![-30_000, 0, 30_000].some((shift) => totp(factor.secret, Date.now() + shift) === body.code)) throw new HttpError(422, { code: 422, error_code: 'mfa_verification_failed', msg: 'Invalid TOTP code entered' });
    factor.status = 'verified';
    return { status: 200, body: session(user, 'aal2') };
  }

  switch (`${request.method} ${url.pathname.replace('/auth/v1', '')}`) {
    case 'POST /signup': {
      // With confirmation on, Supabase gives a known address the same answer as a new one.
      if (confirmEmail && (await find('email', body.email ?? ''))) return { status: 200, body: { id: randomUUID(), email: body.email, user_metadata: {}, identities: [] } };
      if (await find('email', body.email ?? '')) throw new HttpError(422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' });
      const { rows } = await db.query<UserRow>('insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, $2, $3) returning *', [body.email, hash(body.password ?? ''), JSON.stringify(body.data ?? {})]);
      return { status: 200, body: rows[0] && (confirmEmail ? json(rows[0]) : session(rows[0])) };
    }
    case 'POST /resend':
      return { status: 200, body: {} };
    case 'POST /token': {
      const user = url.searchParams.get('grant_type') === 'password' ? await find('email', body.email ?? '') : await find('id', body.refresh_token?.split('/')[0] ?? '');
      if (!user || (body.password !== undefined && user.encrypted_password !== hash(body.password))) throw new HttpError(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      return { status: 200, body: session(user, body.refresh_token?.endsWith('/aal2') ? 'aal2' : 'aal1') };
    }
    case 'GET /user': {
      const user = userId && (await find('id', userId));
      if (!user) throw new HttpError(403, { code: 403, error_code: 'user_not_found', msg: 'Not found' });
      return { status: 200, body: json(user) };
    }
    case 'PUT /user': {
      const user = userId && (await find('id', userId));
      if (!user) throw new HttpError(403, { code: 403, error_code: 'user_not_found', msg: 'Not found' });
      if (factors.some((factor) => factor.userId === user.id && factor.status === 'verified') && aal !== 'aal2') throw new HttpError(401, { code: 401, error_code: 'insufficient_aal', msg: 'AAL2 session is required to update email or password when MFA is enabled.' });
      await db.query('update auth.users set encrypted_password = $1 where id = $2', [hash(body.password ?? ''), user.id]);
      return { status: 200, body: json(user) };
    }
    case 'POST /logout':
      return { status: 204 };
  }
  throw new HttpError(404, { message: `Not emulated: ${request.method} ${url.pathname}` });
}

async function storage(db: PGlite, files: Map<string, { type: string; bytes: Buffer }>, request: Request, url: URL, userId: string | null): Promise<Reply> {
  const [bucket = '', ...rest] = url.pathname.replace('/storage/v1/object/', '').replace(/^public\//, '').split('/');
  const path = rest.join('/');
  if (request.method === 'GET') {
    const file = files.get(path);
    if (!file) throw new HttpError(404, { message: 'Object not found' });
    return { status: 200, raw: file };
  }
  if (request.method === 'DELETE') {
    const { prefixes } = (await request.json()) as { prefixes: string[] };
    const { rows } = await asUser(db, userId, (tx) => tx.query<{ name: string }>('delete from storage.objects where bucket_id = $1 and name = any($2) returning name', [bucket, prefixes]));
    rows.forEach((row) => files.delete(row.name));
    return { status: 200, body: rows };
  }
  const file = [...(await request.formData()).values()].find((value) => value instanceof Blob);
  if (!file) throw new HttpError(400, { message: 'No file' });
  const { rows } = await db.query<{ file_size_limit: number; allowed_mime_types: string[] }>('select * from storage.buckets where id = $1', [bucket]);
  if (!rows[0]?.allowed_mime_types.includes(file.type)) throw new HttpError(415, { message: 'mime type not supported' });
  if (file.size > rows[0].file_size_limit) throw new HttpError(413, { message: 'The object exceeded the maximum allowed size' });
  await asUser(db, userId, (tx) => tx.query('insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, path]));
  files.set(path, { type: file.type, bytes: Buffer.from(await file.arrayBuffer()) });
  return { status: 200, body: { Id: randomUUID(), Key: `${bucket}/${path}` } };
}

async function toRequest(incoming: IncomingMessage, url: URL): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(chunk as Buffer);
  const headers = new Headers(Object.entries(incoming.headers).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  return new Request(url, { method: incoming.method, headers, body: chunks.length ? new Uint8Array(Buffer.concat(chunks)) : undefined });
}

export async function startSupabaseEmulator(port = 0, { confirmEmail = false } = {}): Promise<{ url: string; db: PGlite; close: () => Promise<void> }> {
  const db = await createDatabase();
  const files = new Map<string, { type: string; bytes: Buffer }>();
  const factors: Factor[] = [];

  const handle = async (incoming: IncomingMessage): Promise<Reply> => {
    const url = new URL(incoming.url ?? '/', 'http://localhost');
    if (incoming.method === 'OPTIONS' || url.pathname === '/health') return { status: 200 };
    const claims = verify((incoming.headers.authorization ?? '').replace('Bearer ', '') || TEST_ANON_KEY);
    if (!claims) throw new HttpError(401, { code: 'PGRST301', message: 'JWT invalid' });
    const userId = claims.sub ?? null;
    const request = await toRequest(incoming, url);
    if (url.pathname.startsWith('/rest/v1/')) return asUser(db, userId, (tx) => rest(tx, request, url), claims.aal);
    if (url.pathname.startsWith('/auth/v1/')) return auth(db, request, url, claims, confirmEmail, factors);
    if (url.pathname.startsWith('/storage/v1/')) return storage(db, files, request, url, userId);
    throw new HttpError(404, { message: 'Not found' });
  };

  const server: Server = createServer((incoming, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Headers', incoming.headers['access-control-request-headers'] ?? '*');
    response.setHeader('Access-Control-Allow-Methods', '*');
    handle(incoming)
      .catch((error: unknown): Reply => {
        if (error instanceof HttpError) return { status: error.status, body: error.body };
        const failure = error as { code?: string; message?: string; detail?: string };
        return { status: failure.code === '42501' ? 403 : 400, body: { code: failure.code, message: failure.message, details: failure.detail ?? null, hint: null } };
      })
      .then(({ status, body, raw }) => {
        response.writeHead(status, { 'Content-Type': raw?.type ?? 'application/json' });
        response.end(raw?.bytes ?? (body === undefined ? undefined : JSON.stringify(body)));
      });
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  const address = server.address();
  const actual = typeof address === 'object' && address ? address.port : port;
  return {
    url: `http://127.0.0.1:${actual}`,
    db,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await db.close();
    },
  };
}
