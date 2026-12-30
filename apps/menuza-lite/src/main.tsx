import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import '@fontsource-variable/anek-tamil/wght.css';
import './styles/base.css';
import { App } from './App';
import { readConfig, type AppConfig } from './config';
import { ConfigErrorPage } from './pages/ConfigErrorPage';
import { StartErrorPage } from './pages/StartErrorPage';
import type { MenuzaApi } from './services/api';
import { watchProblems } from './services/problems';

/** Only the service that is needed is downloaded, so demo data never ships to a real customer's phone. */
async function loadApi(config: Exclude<AppConfig, { mode: 'misconfigured' }>): Promise<MenuzaApi> {
  if (config.mode === 'demo') return (await import('./services/demo/demoApi')).createDemoApi(window.localStorage);
  return (await import('./services/supabase/supabaseApi')).createSupabaseApi(config.supabaseUrl, config.supabaseAnonKey);
}

const container = document.getElementById('root');
if (!container) throw new Error('#root is missing from index.html');
const root = createRoot(container);
const config = readConfig(import.meta.env);

if (config.mode === 'misconfigured') root.render(<ConfigErrorPage problems={config.problems} />);
else {
  try {
    const api = await loadApi(config);
    watchProblems(api.problems.report);
    const router = createBrowserRouter([{ path: '*', element: <App api={api} /> }]);
    root.render(<StrictMode><RouterProvider router={router} /></StrictMode>);
  } catch (error) {
    console.error(error);
    root.render(<StartErrorPage />);
  }
}
