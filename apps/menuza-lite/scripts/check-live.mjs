/**
 * Checks a published site and its database the way a stranger would see them. It only reads.
 *
 *   node --env-file=.env.local scripts/check-live.mjs https://menu.example.com
 */
const site = process.argv[2]?.replace(/\/+$/, '');
const { VITE_SUPABASE_URL: database, VITE_SUPABASE_ANON_KEY: key } = process.env;
if (!site || !database || !key) {
  console.error('Usage: node --env-file=.env.local scripts/check-live.mjs https://YOUR_DOMAIN\nIt needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  process.exit(2);
}

let failures = 0;
async function check(name, test) {
  let problem;
  try {
    problem = await test();
  } catch (error) {
    problem = error instanceof Error ? `${error.message}${error.cause?.code ? ` (${error.cause.code})` : ''}` : String(error);
  }
  if (problem) failures++;
  console.log(`${problem ? 'FAIL' : 'ok  '}  ${name}${problem ? `\n      ${problem}` : ''}`);
}
const get = (url, init) => fetch(url, { signal: AbortSignal.timeout(15_000), ...init });
// Older keys are signed tokens and also go in Authorization; newer "sb_publishable_" keys do not.
const headers = { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}), 'Content-Type': 'application/json' };
const rpc = (name, body) => get(`${database}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(body) });

console.log(`Site: ${site}\nDatabase: ${database}\n`);

let page = '';
await check('The site opens', async () => {
  const response = await get(`${site}/`);
  page = await response.text();
  return response.ok && page.includes('<div id="root"') ? null : `Status ${response.status}, or this is not the Menuza app.`;
});
await check('The address is secure (https)', async () => (site.startsWith('https://') ? null : 'Use the https address.'));
for (const path of ['/m/check-live-no-such-restaurant?table=T01', '/dashboard/menu', '/login']) {
  await check(`Opens directly: ${path}`, async () => {
    const response = await get(site + path);
    return response.status === 200 && (await response.text()).includes('<div id="root"') ? null : `Status ${response.status}. Printed QR codes need the host to send unknown paths to index.html.`;
  });
}
await check('Security headers are sent', async () => {
  const { headers: sent } = await get(`${site}/m/check-live`);
  const missing = ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy'].filter((name) => !sent.has(name));
  if (missing.length) return `Missing: ${missing.join(', ')}`;
  const { hostname } = new URL(database);
  return hostname.endsWith('.supabase.co') || sent.get('content-security-policy')?.includes(hostname) ? null : `The security policy does not allow ${hostname}. See DEPLOYMENT.md, "custom domain".`;
});
await check('The published code uses this database and holds no secret key', async () => {
  const seen = new Set();
  const queue = [...page.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map((match) => match[1]);
  let connected = false;
  while (queue.length) {
    const path = queue.pop();
    if (seen.has(path)) continue;
    seen.add(path);
    const code = await (await get(site + path)).text();
    connected ||= code.includes(database);
    if (/sb_secret_[A-Za-z0-9]/.test(code)) return `Secret key found in ${path}. Revoke it in Supabase now.`;
    for (const [token] of code.matchAll(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g)) {
      if (Buffer.from(token.split('.')[1], 'base64url').toString().includes('service_role')) return `service_role key found in ${path}. Revoke it in Supabase now.`;
    }
    for (const [, name] of code.matchAll(/["'`](?:\.\/|\/?assets\/)([\w.-]+\.js)["'`]/g)) queue.push(`/assets/${name}`);
  }
  return connected ? null : `None of the ${seen.size} code files mentions ${database}. Were the settings in place when the site was built?`;
});

for (const table of ['profiles', 'businesses', 'menu_categories', 'menu_items', 'menu_combos', 'restaurant_tables', 'analytics_events', 'platform_admins', 'business_old_slugs', 'app_problems', 'support_tickets']) {
  await check(`Strangers cannot read the table ${table}`, async () => {
    const response = await get(`${database}/rest/v1/${table}?select=*`, { headers: { ...headers, Range: '0-0' } });
    const body = await response.json().catch(() => null);
    // 42501 is "permission denied". Anything else, such as a missing table, is a different fault.
    return !response.ok && body?.code === '42501' ? null : `Expected "permission denied", got ${response.status} ${JSON.stringify(body)?.slice(0, 120)}`;
  });
}
await check('Customers can ask for a menu', async () => {
  const response = await rpc('get_public_menu', { p_slug: 'check-live-no-such-restaurant' });
  const body = await response.text();
  return response.ok && (body === '' || body === 'null') ? null : `Status ${response.status} ${body.slice(0, 160)}. Were all migrations applied?`;
});
await check('Anyone can ask for the restaurant directory, without private details', async () => {
  const response = await rpc('get_public_directory', {});
  const body = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(body)) return `Status ${response.status} ${JSON.stringify(body)?.slice(0, 160)}. Were all migrations applied?`;
  const leaked = ['owner_id', 'phone', 'whatsapp'].filter((name) => body.some((row) => name in row));
  return leaked.length ? `It gives out: ${leaked.join(', ')}` : null;
});
await check('The health check for the uptime monitor answers', async () => {
  const response = await get(`${database}/rest/v1/rpc/health_check`, { headers: { apikey: key } });
  const body = await response.text();
  if (body.includes('menuza-problem')) return 'It works, but a fault was reported in the last day. Open /admin/problems.';
  return response.ok && body.includes('menuza-ok') ? null : `Status ${response.status} ${body.slice(0, 160)}`;
});
await check('Strangers cannot read analytics', async () => {
  const response = await rpc('get_analytics', { p_business_id: '00000000-0000-0000-0000-000000000000', p_days: 7 });
  const body = await response.json().catch(() => null);
  return !response.ok && body?.code === '42501' ? null : `Expected "permission denied", got ${response.status} ${JSON.stringify(body)?.slice(0, 120)}`;
});
await check('Strangers cannot use the admin area', async () => {
  const response = await rpc('admin_overview', {});
  const body = await response.json().catch(() => null);
  return !response.ok && body?.code === '42501' ? null : `Expected "permission denied", got ${response.status} ${JSON.stringify(body)?.slice(0, 120)}`;
});
await check('Sign-up is open and confirms email addresses', async () => {
  const response = await get(`${database}/auth/v1/settings`, { headers });
  if (!response.ok) return `Status ${response.status}`;
  const settings = await response.json();
  if (settings.disable_signup) return 'New sign-ups are turned off.';
  if (!settings.external?.email) return 'Email sign-in is turned off.';
  return settings.mailer_autoconfirm ? '"Confirm email" is turned off.' : null;
});

console.log(failures ? `\n${failures} ${failures === 1 ? 'check' : 'checks'} failed. Do not print QR codes yet.` : '\nAll checks passed. Now do the phone checks in docs/PILOT_LAUNCH.md.');
process.exitCode = failures ? 1 : 0;
