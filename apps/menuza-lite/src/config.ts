export type AppConfig =
  | { mode: 'demo' }
  | { mode: 'live'; supabaseUrl: string; supabaseAnonKey: string }
  | { mode: 'misconfigured'; problems: string[] };

type Env = Pick<ImportMetaEnv, 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY' | 'VITE_DEMO_MODE' | 'VITE_PUBLIC_APP_URL'> & { DEV: boolean };

/** True for keys that must never reach a browser: `sb_secret_...` or a JWT with the service role. */
export function isPrivilegedKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const payload = key.split('.')[1];
  if (!payload) return false;
  try {
    const claims: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof claims === 'object' && claims !== null && 'role' in claims && claims.role === 'service_role';
  } catch {
    return false;
  }
}

/**
 * VITE_DEMO_MODE=true always means demo. Otherwise Supabase settings are used.
 * With nothing set, `npm run dev` falls back to the demo; a production build reports the problem instead.
 */
export function readConfig(env: Env): AppConfig {
  const url = env.VITE_SUPABASE_URL?.trim() ?? '';
  const key = env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';
  if (env.VITE_DEMO_MODE === 'true') return { mode: 'demo' };
  if (env.DEV && !url && !key && env.VITE_DEMO_MODE !== 'false') return { mode: 'demo' };

  const problems: string[] = [];
  if (!url) problems.push('VITE_SUPABASE_URL is missing.');
  else if (!/^https?:\/\/[^/\s]+\/?$/.test(url)) problems.push('VITE_SUPABASE_URL must look like https://your-project.supabase.co.');
  if (!key) problems.push('VITE_SUPABASE_ANON_KEY is missing.');
  else if (isPrivilegedKey(key)) {
    problems.push('VITE_SUPABASE_ANON_KEY holds a secret service key. Use the public anon key, and replace the exposed key in Supabase.');
  }
  const address = env.VITE_PUBLIC_APP_URL?.trim();
  // It is printed in QR codes, so a mistake here cannot be corrected later.
  if (address && !/^https?:\/\/[^/\s?#]+\/?$/.test(address)) problems.push('VITE_PUBLIC_APP_URL must be a full address without a path, like https://menu.example.com.');
  if (problems.length) return { mode: 'misconfigured', problems };
  return { mode: 'live', supabaseUrl: url.replace(/\/$/, ''), supabaseAnonKey: key };
}

/** The address printed into QR codes. */
export function publicOrigin(): string {
  const configured = import.meta.env.VITE_PUBLIC_APP_URL?.trim();
  return (configured || window.location.origin).replace(/\/+$/, '');
}
