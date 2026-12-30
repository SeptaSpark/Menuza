import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { isPrivilegedKey } from './src/config';

/** Every VITE_ value ends up in public files, so a build with a secret key in one must not finish. */
const refuseSecrets: Plugin = {
  name: 'refuse-secrets',
  apply: 'build',
  configResolved({ mode, envDir }) {
    const leaked = Object.entries(loadEnv(mode, envDir || process.cwd(), 'VITE_')).filter(([, value]) => isPrivilegedKey(value.trim()));
    if (leaked.length) throw new Error(`${leaked.map(([name]) => name).join(', ')} holds a secret Supabase key. Use the public anon key, and replace the exposed key in Supabase.`);
  },
};

export default defineConfig({
  plugins: [react(), refuseSecrets],
  // The menu card reader is loaded in parts, and only by the page that needs it.
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    // Fonts stay files: the security headers do not allow fonts written into a style sheet.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
  },
  test: {
    include: ['tests/{unit,app,db}/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    restoreMocks: true,
    testTimeout: 20_000,
  },
});
