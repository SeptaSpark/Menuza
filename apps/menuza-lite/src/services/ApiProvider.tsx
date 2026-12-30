import { createContext, useContext, type ReactNode } from 'react';
import type { MenuzaApi } from './api';

const ApiContext = createContext<MenuzaApi | null>(null);

export function ApiProvider({ api, children }: { api: MenuzaApi; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function useApi(): MenuzaApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error('useApi must be used inside ApiProvider');
  return api;
}
