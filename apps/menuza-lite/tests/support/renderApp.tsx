import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { App } from '../../src/App';
import type { MenuzaApi } from '../../src/services/api';
import { createDemoApi, type DemoStorage } from '../../src/services/demo/demoApi';

export function memoryStorage(): DemoStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
}

export const createTestApi = (storage = memoryStorage()): MenuzaApi => createDemoApi(storage);

export async function signIn(api: MenuzaApi, email = 'arun@demo.menuza'): Promise<void> {
  await api.auth.signIn({ email, password: 'unused' });
}

export function renderApp(path: string, api: MenuzaApi = createTestApi()) {
  const user = userEvent.setup();
  const router = createMemoryRouter([{ path: '*', element: <App api={api} /> }], { initialEntries: [path] });
  const view = render(<RouterProvider router={router} />);
  return { api, user, router, ...view };
}
